import { Elysia, t } from "elysia"
import {
    SearxngError,
    fetchSearxConfig,
    fetchSearxSuggestions,
    performSearxSearch,
    proxySearxImage,
} from "../libs/searxng.ts"
import { getUserSettings, recordHistoryEntry } from "../libs/store.ts"
import { sessionPlugin } from "../libs/session.ts"
import { logger } from "../libs/logger.ts"

const searchLogger = logger.getChild("search")

const searchParamsSchema = t.Object({
    q: t.String({ minLength: 1, maxLength: 512 }),
    category: t.Optional(t.String()),
    categories: t.Optional(t.String()),
    engines: t.Optional(t.String()),
    pageno: t.Optional(t.Union([t.String(), t.Number()])),
    time_range: t.Optional(t.String()),
    language: t.Optional(t.String()),
    safesearch: t.Optional(t.Union([t.String(), t.Number()])),
    enabled_engines: t.Optional(t.Union([t.String(), t.Array(t.String())])),
    disabled_engines: t.Optional(t.Union([t.String(), t.Array(t.String())])),
    enabled_plugins: t.Optional(t.Union([t.String(), t.Array(t.String())])),
    disabled_plugins: t.Optional(t.Union([t.String(), t.Array(t.String())])),
    image_proxy: t.Optional(t.Union([t.String(), t.Boolean()])),
    isPrivate: t.Optional(t.Union([t.String(), t.Boolean()])),
})

function parseListParam(value: string | string[] | undefined, fallback: string[]): string[] {
    if (value === undefined) return fallback
    if (Array.isArray(value)) {
        return value.map((v) => v.trim()).filter(Boolean)
    }
    return value
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean)
}

function parseBoolParam(value: string | boolean | undefined): boolean | undefined {
    if (typeof value === "boolean") return value
    if (value === "true" || value === "1") return true
    if (value === "false" || value === "0") return false
    return undefined
}

async function handleSearch(
    userId: string,
    input: {
        q: string
        category?: string
        categories?: string
        engines?: string
        pageno?: string | number
        time_range?: string
        language?: string
        safesearch?: string | number
        enabled_engines?: string | string[]
        disabled_engines?: string | string[]
        enabled_plugins?: string | string[]
        disabled_plugins?: string | string[]
        image_proxy?: string | boolean
        isPrivate?: string | boolean
    },
    status: (code: number, body: { error: string }) => unknown,
) {
    const q = input.q.trim()
    if (!q) {
        return status(400, { error: "Query parameter 'q' is required." })
    }

    const userSettings = await getUserSettings(userId)
    const category = (input.category ?? input.categories ?? userSettings.defaultCategory ?? "general").toLowerCase()
    const rawPage = typeof input.pageno === "number" ? input.pageno : Number.parseInt(input.pageno ?? "1", 10)
    const pageno = Math.max(1, Number.isFinite(rawPage) ? rawPage : 1)
    const timeRange = input.time_range !== undefined ? input.time_range : userSettings.defaultTimeRange
    const language = input.language !== undefined ? input.language : userSettings.defaultLanguage
    const safeSearch =
        input.safesearch !== undefined ? String(input.safesearch) : userSettings.defaultSafeSearch
    const isPrivate = parseBoolParam(input.isPrivate) === true
    const imageProxy = parseBoolParam(input.image_proxy) ?? userSettings.imageProxyEnabled

    const enabledEngines = parseListParam(input.enabled_engines, userSettings.enabledEngines)
    const disabledEngines = parseListParam(input.disabled_engines, userSettings.disabledEngines)
    const enabledPlugins = parseListParam(input.enabled_plugins, userSettings.enabledPlugins)
    const disabledPlugins = parseListParam(input.disabled_plugins, userSettings.disabledPlugins)

    if (!isPrivate && pageno === 1) {
        void recordHistoryEntry(userId, "query", category, { query: q }).catch((err) => {
            searchLogger.warn("Background search history write failed: {error}", {
                error: err instanceof Error ? err.message : String(err),
            })
        })
    }

    try {
        return await performSearxSearch({
            q,
            category,
            categories: input.categories,
            engines: input.engines,
            pageno,
            time_range: timeRange,
            language,
            safesearch: safeSearch,
            enabled_engines: enabledEngines,
            disabled_engines: disabledEngines,
            enabled_plugins: enabledPlugins,
            disabled_plugins: disabledPlugins,
            image_proxy: imageProxy,
        })
    } catch (err) {
        if (err instanceof SearxngError) {
            return status(err.status, { error: err.message })
        }
        return status(502, { error: "Search request failed." })
    }
}

export const searchRoutes = new Elysia({
    name: "kiroshi-search-routes",
    prefix: "/kiroshi",
})
    .use(sessionPlugin)
    .get(
        "/search",
        {
            query: searchParamsSchema,
            detail: {
                summary: "Search the web via SearXNG (JSON only, authenticated, no search cache)",
                tags: ["Kiroshi Search"],
            },
        },
        async ({ user, query, status }) => {
            if (!user?.id) return status(401, { error: "Unauthorized" })
            return await handleSearch(user.id, query, status as (code: number, body: { error: string }) => unknown)
        },
    )
    .post(
        "/search",
        {
            body: searchParamsSchema,
            detail: {
                summary: "Search the web via SearXNG using POST JSON body (authenticated)",
                tags: ["Kiroshi Search"],
            },
        },
        async ({ user, body, status }) => {
            if (!user?.id) return status(401, { error: "Unauthorized" })
            return await handleSearch(user.id, body, status as (code: number, body: { error: string }) => unknown)
        },
    )
    .get(
        "/suggestions",
        {
            query: t.Object({
                q: t.String({ maxLength: 256 }),
                language: t.Optional(t.String()),
                format: t.Optional(t.String()),
            }),
            detail: {
                summary: "Fetch authenticated autocomplete suggestions from SearXNG",
                tags: ["Kiroshi Search"],
            },
        },
        async ({ user, query, status }) => {
            if (!user?.id) return status(401, { error: "Unauthorized" })
            const q = query.q.trim()
            if (!q) {
                return query.format === "opensearch" ? [q, []] : { suggestions: [] }
            }
            const settings = await getUserSettings(user.id)
            const language = query.language || settings.defaultLanguage || "auto"
            const suggestions = await fetchSearxSuggestions(q, language)
            if (query.format === "opensearch") {
                return [q, suggestions]
            }
            return { suggestions }
        },
    )
    .get(
        "/config",
        {
            detail: {
                summary: "Fetch authenticated SearXNG instance configuration (/config)",
                tags: ["Kiroshi Search"],
            },
        },
        async ({ user, status }) => {
            if (!user?.id) return status(401, { error: "Unauthorized" })
            try {
                return await fetchSearxConfig()
            } catch (err) {
                if (err instanceof SearxngError) {
                    return status(err.status, { error: err.message })
                }
                return status(502, { error: "Failed to load SearXNG configuration." })
            }
        },
    )
    .get(
        "/image-proxy",
        {
            query: t.Object({
                url: t.String({ minLength: 1, maxLength: 2048 }),
            }),
            detail: {
                summary: "Proxy image bytes through SearXNG /image_proxy (authenticated)",
                tags: ["Kiroshi Search"],
            },
        },
        async ({ user, query, status }) => {
            if (!user?.id) return status(401, { error: "Unauthorized" })
            try {
                const { body, contentType } = await proxySearxImage(query.url)
                const buf = new Uint8Array(body)
                return new Response(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), {
                    status: 200,
                    headers: {
                        "Content-Type": contentType,
                        "Cache-Control": "private, max-age=3600",
                        "X-Content-Type-Options": "nosniff",
                    },
                })
            } catch (err) {
                if (err instanceof SearxngError) {
                    return status(err.status, { error: err.message })
                }
                return status(502, { error: "Failed to proxy image." })
            }
        },
    )
