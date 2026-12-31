export const HISTORY_RETENTION_DAYS = 30
export const HISTORY_RETENTION_SECONDS = HISTORY_RETENTION_DAYS * 24 * 60 * 60
export const HISTORY_RETENTION_MS = HISTORY_RETENTION_SECONDS * 1000

export const HISTORY_DEFAULT_LIMIT = 150
export const HISTORY_MAX_LIMIT = 500

export const CACHE_TTL = {
    CONFIG_SECONDS: 600, // 10 minutes
    SUGGESTIONS_SECONDS: 300, // 5 minutes
} as const

export const IMAGE_PROXY_MAX_BYTES = 15 * 1024 * 1024 // 15 MB
export const IMAGE_PROXY_TIMEOUT_MS = 10_000
export const SEARXNG_TIMEOUT_MS = 15_000
export const UPSTREAM_ERROR_SNIPPET_LENGTH = 240

export const VALID_CATEGORIES = [
    "general",
    "images",
    "videos",
    "news",
    "map",
    "music",
    "it",
    "science",
    "files",
    "social media",
    "social_media",
] as const

export const DEFAULT_USER_SETTINGS = {
    historyEnabled: true,
    defaultCategory: "general",
    defaultLanguage: "auto",
    defaultSafeSearch: "0",
    defaultTimeRange: "",
    imageProxyEnabled: false,
    enabledEngines: [] as string[],
    disabledEngines: [] as string[],
    enabledPlugins: [] as string[],
    disabledPlugins: [] as string[],
}
