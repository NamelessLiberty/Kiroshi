"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button, IconInfoCircle, IconSearch, IconSparkles, Spinner } from "@NamelessLiberty/hephaestus"
import { fetchKiroshiConfig, fetchKiroshiSettings, searchKiroshi } from "../client"
import { useKiroshiI18n } from "../i18n"
import type { InfoboxItem, SearchResult, SearxEngineInfo } from "../types"
import { KiroshiAnswersCard } from "./kiroshi-answers-card"
import type { AdvancedSearchPayload } from "./kiroshi-filter-toolbar"
import { KiroshiImagesGrid } from "./kiroshi-images-grid"
import { KiroshiInfobox } from "./kiroshi-infobox"
import { KiroshiResultsHeader } from "./kiroshi-results-header"
import { KiroshiVideosList } from "./kiroshi-videos-list"
import { KiroshiWebResults } from "./kiroshi-web-results"

interface CachedSearchEntry {
  results: SearchResult[]
  infoboxes: InfoboxItem[]
  answers: string[]
  corrections: string[]
  numberOfResults: number
  responseTimeMs: number
  page: number
  hasMore: boolean
}

const MAX_CLIENT_CACHE = 60
const clientSearchCache = new Map<string, CachedSearchEntry>()

function getClientCache(key: string): CachedSearchEntry | undefined {
  const entry = clientSearchCache.get(key)
  if (!entry) return undefined
  // Refresh LRU order
  clientSearchCache.delete(key)
  clientSearchCache.set(key, entry)
  return entry
}

function setClientCache(key: string, value: CachedSearchEntry): void {
  if (clientSearchCache.has(key)) {
    clientSearchCache.delete(key)
  } else if (clientSearchCache.size >= MAX_CLIENT_CACHE) {
    const oldestKey = clientSearchCache.keys().next().value
    if (oldestKey) clientSearchCache.delete(oldestKey)
  }
  clientSearchCache.set(key, value)
}

export function KiroshiSearchPage(): React.JSX.Element {
  const { t } = useKiroshiI18n()
  const router = useRouter()
  const searchParams = useSearchParams()

  const qParam = searchParams.get("q") || ""
  const categoryParam = (searchParams.get("category") || "general").toLowerCase()
  const timeRangeParam = searchParams.get("time_range") || ""
  const languageParam = searchParams.get("language") || "auto"
  const safeSearchParam = searchParams.get("safesearch") || "0"
  const enginesParam = searchParams.get("engines") || ""

  const cacheKey = `${categoryParam}|${languageParam}|${safeSearchParam}|${timeRangeParam}|${enginesParam}|${qParam.trim().toLowerCase()}`

  const [results, setResults] = React.useState<SearchResult[]>([])
  const [infoboxes, setInfoboxes] = React.useState<InfoboxItem[]>([])
  const [answers, setAnswers] = React.useState<string[]>([])
  const [corrections, setCorrections] = React.useState<string[]>([])
  const [numberOfResults, setNumberOfResults] = React.useState(0)
  const [responseTimeMs, setResponseTimeMs] = React.useState(0)
  const [isLoading, setIsLoading] = React.useState(false)
  const [searchError, setSearchError] = React.useState<string | null>(null)
  const [imageProxyEnabled, setImageProxyEnabled] = React.useState(false)
  const [locales, setLocales] = React.useState<Record<string, string> | undefined>(undefined)
  const [availableEngines, setAvailableEngines] = React.useState<SearxEngineInfo[]>([])
  const [resultsLayout, setResultsLayout] = React.useState<"feed" | "grid">("feed")
  const [reloadNonce, setReloadNonce] = React.useState(0)

  const [page, setPage] = React.useState(1)
  const [hasMore, setHasMore] = React.useState(true)
  const [isLoadingMore, setIsLoadingMore] = React.useState(false)
  const [isPrivateMode, setIsPrivateMode] = React.useState(false)
  const sentinelRef = React.useRef<HTMLDivElement>(null)
  const [, startTransition] = React.useTransition()

  React.useEffect(() => {
    let active = true
    void fetchKiroshiSettings()
      .then((s) => {
        if (active) setImageProxyEnabled(Boolean(s.imageProxyEnabled))
      })
      .catch(() => {})
    void fetchKiroshiConfig()
      .then((cfg) => {
        if (!active) return
        if (cfg.locales) setLocales(cfg.locales)
        if (Array.isArray(cfg.engines)) setAvailableEngines(cfg.engines)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  React.useEffect(() => {
    async function detectPrivate() {
      try {
        if ("storage" in navigator && "estimate" in navigator.storage) {
          const { quota } = await navigator.storage.estimate()
          if (quota && quota < 120_000_000) setIsPrivateMode(true)
        }
      } catch {
        // Ignore
      }
    }
    void detectPrivate()
  }, [])

  // Check client cache first before querying server (server itself stays live / uncached)
  React.useEffect(() => {
    const trimmedQ = qParam.trim()
    if (!trimmedQ) {
      setResults([])
      setInfoboxes([])
      setAnswers([])
      setCorrections([])
      setNumberOfResults(0)
      setResponseTimeMs(0)
      setPage(1)
      setHasMore(false)
      setIsLoading(false)
      setSearchError(null)
      return
    }

    if (reloadNonce === 0) {
      const cached = getClientCache(cacheKey)
      if (cached) {
        setResults(cached.results)
        setInfoboxes(cached.infoboxes)
        setAnswers(cached.answers)
        setCorrections(cached.corrections)
        setNumberOfResults(cached.numberOfResults)
        setResponseTimeMs(cached.responseTimeMs)
        setPage(cached.page)
        setHasMore(cached.hasMore)
        setIsLoading(false)
        setSearchError(null)
        return
      }
    }

    let active = true
    setPage(1)
    setHasMore(true)
    setIsLoading(true)
    setSearchError(null)

    void searchKiroshi({
      q: trimmedQ,
      category: categoryParam,
      engines: enginesParam || undefined,
      pageno: 1,
      time_range: timeRangeParam || undefined,
      language: languageParam || undefined,
      safesearch: safeSearchParam || undefined,
      isPrivate: isPrivateMode,
    })
      .then((data) => {
        if (!active) return
        const nextHasMore = data.results.length > 0
        setResults(data.results)
        setInfoboxes(data.infoboxes)
        setAnswers(data.answers)
        setCorrections(data.corrections)
        setNumberOfResults(data.numberOfResults)
        setResponseTimeMs(data.responseTimeMs)
        setHasMore(nextHasMore)
        setClientCache(cacheKey, {
          results: data.results,
          infoboxes: data.infoboxes,
          answers: data.answers,
          corrections: data.corrections,
          numberOfResults: data.numberOfResults,
          responseTimeMs: data.responseTimeMs,
          page: 1,
          hasMore: nextHasMore,
        })
      })
      .catch((err) => {
        if (!active) return
        setSearchError(err instanceof Error ? err.message : t("search.searchNotice"))
        setResults([])
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [cacheKey, qParam, categoryParam, enginesParam, timeRangeParam, languageParam, safeSearchParam, isPrivateMode, reloadNonce, t])

  const loadNextPage = React.useCallback(async () => {
    const trimmedQ = qParam.trim()
    if (!trimmedQ || isLoading || isLoadingMore || !hasMore) return
    const nextPage = page + 1
    setIsLoadingMore(true)
    try {
      const data = await searchKiroshi({
        q: trimmedQ,
        category: categoryParam,
        engines: enginesParam || undefined,
        pageno: nextPage,
        time_range: timeRangeParam || undefined,
        language: languageParam || undefined,
        safesearch: safeSearchParam || undefined,
        isPrivate: isPrivateMode,
      })
      if (data.results.length === 0) {
        setHasMore(false)
        const existing = getClientCache(cacheKey)
        if (existing) setClientCache(cacheKey, { ...existing, hasMore: false })
      } else {
        setResults((prev) => {
          const seen = new Set(prev.map((r) => `${r.url}|${r.img_src ?? ""}`))
          const unique = data.results.filter((r) => !seen.has(`${r.url}|${r.img_src ?? ""}`))
          const merged = unique.length === 0 ? prev : [...prev, ...unique]
          const nextMore = unique.length > 0
          if (!nextMore) setHasMore(false)
          const existing = getClientCache(cacheKey)
          if (existing) {
            setClientCache(cacheKey, {
              ...existing,
              results: merged,
              page: nextMore ? nextPage : existing.page,
              hasMore: nextMore,
            })
          }
          return merged
        })
        setPage(nextPage)
      }
    } catch {
      setHasMore(false)
    } finally {
      setIsLoadingMore(false)
    }
  }, [cacheKey, qParam, categoryParam, enginesParam, timeRangeParam, languageParam, safeSearchParam, isPrivateMode, isLoading, isLoadingMore, hasMore, page])

  React.useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isLoading && !isLoadingMore && hasMore && results.length > 0) {
          void loadNextPage()
        }
      },
      { rootMargin: "600px" },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [isLoading, isLoadingMore, hasMore, results.length, loadNextPage])

  const navigateToSearch = React.useCallback(
    (
      newQ: string,
      newCat = categoryParam,
      newTime = timeRangeParam,
      newLang = languageParam,
      newSafe = safeSearchParam,
      newEngines = enginesParam,
    ) => {
      const trimmed = newQ.trim()
      if (!trimmed) {
        router.push(newCat && newCat !== "general" ? `/?category=${newCat}` : "/")
        return
      }
      const params = new URLSearchParams()
      params.set("q", trimmed)
      if (newCat && newCat !== "general") params.set("category", newCat)
      if (newTime) params.set("time_range", newTime)
      if (newLang && newLang !== "auto") params.set("language", newLang)
      if (newSafe && newSafe !== "0") params.set("safesearch", newSafe)
      if (newEngines) params.set("engines", newEngines)
      setReloadNonce(0)
      startTransition(() => {
        router.push(`/search?${params.toString()}`)
      })
    },
    [router, categoryParam, timeRangeParam, languageParam, safeSearchParam, enginesParam],
  )

  const handleSelectCategory = React.useCallback(
    (newCat: string) => {
      if (!qParam.trim()) {
        router.replace(newCat === "general" ? "/" : `/?category=${newCat}`, { scroll: false })
        return
      }
      navigateToSearch(qParam, newCat)
    },
    [qParam, navigateToSearch, router],
  )

  const handleChangeFilter = React.useCallback(
    (key: "timeRange" | "language" | "safeSearch", value: string) => {
      navigateToSearch(
        qParam,
        categoryParam,
        key === "timeRange" ? value : timeRangeParam,
        key === "language" ? value : languageParam,
        key === "safeSearch" ? value : safeSearchParam,
        enginesParam,
      )
    },
    [qParam, categoryParam, timeRangeParam, languageParam, safeSearchParam, enginesParam, navigateToSearch],
  )

  const handleApplyAdvanced = React.useCallback(
    (payload: AdvancedSearchPayload) => {
      navigateToSearch(payload.query, categoryParam, payload.timeRange, payload.language, payload.safeSearch, payload.engines)
    },
    [categoryParam, navigateToSearch],
  )

  const isImages = categoryParam === "images"
  const isVideos = categoryParam === "videos"
  const showLayoutToggle = !isImages && !isVideos && results.length > 0

  return (
    <div className="flex min-h-screen w-full flex-col bg-(--background) text-(--foreground) select-text">
      <KiroshiResultsHeader
        query={qParam}
        activeCategory={categoryParam}
        timeRange={timeRangeParam}
        language={languageParam}
        safeSearch={safeSearchParam}
        engines={enginesParam}
        locales={locales}
        availableEngines={availableEngines}
        responseTimeMs={responseTimeMs}
        numberOfResults={numberOfResults}
        layout={showLayoutToggle ? resultsLayout : undefined}
        onChangeLayout={showLayoutToggle ? setResultsLayout : undefined}
        onSubmitSearch={(newQ) => navigateToSearch(newQ, categoryParam)}
        onSelectCategory={handleSelectCategory}
        onChangeFilter={handleChangeFilter}
        onApplyAdvanced={handleApplyAdvanced}
      />

      <main className="flex w-full min-w-0 flex-1 px-3 py-4 sm:px-6 sm:py-5 lg:px-8">
        <div className="flex w-full min-w-0 flex-1 flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
          <div className="min-w-0 flex-1 space-y-4">
            {!qParam.trim() ? (
              <div className="space-y-3 py-24 text-center">
                <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-(--surface-well) text-(--color-grey-vibrant)/60">
                  <IconSearch className="size-6" aria-hidden="true" />
                </div>
                <p className="text-sm text-(--color-grey-vibrant)">{t("home.searchPlaceholder")}</p>
              </div>
            ) : isLoading ? (
              <div className="animate-pulse space-y-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="space-y-2.5 rounded-2xl border border-(--border) bg-(--surface)/50 p-5">
                    <div className="h-3 w-52 rounded bg-(--surface-well)" />
                    <div className="h-5 w-3/5 rounded bg-(--surface-well)" />
                    <div className="h-3.5 w-full max-w-4xl rounded bg-(--surface-well)/70" />
                    <div className="h-3.5 w-2/3 max-w-2xl rounded bg-(--surface-well)/70" />
                  </div>
                ))}
              </div>
            ) : searchError ? (
              <div className="space-y-2 rounded-2xl bg-negative-vibrant/10 p-5 text-start">
                <div className="flex items-center gap-2 font-semibold text-negative-vibrant">
                  <IconInfoCircle className="size-5" aria-hidden="true" />
                  <span>{t("search.searchNotice")}</span>
                </div>
                <p className="text-sm text-(--foreground)/90">{searchError}</p>
                <div className="pt-2">
                  <Button size="s" variant="dim" onClick={() => setReloadNonce((n) => n + 1)} className="text-xs">
                    {t("search.tryAgain")}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {corrections.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-(--color-grey-vibrant)">
                    <IconSparkles className="size-3.5 text-(--color-primary-vibrant)" aria-hidden="true" />
                    <span>{t("search.didYouMean")}</span>
                    {corrections.map((corr) => (
                      <button
                        key={corr}
                        type="button"
                        onClick={() => navigateToSearch(corr, categoryParam)}
                        className="cursor-pointer font-semibold text-(--color-primary-vibrant) italic hover:underline"
                      >
                        {corr}
                      </button>
                    ))}
                  </div>
                )}

                <KiroshiAnswersCard answers={answers} query={qParam} />

                {results.length === 0 ? (
                  <div className="space-y-3 py-24 text-center">
                    <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-(--surface-well) text-(--color-grey-vibrant)/60">
                      <IconSearch className="size-6" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-semibold">{t("search.noResultsTitle", { query: qParam })}</h3>
                    <p className="mx-auto max-w-md text-xs text-(--color-grey-vibrant)">{t("search.noResultsHint")}</p>
                  </div>
                ) : isImages ? (
                  <KiroshiImagesGrid results={results} query={qParam} imageProxyEnabled={imageProxyEnabled} />
                ) : isVideos ? (
                  <KiroshiVideosList results={results} query={qParam} imageProxyEnabled={imageProxyEnabled} />
                ) : (
                  <KiroshiWebResults
                    results={results}
                    query={qParam}
                    category={categoryParam}
                    imageProxyEnabled={imageProxyEnabled}
                    layout={resultsLayout}
                  />
                )}

                <div ref={sentinelRef} className="h-6 w-full" />

                {isLoadingMore && (
                  <div className="flex items-center justify-center gap-2 py-6">
                    <Spinner className="size-5 text-(--color-primary-vibrant)" />
                    <span className="text-xs text-(--color-grey-vibrant)">{t("search.loadingMore")}</span>
                  </div>
                )}

                {!isLoading && !isLoadingMore && hasMore && results.length > 0 && (
                  <div className="flex justify-center py-4">
                    <Button variant="ghost" size="s" onClick={() => void loadNextPage()} className="rounded-full bg-(--surface-well) px-5 text-xs hover:bg-(--surface-well-hover)">
                      {t("search.loadMoreResults")}
                    </Button>
                  </div>
                )}

                {!hasMore && results.length > 0 && (
                  <div className="flex items-center justify-center py-8 text-xs text-(--color-grey-vibrant)/60">
                    <span>{t("search.endOfResults")}</span>
                  </div>
                )}
              </>
            )}
          </div>

          {infoboxes.length > 0 && !isLoading && !isImages && !isVideos && (
            <KiroshiInfobox infoboxes={infoboxes} query={qParam} imageProxyEnabled={imageProxyEnabled} />
          )}
        </div>
      </main>
    </div>
  )
}
