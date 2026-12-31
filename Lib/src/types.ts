export type SearchCategoryId =
  | "general"
  | "images"
  | "videos"
  | "news"
  | "map"
  | "music"
  | "it"
  | "science"
  | "files"
  | "social_media"

export interface SearchResult {
  title: string
  url: string
  content: string
  engine?: string
  engines?: string[]
  publishedDate?: string | null
  thumbnail?: string | null
  img_src?: string | null
  resolution?: string | null
  template?: string
  score?: number
}

export interface InfoboxItem {
  infobox: string
  id?: string
  content?: string | null
  img_src?: string | null
  urls?: Array<{ title: string; url: string }>
  attributes?: Array<{ label?: string; value?: string; entity?: string }>
}

export interface SearchResponse {
  success: true
  query: string
  category: string
  page: number
  numberOfResults: number
  results: SearchResult[]
  suggestions: string[]
  answers: string[]
  infoboxes: InfoboxItem[]
  corrections: string[]
  unresponsiveEngines?: Array<[string, string]>
  responseTimeMs: number
}

export interface HistoryItem {
  id: string
  type: "query" | "site"
  query: string
  category: string
  url?: string
  title?: string
  thumbnail?: string
  createdAt: string
}

export interface KiroshiSettings {
  historyEnabled: boolean
  defaultCategory: string
  defaultLanguage: string
  defaultSafeSearch: "0" | "1" | "2" | string
  defaultTimeRange: string
  imageProxyEnabled: boolean
  enabledEngines: string[]
  disabledEngines: string[]
  enabledPlugins: string[]
  disabledPlugins: string[]
}

export interface SearxEngineInfo {
  name: string
  categories?: string[]
  shortcut?: string
  enabled?: boolean
  language_support?: boolean
  paging?: boolean
  time_range_support?: boolean
  safesearch?: boolean
}

export interface SearxPluginInfo {
  name: string
  enabled?: boolean
}

export interface SearxConfig {
  instance_name?: string
  autocomplete?: string
  categories?: string[]
  default_locale?: string
  locales?: Record<string, string>
  default_theme?: string
  safe_search?: number
  engines?: SearxEngineInfo[]
  plugins?: SearxPluginInfo[]
}

export interface KiroshiClickPayload {
  url: string
  title: string
  category?: string
  thumbnail?: string
  query?: string
}

export interface SearchFilterState {
  timeRange: string
  language: string
  safeSearch: string
}
