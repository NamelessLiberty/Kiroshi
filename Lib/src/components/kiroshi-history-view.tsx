"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  IconCalendar,
  IconClock,
  IconExternalLink,
  IconHistory,
  IconNews,
  IconPhoto,
  IconPlayerPlay,
  IconSearch,
  IconTrash,
  IconWorld,
  Input,
  Spinner,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
  toast,
} from "@NamelessLiberty/hephaestus"
import { clearKiroshiHistory, deleteKiroshiHistoryItem, fetchKiroshiHistory } from "../client"
import { useKiroshiI18n } from "../i18n"
import type { HistoryItem } from "../types"

type TypeFilter = "all" | "query" | "site"
type CategoryFilter = "all" | "general" | "images" | "videos" | "news"

export function KiroshiHistoryView(): React.JSX.Element {
  const { t } = useKiroshiI18n()
  const router = useRouter()
  const [history, setHistory] = React.useState<HistoryItem[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [filterText, setFilterText] = React.useState("")
  const [typeFilter, setTypeFilter] = React.useState<TypeFilter>("all")
  const [categoryFilter, setCategoryFilter] = React.useState<CategoryFilter>("all")
  const [clearDialogOpen, setClearDialogOpen] = React.useState(false)
  const [isClearing, setIsClearing] = React.useState(false)
  const [deletingId, setDeletingId] = React.useState<string | null>(null)

  const loadHistory = React.useCallback(async () => {
    setIsLoading(true)
    try {
      const data = await fetchKiroshiHistory({ limit: 250 })
      setHistory(Array.isArray(data.history) ? data.history : [])
    } catch {
      toast.error(t("history.loadErrorToast"))
    } finally {
      setIsLoading(false)
    }
  }, [t])

  React.useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  const handleSelectQuery = (q: string, category?: string) => {
    const params = new URLSearchParams({ q })
    if (category && category !== "general") params.set("category", category)
    router.push(`/search?${params.toString()}`)
  }

  const handleDeleteItem = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    setDeletingId(id)
    try {
      await deleteKiroshiHistoryItem(id)
      setHistory((prev) => prev.filter((item) => item.id !== id))
      toast.success(t("history.removedToast"))
    } catch {
      toast.error(t("history.deleteErrorToast"))
    } finally {
      setDeletingId(null)
    }
  }

  const handleClearAll = async () => {
    setIsClearing(true)
    try {
      await clearKiroshiHistory()
      setHistory([])
      setClearDialogOpen(false)
      toast.success(t("history.clearedToast"))
    } catch {
      toast.error(t("history.clearErrorToast"))
    } finally {
      setIsClearing(false)
    }
  }

  const filteredHistory = React.useMemo(() => {
    const q = filterText.trim().toLowerCase()
    return history.filter((item) => {
      if (typeFilter !== "all" && item.type !== typeFilter) return false
      if (categoryFilter !== "all" && (item.category || "general").toLowerCase() !== categoryFilter) return false
      if (q) {
        const hay = `${item.query} ${item.title ?? ""} ${item.url ?? ""} ${item.category}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [history, typeFilter, categoryFilter, filterText])

  const groupedHistory = React.useMemo(() => {
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const yesterday = today - 24 * 60 * 60 * 1000
    const sevenDaysAgo = today - 7 * 24 * 60 * 60 * 1000

    const groups = { today: [] as HistoryItem[], yesterday: [] as HistoryItem[], pastWeek: [] as HistoryItem[], older: [] as HistoryItem[] }
    for (const item of filteredHistory) {
      const ts = new Date(item.createdAt).getTime()
      if (ts >= today) groups.today.push(item)
      else if (ts >= yesterday) groups.yesterday.push(item)
      else if (ts >= sevenDaysAgo) groups.pastWeek.push(item)
      else groups.older.push(item)
    }
    return [
      { id: "today", title: t("history.today"), items: groups.today },
      { id: "yesterday", title: t("history.yesterday"), items: groups.yesterday },
      { id: "pastWeek", title: t("history.pastWeek"), items: groups.pastWeek },
      { id: "older", title: t("history.older"), items: groups.older },
    ].filter((g) => g.items.length > 0)
  }, [filteredHistory, t])

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    } catch {
      return ""
    }
  }

  const getDomain = (urlStr?: string) => {
    if (!urlStr) return ""
    try {
      return new URL(urlStr).hostname.replace(/^www\./, "")
    } catch {
      return urlStr
    }
  }

  const getCategoryIcon = (category?: string) => {
    switch (category) {
      case "images":
        return <IconPhoto className="size-4" aria-hidden="true" />
      case "videos":
        return <IconPlayerPlay className="size-4" aria-hidden="true" />
      case "news":
        return <IconNews className="size-4" aria-hidden="true" />
      default:
        return <IconWorld className="size-4" aria-hidden="true" />
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-(--background) text-(--foreground)">
      <header className="sticky top-0 z-30 w-full border-b border-(--border) bg-(--background)/85 backdrop-blur-xl">
        <div className="flex w-full flex-col gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-container text-primary">
                <IconHistory className="size-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-base font-bold tracking-tight sm:text-lg">{t("history.title")}</h1>
              </div>
            </div>

            {history.length > 0 && (
              <Tooltip delayDuration={200}>
                <TooltipTrigger>
                  <Button
                    variant="destructive"
                    size="s"
                    onClick={() => setClearDialogOpen(true)}
                    startIcon={<IconTrash className="size-3.5" aria-hidden="true" />}
                    className="rounded-full text-xs"
                  >
                    {t("history.clearHistory")}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">{t("history.clearHistory")}</TooltipContent>
              </Tooltip>
            )}
          </div>

          {history.length > 0 && (
            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 lg:max-w-lg">
                <IconSearch className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-(--color-grey-vibrant)" aria-hidden="true" />
                <Input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder={t("history.searchPlaceholder")}
                  className="h-9 rounded-full border-(--border) bg-(--surface-well) ps-9 pe-4 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 rounded-full bg-(--surface-well) p-1">
                  {(["all", "query", "site"] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setTypeFilter(val)}
                      className={cn(
                        "flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors",
                        typeFilter === val ? "bg-(--background) text-(--foreground) shadow-2xs" : "text-(--color-grey-vibrant) hover:text-(--foreground)",
                      )}
                    >
                      {val === "query" && <IconSearch className="size-3" aria-hidden="true" />}
                      {val === "site" && <IconExternalLink className="size-3" aria-hidden="true" />}
                      <span>{t(val === "all" ? "history.all" : val === "query" ? "history.searches" : "history.visitedSites")}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 overflow-x-auto">
                  {(["all", "general", "images", "videos", "news"] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={cn(
                        "flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
                        categoryFilter === cat
                          ? "bg-primary-container text-primary"
                          : "bg-(--surface-well) text-(--color-grey-vibrant) hover:bg-(--surface-well-hover) hover:text-(--foreground)",
                      )}
                    >
                      {cat !== "all" && <span className="size-3.5 [&>svg]:size-3.5">{getCategoryIcon(cat)}</span>}
                      <span>{t(cat === "all" ? "history.allCategories" : cat === "general" ? "history.web" : `history.${cat}`)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Single-column chronological card feed matching search results */}
      <main className="w-full flex-1 px-4 py-5 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="animate-pulse space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-16 rounded-2xl border border-(--border) bg-(--surface)/50" />
            ))}
          </div>
        ) : history.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-(--surface-well) text-(--color-grey-vibrant)">
              <IconHistory className="size-7" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-semibold">{t("history.emptyTitle")}</h2>
            <p className="max-w-md text-xs text-(--color-grey-vibrant)">{t("history.emptyDescription")}</p>
            <Button size="s" onClick={() => router.push("/")} className="mt-2 rounded-full px-5 text-xs">
              {t("history.startSearching")}
            </Button>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="py-16 text-center text-xs text-(--color-grey-vibrant)">{t("history.noMatches")}</div>
        ) : (
          <div className="space-y-7">
            {groupedHistory.map((group) => (
              <section key={group.id} className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-(--color-grey-vibrant) uppercase">
                  <IconCalendar className="size-3.5 text-primary" aria-hidden="true" />
                  <span>{group.title}</span>
                  <span className="rounded-full bg-(--surface-well) px-2 py-0.5 font-mono text-[10px] font-medium text-(--color-grey-vibrant)">
                    {group.items.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {group.items.map((item) => {
                    const isDeleting = deletingId === item.id
                    const timeStr = formatTime(item.createdAt)

                    if (item.type === "site") {
                      const domain = getDomain(item.url)
                      return (
                        <article
                          key={item.id}
                          className="flex min-w-0 items-center justify-between gap-4 rounded-2xl border border-(--border) bg-(--surface)/70 p-4 text-start transition-colors hover:bg-(--surface)"
                        >
                          <span className="hidden w-20 shrink-0 font-mono text-xs tabular-nums text-(--color-grey-vibrant) sm:block">
                            {timeStr}
                          </span>

                          {item.thumbnail ? (
                            <img src={item.thumbnail} alt="" className="size-11 shrink-0 rounded-xl bg-(--accent)/25 object-cover" loading="lazy" />
                          ) : (
                            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-(--surface-well) text-(--color-grey-vibrant)">
                              {getCategoryIcon(item.category)}
                            </div>
                          )}

                          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-(--color-grey-vibrant)">
                              <span className="font-mono text-[11px] sm:hidden">{timeStr}</span>
                              {domain && <span className="truncate font-mono text-[11px] font-medium text-(--foreground)/75">{domain}</span>}
                              {item.category && item.category !== "general" && (
                                <Badge variant="secondary" className="shrink-0 px-1.5 py-0 text-[10px] font-normal">
                                  {item.category}
                                </Badge>
                              )}
                            </div>

                            <a
                              href={item.url || "#"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold text-(--color-primary-vibrant) hover:underline sm:text-base"
                            >
                              <span className="truncate">{item.title || item.url || t("history.visitedSiteFallback")}</span>
                              <IconExternalLink className="size-3.5 shrink-0 opacity-50" aria-hidden="true" />
                            </a>

                            {item.query && item.query !== item.title && (
                              <button
                                type="button"
                                onClick={() => handleSelectQuery(item.query, item.category)}
                                className="w-fit max-w-full cursor-pointer truncate text-start text-xs text-(--color-grey-vibrant) hover:text-(--foreground) hover:underline"
                              >
                                {t("history.fromSearch")} <span className="font-medium">{item.query}</span>
                              </button>
                            )}
                          </div>

                          <Tooltip delayDuration={200}>
                            <TooltipTrigger className="shrink-0">
                              <Button
                                variant="ghost"
                                size="s"
                                iconOnly
                                disabled={isDeleting}
                                onClick={(e) => void handleDeleteItem(e, item.id)}
                                className="rounded-lg text-(--color-grey-vibrant) hover:bg-destructive/10 hover:text-destructive"
                                aria-label={t("history.deleteAria", { name: item.title || t("history.siteFallback") })}
                              >
                                {isDeleting ? <Spinner className="size-3.5" /> : <IconTrash className="size-4" aria-hidden="true" />}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent side="left">{t("history.deleteAria", { name: item.title || t("history.siteFallback") })}</TooltipContent>
                          </Tooltip>
                        </article>
                      )
                    }

                    return (
                      <article
                        key={item.id}
                        onClick={() => handleSelectQuery(item.query, item.category)}
                        className="flex min-w-0 cursor-pointer items-center justify-between gap-4 rounded-2xl border border-(--border) bg-(--surface)/70 p-4 text-start transition-colors hover:bg-(--surface)"
                      >
                        <span className="hidden w-20 shrink-0 font-mono text-xs tabular-nums text-(--color-grey-vibrant) sm:block">
                          {timeStr}
                        </span>

                        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-(--surface-well) text-(--color-grey-vibrant)">
                          <IconClock className="size-4" aria-hidden="true" />
                        </div>

                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-(--color-grey-vibrant)">
                            <span className="font-mono text-[11px] sm:hidden">{timeStr}</span>
                            {item.category && item.category !== "general" && (
                              <Badge variant="secondary" className="shrink-0 px-1.5 py-0 text-[10px] font-normal">
                                {item.category}
                              </Badge>
                            )}
                          </div>
                          <div className="truncate text-sm font-semibold text-(--foreground) sm:text-base">{item.query}</div>
                        </div>

                        <Tooltip delayDuration={200}>
                          <TooltipTrigger className="shrink-0">
                            <Button
                              variant="ghost"
                              size="s"
                              iconOnly
                              disabled={isDeleting}
                              onClick={(e) => void handleDeleteItem(e, item.id)}
                              className="rounded-lg text-(--color-grey-vibrant) hover:bg-destructive/10 hover:text-destructive"
                              aria-label={t("history.deleteAria", { name: item.query })}
                            >
                              {isDeleting ? <Spinner className="size-3.5" /> : <IconTrash className="size-4" aria-hidden="true" />}
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent side="left">{t("history.deleteAria", { name: item.query })}</TooltipContent>
                        </Tooltip>
                      </article>
                    )
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      <Dialog open={clearDialogOpen} onOpenChange={setClearDialogOpen}>
        <DialogContent size="m" className="space-y-4 p-5">
          <DialogHeader className="space-y-1.5 text-start">
            <DialogTitle className="text-base font-semibold">{t("history.clearDialogTitle")}</DialogTitle>
            <p className="text-xs leading-normal text-(--color-grey-vibrant)">{t("history.clearDialogDescription")}</p>
          </DialogHeader>
          <div className="flex items-center justify-end gap-2 border-t border-(--border) pt-2">
            <Button type="button" variant="ghost" size="s" disabled={isClearing} onClick={() => setClearDialogOpen(false)} className="text-xs">
              {t("history.cancel")}
            </Button>
            <Button type="button" variant="destructive" size="s" disabled={isClearing} onClick={() => void handleClearAll()} className="gap-1.5 text-xs font-semibold">
              {isClearing ? <Spinner className="size-3.5" /> : <IconTrash className="size-3.5" aria-hidden="true" />}
              <span>{t("history.clearEverything")}</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
