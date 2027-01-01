import { fetchWithAuthRefresh } from "@NamelessLiberty/eleuthia-lib/auth-fetch"
import { APP_ID, TARGET_APP_HEADER, createAppTreaty } from "./treaty"
import type { KiroshiClickPayload, KiroshiSettings, SearchResponse, SearxConfig } from "./types"

const KIROSHI_HEADERS = { [TARGET_APP_HEADER]: APP_ID }

let sharedClient: ReturnType<typeof createAppTreaty> | null = null

export function getKiroshiTreaty() {
  if (!sharedClient) {
    sharedClient = createAppTreaty("/elysia")
  }
  return sharedClient
}

async function kiroshiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuthRefresh(`/elysia${path}`, {
    ...init,
    headers: {
      ...KIROSHI_HEADERS,
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...(init?.headers as Record<string, string> | undefined),
    },
    credentials: "include",
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const errMsg =
      data && typeof data === "object" && "error" in data && typeof (data as { error?: unknown }).error === "string"
        ? (data as { error: string }).error
        : `Request failed (${res.status})`
    throw new Error(errMsg)
  }
  return data as T
}

export function resolveImageUrl(rawUrl: string | null | undefined, imageProxyEnabled: boolean): string {
  if (!rawUrl) return ""
  if (!imageProxyEnabled) return rawUrl
  if (!rawUrl.startsWith("http://") && !rawUrl.startsWith("https://")) return rawUrl
  return `/elysia/kiroshi/image-proxy?url=${encodeURIComponent(rawUrl)}`
}

export function trackKiroshiClick(payload: KiroshiClickPayload): void {
  if (!payload.url || (!payload.url.startsWith("http://") && !payload.url.startsWith("https://"))) {
    return
  }
  void kiroshiFetch("/kiroshi/history/click", {
    method: "POST",
    body: JSON.stringify({
      url: payload.url,
      title: payload.title || payload.url,
      category: payload.category || "general",
      thumbnail: payload.thumbnail,
      query: payload.query,
    }),
  }).catch(() => {
    // Fire-and-forget; never block user navigation
  })
}

export async function searchKiroshi(params: {
  q: string
  category?: string
  engines?: string
  pageno?: number
  time_range?: string
  language?: string
  safesearch?: string
  isPrivate?: boolean
}): Promise<SearchResponse> {
  const qs = new URLSearchParams()
  qs.set("q", params.q)
  if (params.category) qs.set("category", params.category)
  if (params.engines) qs.set("engines", params.engines)
  if (params.pageno && params.pageno > 1) qs.set("pageno", String(params.pageno))
  if (params.time_range) qs.set("time_range", params.time_range)
  if (params.language) qs.set("language", params.language)
  if (params.safesearch !== undefined && params.safesearch !== "") qs.set("safesearch", params.safesearch)
  if (params.isPrivate) qs.set("isPrivate", "true")
  return kiroshiFetch<SearchResponse>(`/kiroshi/search?${qs.toString()}`)
}

export async function fetchSuggestions(q: string, language?: string): Promise<string[]> {
  const qs = new URLSearchParams({ q })
  if (language) qs.set("language", language)
  const data = await kiroshiFetch<{ suggestions?: string[] }>(`/kiroshi/suggestions?${qs.toString()}`)
  return Array.isArray(data.suggestions) ? data.suggestions : []
}

export async function fetchKiroshiConfig(): Promise<SearxConfig> {
  return kiroshiFetch<SearxConfig>("/kiroshi/config")
}

export async function fetchKiroshiSettings(): Promise<KiroshiSettings> {
  const data = await kiroshiFetch<{ success: boolean; settings: KiroshiSettings }>("/kiroshi/settings")
  return data.settings
}

export async function patchKiroshiSettings(patch: Partial<KiroshiSettings>): Promise<KiroshiSettings> {
  const data = await kiroshiFetch<{ success: boolean; settings: KiroshiSettings }>("/kiroshi/settings", {
    method: "PATCH",
    body: JSON.stringify(patch),
  })
  return data.settings
}

export async function fetchKiroshiHistory(params?: { limit?: number; type?: string; category?: string; q?: string }) {
  const qs = new URLSearchParams()
  if (params?.limit) qs.set("limit", String(params.limit))
  if (params?.type && params.type !== "all") qs.set("type", params.type)
  if (params?.category && params.category !== "all") qs.set("category", params.category)
  if (params?.q) qs.set("q", params.q)
  return kiroshiFetch<{ success: boolean; history: import("./types").HistoryItem[] }>(
    `/kiroshi/history${qs.toString() ? `?${qs.toString()}` : ""}`,
  )
}

export async function deleteKiroshiHistoryItem(id: string): Promise<void> {
  await kiroshiFetch(`/kiroshi/history/${encodeURIComponent(id)}`, { method: "DELETE" })
}

export async function clearKiroshiHistory(type?: string): Promise<void> {
  const qs = type && type !== "all" ? `?type=${encodeURIComponent(type)}` : ""
  await kiroshiFetch(`/kiroshi/history${qs}`, { method: "DELETE" })
}
