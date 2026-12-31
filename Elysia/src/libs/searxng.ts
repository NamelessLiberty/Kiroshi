import { CACHE_TTL, IMAGE_PROXY_MAX_BYTES, IMAGE_PROXY_TIMEOUT_MS, SEARXNG_TIMEOUT_MS, UPSTREAM_ERROR_SNIPPET_LENGTH } from "../constants.ts"
import { env } from "../env.ts"
import { redis } from "./redis/index.ts"

export interface SearxSearchParams {
    q: string
    category?: string
    categories?: string
    engines?: string
    pageno?: number
    time_range?: string
    language?: string
    safesearch?: string
    enabled_engines?: string[]
    disabled_engines?: string[]
    enabled_plugins?: string[]
    disabled_plugins?: string[]
    image_proxy?: boolean
}

export interface NormalizedSearchResult {
    title: string
    url: string
    content: string
    engine?: string
    engines: string[]
    publishedDate: string | null
    thumbnail: string | null
    img_src: string | null
    resolution: string | null
    template?: string
    score?: number
}

export interface NormalizedInfobox {
    infobox: string
    id?: string
    content: string | null
    img_src: string | null
    urls: Array<{ title: string; url: string }>
    attributes: Array<{ label?: string; value?: string; entity?: string }>
}

export interface NormalizedSearchResponse {
    success: true
    query: string
    category: string
    page: number
    numberOfResults: number
    results: NormalizedSearchResult[]
    suggestions: string[]
    answers: string[]
    infoboxes: NormalizedInfobox[]
    corrections: string[]
    unresponsiveEngines: Array<[string, string]>
    responseTimeMs: number
}

export interface SearxConfigResponse {
    instance_name?: string
    autocomplete?: string
    categories?: string[]
    default_locale?: string
    locales?: Record<string, string>
    default_theme?: string
    safe_search?: number
    engines?: Array<{
        name: string
        categories?: string[]
        shortcut?: string
        enabled?: boolean
        language_support?: boolean
        paging?: boolean
        time_range_support?: boolean
        safesearch?: boolean
    }>
    plugins?: Array<{
        name: string
        enabled?: boolean
    }>
    [key: string]: unknown
}

export class SearxngError extends Error {
    constructor(
        public readonly status: number,
        message: string,
    ) {
        super(message)
        this.name = "SearxngError"
    }
}

function getSearxngBaseUrl(): string {
    const raw = env.SEARXNG_URL?.trim()
    if (!raw) {
        throw new SearxngError(503, "SEARXNG_URL is not configured.")
    }
    return raw.replace(/\/+$/, "")
}

export function isAllowedHttpUrl(raw: string): boolean {
    try {
        const parsed = new URL(raw)
        return (parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.hostname.length > 0
    } catch {
        return false
    }
}

const GOOGLE_REDIRECT_CACHE_TTL_SECONDS = 86_400
const GOOGLE_REDIRECT_TIMEOUT_MS = 3_000
const BROKEN_GOOGLE_REDIRECT_RE = /^(?:https?:\/\/\/?url\/?\?|\/url\?)/i

function extractGoogleRedirectQuery(rawUrl: string): string | null {
    const trimmed = rawUrl.trim()
    if (!BROKEN_GOOGLE_REDIRECT_RE.test(trimmed)) return null
    const qIdx = trimmed.indexOf("?")
    if (qIdx < 0) return null
    const query = trimmed.slice(qIdx)
    const params = new URLSearchParams(query)
    if (!params.get("q")) return null
    return query
}

async function resolveGoogleRedirectUrl(rawUrl: string, fetcher: typeof fetch): Promise<string | null> {
    const query = extractGoogleRedirectQuery(rawUrl)
    if (!query) return null

    const params = new URLSearchParams(query)
    const directQ = params.get("q") ?? ""
    if (isAllowedHttpUrl(directQ)) return directQ

    const cacheId = params.get("usg") || directQ
    const cacheKey = `kiroshi:gurl:${cacheId}`
    const cached = await readCache<string>(cacheKey)
    if (cached && isAllowedHttpUrl(cached)) return cached

    // Hardcoded Google origin only (no SSRF); never follow redirects beyond the single Location header.
    const target = `https://www.google.com/url${query}`
    try {
        const res = await fetcher(target, {
            method: "GET",
            redirect: "manual",
            headers: {
                "User-Agent": "NamelessLiberty-Kiroshi/1.0",
            },
            signal: AbortSignal.timeout(GOOGLE_REDIRECT_TIMEOUT_MS),
        })
        const location = res.headers.get("location")
        if (location && isAllowedHttpUrl(location)) {
            await writeCache(cacheKey, location, GOOGLE_REDIRECT_CACHE_TTL_SECONDS)
            return location
        }
    } catch {
        // Fall through to null so broken redirect URLs are never returned
    }
    return null
}

async function repairAndFilterResultUrls(results: NormalizedSearchResult[], fetcher: typeof fetch): Promise<NormalizedSearchResult[]> {
    const out = await Promise.all(
        results.map(async (item) => {
            if (!item.url) return null
            if (BROKEN_GOOGLE_REDIRECT_RE.test(item.url.trim())) {
                const resolved = await resolveGoogleRedirectUrl(item.url, fetcher)
                if (!resolved) return null
                return { ...item, url: resolved }
            }
            return isAllowedHttpUrl(item.url) ? item : null
        }),
    )
    return out.filter((item): item is NormalizedSearchResult => item !== null)
}

export function normalizeCategoryParam(category?: string): string {
    const clean = (category ?? "general").trim().toLowerCase()
    if (!clean) return "general"
    return clean === "social_media" ? "social media" : clean
}

export function buildSearxSearchUrl(params: SearxSearchParams, baseOverride?: string): URL {
    const base = (baseOverride ?? getSearxngBaseUrl()).replace(/\/+$/, "")
    const url = new URL("/search", base)
    url.searchParams.set("q", params.q)
    url.searchParams.set("format", "json")

    const cat = params.categories?.trim() || params.category?.trim()
    if (cat) {
        const normalizedCats = cat
            .split(",")
            .map((c) => normalizeCategoryParam(c))
            .filter(Boolean)
        if (normalizedCats.length > 0 && !(normalizedCats.length === 1 && normalizedCats[0] === "general")) {
            url.searchParams.set("categories", normalizedCats.join(","))
        }
    }

    if (params.engines?.trim()) {
        url.searchParams.set("engines", params.engines.trim())
    }
    if (params.pageno && params.pageno > 1) {
        url.searchParams.set("pageno", String(params.pageno))
    }
    if (params.time_range && params.time_range !== "anytime") {
        url.searchParams.set("time_range", params.time_range)
    }
    if (params.language && params.language !== "auto") {
        url.searchParams.set("language", params.language)
    }
    if (params.safesearch !== undefined && params.safesearch !== "") {
        url.searchParams.set("safesearch", String(params.safesearch))
    }
    if (params.enabled_engines && params.enabled_engines.length > 0) {
        url.searchParams.set("enabled_engines", params.enabled_engines.join(","))
    }
    if (params.disabled_engines && params.disabled_engines.length > 0) {
        url.searchParams.set("disabled_engines", params.disabled_engines.join(","))
    }
    if (params.enabled_plugins && params.enabled_plugins.length > 0) {
        url.searchParams.set("enabled_plugins", params.enabled_plugins.join(","))
    }
    if (params.disabled_plugins && params.disabled_plugins.length > 0) {
        url.searchParams.set("disabled_plugins", params.disabled_plugins.join(","))
    }
    if (typeof params.image_proxy === "boolean") {
        url.searchParams.set("image_proxy", params.image_proxy ? "1" : "0")
    }

    return url
}

function normalizeResults(rawResults: Array<Record<string, unknown>>): NormalizedSearchResult[] {
    return rawResults.map((item) => {
        let contentStr = typeof item.content === "string" ? item.content : typeof item.snippet === "string" ? item.snippet : ""
        if (!contentStr && item.address && typeof item.address === "object") {
            contentStr = Object.values(item.address as Record<string, string>)
                .filter(Boolean)
                .join(", ")
        }
        let urlStr = typeof item.url === "string" ? item.url : ""
        if (!urlStr && item.latitude && item.longitude) {
            urlStr = `https://www.openstreetmap.org/?mlat=${item.latitude}&mlon=${item.longitude}`
        }

        const thumb = typeof item.thumbnail === "string" && item.thumbnail ? item.thumbnail : typeof item.thumbnail_src === "string" && item.thumbnail_src ? item.thumbnail_src : null
        const imgSrc = typeof item.img_src === "string" && item.img_src ? item.img_src : thumb

        return {
            title: String(item.title || item.name || item.address_label || "Result"),
            url: urlStr,
            content: contentStr,
            engine: item.engine ? String(item.engine) : undefined,
            engines: Array.isArray(item.engines) ? item.engines.map(String) : item.engine ? [String(item.engine)] : [],
            publishedDate: (item.publishedDate || item.pubdate || null) as string | null,
            thumbnail: thumb || imgSrc,
            img_src: imgSrc || thumb,
            resolution: item.resolution ? String(item.resolution) : null,
            template: item.template ? String(item.template) : undefined,
            score: typeof item.score === "number" ? item.score : undefined,
        }
    })
}

async function readCache<T>(key: string): Promise<T | null> {
    try {
        const raw = await redis.get(key)
        if (!raw) return null
        return JSON.parse(raw) as T
    } catch {
        return null
    }
}

async function writeCache(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    try {
        await redis.set(key, JSON.stringify(value), "EX", ttlSeconds)
    } catch {
        // Ignore Redis write errors
    }
}

export async function performSearxSearch(
    params: SearxSearchParams,
    fetcher: typeof fetch = fetch,
): Promise<NormalizedSearchResponse> {
    const base = getSearxngBaseUrl()
    const url = buildSearxSearchUrl(params, base)
    const startTime = performance.now()

    let res: Response
    try {
        res = await fetcher(url.toString(), {
            headers: {
                Accept: "application/json",
                "User-Agent": "NamelessLiberty-Kiroshi/1.0",
            },
            signal: AbortSignal.timeout(SEARXNG_TIMEOUT_MS),
        })
    } catch (err) {
        throw new SearxngError(
            502,
            `Could not reach SearXNG instance at ${base}: ${err instanceof Error ? err.message : "connection failed"}`,
        )
    }

    if (res.status === 403) {
        throw new SearxngError(502, "SearXNG JSON output is disabled. Ensure 'json' is enabled in search.formats.")
    }
    if (res.status === 429) {
        throw new SearxngError(429, "SearXNG rate limit exceeded. Please wait before searching again.")
    }
    if (!res.ok) {
        const text = await res.text().catch(() => "")
        throw new SearxngError(502, `SearXNG returned error ${res.status}: ${text.slice(0, UPSTREAM_ERROR_SNIPPET_LENGTH)}`)
    }

    const json = (await res.json().catch(() => null)) as {
        results?: Array<Record<string, unknown>>
        query?: string
        number_of_results?: number
        suggestions?: Array<string | { suggestion?: string }>
        infoboxes?: Array<{
            infobox?: string
            id?: string
            content?: string
            img_src?: string
            urls?: Array<{ title?: string; url?: string }>
            attributes?: Array<{ label?: string; value?: string; entity?: string }>
        }>
        answers?: Array<string | { answer?: string; content?: string; text?: string }>
        corrections?: unknown[]
        unresponsive_engines?: Array<[string, string]>
    } | null

    if (!json) {
        throw new SearxngError(502, "Failed to parse SearXNG JSON response.")
    }

    const durationMs = Math.round(performance.now() - startTime)
    const rawResults = Array.isArray(json.results) ? json.results : []
    const results = await repairAndFilterResultUrls(normalizeResults(rawResults), fetcher)
    const rawInfoboxes = Array.isArray(json.infoboxes) ? json.infoboxes : []

    const infoboxes: NormalizedInfobox[] = rawInfoboxes.map((ib) => ({
        infobox: String(ib.infobox || "Information"),
        id: ib.id ? String(ib.id) : undefined,
        content: typeof ib.content === "string" ? ib.content : null,
        img_src: typeof ib.img_src === "string" ? ib.img_src : null,
        urls: Array.isArray(ib.urls)
            ? ib.urls.map((u) => ({
                  title: u?.title ? String(u.title) : "",
                  url: u?.url ? String(u.url) : "",
              }))
            : [],
        attributes: Array.isArray(ib.attributes) ? ib.attributes : [],
    }))

    const answers = Array.isArray(json.answers)
        ? json.answers
              .map((a) => {
                  if (typeof a === "string") return a
                  if (a && typeof a === "object") {
                      return String(a.answer || a.content || a.text || "")
                  }
                  return ""
              })
              .filter((s) => s.trim().length > 0)
        : []

    const suggestions = Array.isArray(json.suggestions)
        ? json.suggestions
              .map((s) => (typeof s === "string" ? s : s?.suggestion || String(s)))
              .filter((s) => s.trim().length > 0)
        : []

    const corrections = Array.isArray(json.corrections)
        ? json.corrections.map((c) => String(c)).filter((c) => c.trim().length > 0)
        : []

    const category = (params.category || params.categories || "general").toLowerCase()

    return {
        success: true,
        query: json.query || params.q,
        category,
        page: params.pageno ?? 1,
        numberOfResults: typeof json.number_of_results === "number" ? json.number_of_results : results.length,
        results,
        suggestions,
        answers,
        infoboxes,
        corrections,
        unresponsiveEngines: Array.isArray(json.unresponsive_engines) ? json.unresponsive_engines : [],
        responseTimeMs: durationMs,
    }
}

export async function fetchSearxSuggestions(
    q: string,
    language = "auto",
    fetcher: typeof fetch = fetch,
    useCache = true,
): Promise<string[]> {
    const trimmed = q.trim()
    if (!trimmed) return []

    const cacheKey = `kiroshi:suggestions:${language.toLowerCase()}:${trimmed.toLowerCase()}`
    if (useCache) {
        const cached = await readCache<string[]>(cacheKey)
        if (cached) return cached
    }

    const base = getSearxngBaseUrl()
    const url = new URL("/autocompleter", base)
    url.searchParams.set("q", trimmed)
    if (language && language !== "auto") {
        url.searchParams.set("language", language)
    }

    let res: Response
    try {
        res = await fetcher(url.toString(), {
            headers: {
                Accept: "application/json",
                "User-Agent": "NamelessLiberty-Kiroshi/1.0",
            },
            signal: AbortSignal.timeout(5_000),
        })
    } catch {
        return []
    }

    if (!res.ok) return []

    const data = (await res.json().catch(() => null)) as unknown[] | { suggestions?: string[] } | null
    let suggestions: string[] = []

    if (Array.isArray(data)) {
        if (Array.isArray(data[1])) {
            suggestions = data[1].filter((s): s is string => typeof s === "string")
        } else {
            suggestions = data.filter((s): s is string => typeof s === "string")
        }
    } else if (data && Array.isArray(data.suggestions)) {
        suggestions = data.suggestions.filter((s): s is string => typeof s === "string")
    }

    if (useCache) {
        await writeCache(cacheKey, suggestions, CACHE_TTL.SUGGESTIONS_SECONDS)
    }

    return suggestions
}

export async function fetchSearxConfig(
    fetcher: typeof fetch = fetch,
    useCache = true,
): Promise<SearxConfigResponse> {
    const cacheKey = "kiroshi:config"
    if (useCache) {
        const cached = await readCache<SearxConfigResponse>(cacheKey)
        if (cached) return cached
    }

    const base = getSearxngBaseUrl()
    const url = new URL("/config", base)

    let res: Response
    try {
        res = await fetcher(url.toString(), {
            headers: {
                Accept: "application/json",
                "User-Agent": "NamelessLiberty-Kiroshi/1.0",
            },
            signal: AbortSignal.timeout(SEARXNG_TIMEOUT_MS),
        })
    } catch (err) {
        throw new SearxngError(
            502,
            `Could not reach SearXNG config endpoint at ${base}: ${err instanceof Error ? err.message : "connection failed"}`,
        )
    }

    if (!res.ok) {
        const text = await res.text().catch(() => "")
        throw new SearxngError(502, `SearXNG /config returned error ${res.status}: ${text.slice(0, UPSTREAM_ERROR_SNIPPET_LENGTH)}`)
    }

    const json = (await res.json().catch(() => null)) as SearxConfigResponse | null
    if (!json) {
        throw new SearxngError(502, "Failed to parse SearXNG /config response.")
    }

    if (useCache) {
        await writeCache(cacheKey, json, CACHE_TTL.CONFIG_SECONDS)
    }

    return json
}

export async function proxySearxImage(
    imageUrl: string,
    fetcher: typeof fetch = fetch,
): Promise<{ body: Uint8Array; contentType: string }> {
    if (!isAllowedHttpUrl(imageUrl)) {
        throw new SearxngError(400, "Invalid image URL; only http and https URLs are allowed.")
    }

    const base = getSearxngBaseUrl()
    const url = new URL("/image_proxy", base)
    url.searchParams.set("url", imageUrl)

    let res: Response
    try {
        res = await fetcher(url.toString(), {
            headers: {
                "User-Agent": "NamelessLiberty-Kiroshi/1.0",
            },
            signal: AbortSignal.timeout(IMAGE_PROXY_TIMEOUT_MS),
        })
    } catch (err) {
        throw new SearxngError(
            502,
            `Could not fetch image via SearXNG proxy: ${err instanceof Error ? err.message : "connection failed"}`,
        )
    }

    if (!res.ok) {
        throw new SearxngError(502, `Image proxy returned status ${res.status}.`)
    }

    const contentType = (res.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? ""
    if (!contentType.startsWith("image/")) {
        throw new SearxngError(502, "Upstream response is not an image.")
    }

    const contentLength = Number(res.headers.get("content-length") ?? "0")
    if (contentLength > IMAGE_PROXY_MAX_BYTES) {
        throw new SearxngError(502, "Image exceeds maximum allowed size.")
    }

    const buf = new Uint8Array(await res.arrayBuffer())
    if (buf.byteLength > IMAGE_PROXY_MAX_BYTES) {
        throw new SearxngError(502, "Image exceeds maximum allowed size.")
    }

    return { body: buf, contentType }
}
