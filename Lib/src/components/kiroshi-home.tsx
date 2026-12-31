"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Card, IconClock, IconExternalLink, IconHistory, IconWorld, Tooltip, TooltipContent, TooltipTrigger, cn } from "@NamelessLiberty/hephaestus"
import { fetchKiroshiHistory } from "../client"
import { useKiroshiI18n } from "../i18n"
import type { HistoryItem } from "../types"
import { KIROSHI_CATEGORIES } from "./kiroshi-category-tabs"
import { KiroshiSearchInput } from "./kiroshi-search-input"

function getDomain(urlStr?: string): string {
  if (!urlStr) return ""
  try {
    return new URL(urlStr).hostname.replace(/^www\./, "")
  } catch {
    return ""
  }
}

export function KiroshiHome(): React.JSX.Element {
  const { t } = useKiroshiI18n()
  const router = useRouter()
  const searchParams = useSearchParams()
  const activeCategory = (searchParams.get("category") || "general").toLowerCase()
  const [recentHistory, setRecentHistory] = React.useState<HistoryItem[]>([])

  React.useEffect(() => {
    let active = true
    void fetchKiroshiHistory({ limit: 24 })
      .then((data) => {
        if (active && Array.isArray(data.history)) {
          setRecentHistory(data.history)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const handleSelectCategory = React.useCallback(
    (categoryId: string) => {
      router.replace(categoryId === "general" ? "/" : `/?category=${categoryId}`, { scroll: false })
    },
    [router],
  )

  const handleSearch = React.useCallback(
    (q: string) => {
      const trimmed = q.trim()
      if (!trimmed) return
      const params = new URLSearchParams({ q: trimmed })
      if (activeCategory && activeCategory !== "general") {
        params.set("category", activeCategory)
      }
      router.push(`/search?${params.toString()}`)
    },
    [router, activeCategory],
  )

  const recentQueries = React.useMemo(() => {
    const seen = new Set<string>()
    const out: HistoryItem[] = []
    for (const item of recentHistory) {
      if (item.type !== "query") continue
      const key = item.query.trim().toLowerCase()
      if (!key || seen.has(key)) continue
      seen.add(key)
      out.push(item)
      if (out.length >= 8) break
    }
    return out
  }, [recentHistory])

  const recentSites = React.useMemo(() => {
    const seen = new Set<string>()
    const out: HistoryItem[] = []
    for (const item of recentHistory) {
      if (item.type !== "site" || !item.url) continue
      if (seen.has(item.url)) continue
      seen.add(item.url)
      out.push(item)
      if (out.length >= 6) break
    }
    return out
  }, [recentHistory])

  return (
    <div className="relative flex min-h-dvh w-full flex-1 flex-col items-center justify-center overflow-x-hidden px-3 py-8 sm:px-6 sm:py-16 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/4 left-1/2 h-[260px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-20 blur-3xl sm:h-[320px] sm:w-[680px]"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(25,240,240,0.45) 0%, rgba(162,59,224,0.35) 45%, rgba(255,43,214,0.2) 70%, transparent 100%)",
        }}
      />

      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center gap-6 sm:gap-10">
        <div className="flex flex-col items-center gap-3 text-center sm:gap-4">
          <div className="flex size-14 items-center justify-center overflow-hidden rounded-2xl border border-(--border) bg-(--surface)/80 shadow-xl sm:size-20">
            <img src="/logo.png" alt="Kiroshi" width={80} height={80} className="size-full object-contain" />
          </div>
          <h1
            className="text-3xl font-extrabold tracking-tight sm:text-6xl"
            style={{
              backgroundImage: "linear-gradient(135deg, #E6FFFF 0%, #19F0F0 24%, #A23BE0 58%, #FF2BD6 100%)",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              color: "transparent",
            }}
          >
            Kiroshi
          </h1>
        </div>

        <div className="w-full max-w-2xl">
          <KiroshiSearchInput
            variant="hero"
            placeholder={t("home.searchPlaceholder")}
            autoFocus
            onSubmit={handleSearch}
          />
        </div>

        {/* Interactive category selector (updates `/` & syncs sidebar without leaving `/`) */}
        <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-2.5">
          {KIROSHI_CATEGORIES.map((cat) => {
            const Icon = cat.icon
            const isActive = activeCategory === cat.id
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleSelectCategory(cat.id)}
                className={cn(
                  "group flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-start text-xs font-medium transition-all duration-150 sm:gap-2.5 sm:px-3.5 sm:py-2.5",
                  isActive
                    ? "bg-primary-container text-primary ring-1 ring-primary/35"
                    : "bg-(--surface-well) text-(--color-grey-vibrant) hover:bg-(--surface-well-hover) hover:text-(--foreground)",
                )}
              >
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors",
                    isActive
                      ? "bg-primary/20 text-primary"
                      : "bg-(--accent)/50 text-(--color-primary-vibrant) group-hover:bg-(--color-primary-vibrant)/15",
                  )}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                </span>
                <span className="truncate">{t(`categoryTabs.${cat.id}`)}</span>
              </button>
            )
          })}
        </div>

        {(recentQueries.length > 0 || recentSites.length > 0) && (
          <Card className="w-full gap-4 bg-(--surface)/60 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-(--color-grey-vibrant) uppercase">
                <IconHistory className="size-3.5 text-(--color-primary-vibrant)" aria-hidden="true" />
                <span>{t("history.title")}</span>
              </div>
              <Tooltip delayDuration={200}>
                <TooltipTrigger>
                  <Link
                    href="/history"
                    className="text-xs font-medium text-(--color-primary-vibrant) transition-opacity hover:opacity-80 hover:underline"
                  >
                    {t("history.all")}
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="left">{t("history.title")}</TooltipContent>
              </Tooltip>
            </div>

            {recentQueries.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {recentQueries.map((item) => {
                  const params = new URLSearchParams({ q: item.query })
                  if (item.category && item.category !== "general") params.set("category", item.category)
                  return (
                    <Link
                      key={item.id}
                      href={`/search?${params.toString()}`}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-(--surface-well) px-2.5 py-1.5 text-xs text-(--foreground) transition-colors hover:bg-(--surface-well-hover)"
                    >
                      <IconClock className="size-3 shrink-0 text-(--color-grey-vibrant)" aria-hidden="true" />
                      <span className="truncate">{item.query}</span>
                    </Link>
                  )
                })}
              </div>
            )}

            {recentSites.length > 0 && (
              <div className="grid gap-2 border-t border-(--border) pt-3 sm:grid-cols-2 lg:grid-cols-3">
                {recentSites.map((item) => {
                  const domain = getDomain(item.url)
                  return (
                    <a
                      key={item.id}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex min-w-0 items-center gap-3 rounded-xl bg-(--background)/50 p-2.5 transition-colors hover:bg-(--surface-well-hover)"
                    >
                      {item.thumbnail ? (
                        <img
                          src={item.thumbnail}
                          alt=""
                          className="size-8 shrink-0 rounded-lg object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-(--accent)/50 text-(--color-grey-vibrant)">
                          <IconWorld className="size-4" aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium text-(--foreground) group-hover:text-(--color-primary-vibrant)">
                          {item.title || domain || item.url}
                        </div>
                        {domain && <div className="truncate font-mono text-[10px] text-(--color-grey-vibrant)">{domain}</div>}
                      </div>
                      <IconExternalLink className="size-3 shrink-0 text-(--color-grey-vibrant) opacity-0 transition-opacity group-hover:opacity-80" aria-hidden="true" />
                    </a>
                  )
                })}
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  )
}
