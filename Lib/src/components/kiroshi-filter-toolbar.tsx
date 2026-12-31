"use client"

import * as React from "react"
import {
  Badge,
  Button,
  Calendar,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
  IconAdjustments,
  IconCalendar,
  IconCheck,
  IconChevronDown,
  IconLayoutGrid,
  IconList,
  IconSearch,
  Input,
  Label,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
  formatIsoDate,
  parseIsoDate,
  type CalendarDateRange,
} from "@NamelessLiberty/hephaestus"
import { useKiroshiI18n } from "../i18n"
import type { SearxEngineInfo } from "../types"

export const TIME_RANGES = [
  { id: "anytime", value: "" },
  { id: "day", value: "day" },
  { id: "week", value: "week" },
  { id: "month", value: "month" },
  { id: "year", value: "year" },
] as const

export const LANGUAGE_OPTIONS = [
  { id: "auto", value: "auto" },
  { id: "enUS", value: "en-US" },
  { id: "jaJP", value: "ja-JP" },
  { id: "deDE", value: "de-DE" },
  { id: "frFR", value: "fr-FR" },
  { id: "esES", value: "es-ES" },
  { id: "zhCN", value: "zh-CN" },
  { id: "all", value: "all" },
] as const

export const SAFE_SEARCH_OPTIONS = [
  { id: "off", value: "0" },
  { id: "moderate", value: "1" },
  { id: "strict", value: "2" },
] as const

export interface AdvancedSearchPayload {
  query: string
  engines: string
  timeRange: string
  language: string
  safeSearch: string
}

function stripDateOperators(q: string): { baseQuery: string; after: string; before: string } {
  let after = ""
  let before = ""
  const baseQuery = q
    .replace(/\bafter:(\d{4}-\d{2}-\d{2})\b/gi, (_, d: string) => {
      after = d
      return ""
    })
    .replace(/\bbefore:(\d{4}-\d{2}-\d{2})\b/gi, (_, d: string) => {
      before = d
      return ""
    })
    .replace(/\s+/g, " ")
    .trim()
  return { baseQuery, after, before }
}

function applyDateOperators(q: string, after: string, before: string): string {
  const { baseQuery } = stripDateOperators(q)
  const parts = [baseQuery]
  if (after) parts.push(`after:${after}`)
  if (before) parts.push(`before:${before}`)
  return parts.filter(Boolean).join(" ").trim()
}

function FilterDropdown({
  label,
  tooltip,
  value,
  options,
  onSelect,
  footer,
}: {
  label: string
  tooltip?: string
  value: string
  options: Array<{ id: string; label: string; value: string }>
  onSelect: (value: string) => void
  footer?: React.ReactNode
}) {
  const trigger = (
    <DropdownTrigger
      variant="ghost"
      size="s"
      endIcon={<IconChevronDown className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />}
      className="shrink-0 whitespace-nowrap rounded-full border-0 bg-(--surface-well) text-xs font-medium text-(--color-grey-vibrant) hover:bg-(--surface-well-hover) hover:text-(--foreground)"
    >
      <span>{label}</span>
    </DropdownTrigger>
  )

  return (
    <Dropdown>
      {tooltip ? (
        <Tooltip delayDuration={300}>
          <TooltipTrigger className="shrink-0">{trigger}</TooltipTrigger>
          <TooltipContent side="bottom">{tooltip}</TooltipContent>
        </Tooltip>
      ) : (
        trigger
      )}
      <DropdownContent side="bottom" align="start" className="max-h-96 w-60 overflow-y-auto">
        {options.map((opt) => {
          const isSelected = value === opt.value
          return (
            <DropdownItem
              key={opt.id}
              onSelect={() => onSelect(opt.value)}
              className={cn("justify-between text-xs", isSelected && "bg-primary-container font-semibold text-primary")}
            >
              <span className="truncate">{opt.label}</span>
              {isSelected && <IconCheck className="size-3.5 shrink-0 text-primary" aria-hidden="true" />}
            </DropdownItem>
          )
        })}
        {footer}
      </DropdownContent>
    </Dropdown>
  )
}

export interface KiroshiFilterToolbarProps {
  query: string
  timeRange: string
  language: string
  safeSearch: string
  engines?: string
  locales?: Record<string, string>
  availableEngines?: SearxEngineInfo[]
  responseTimeMs?: number
  numberOfResults?: number
  layout?: "feed" | "grid"
  onChangeLayout?: (layout: "feed" | "grid") => void
  onChangeFilter: (key: "timeRange" | "language" | "safeSearch", value: string) => void
  onApplyAdvanced?: (payload: AdvancedSearchPayload) => void
  className?: string
}

export const KiroshiFilterToolbar = React.memo(function KiroshiFilterToolbar({
  query,
  timeRange,
  language,
  safeSearch,
  engines = "",
  locales,
  availableEngines = [],
  responseTimeMs = 0,
  numberOfResults = 0,
  layout,
  onChangeLayout,
  onChangeFilter,
  onApplyAdvanced,
  className,
}: KiroshiFilterToolbarProps): React.JSX.Element {
  const { t } = useKiroshiI18n()
  const [dateDialogOpen, setDateDialogOpen] = React.useState(false)
  const [advDialogOpen, setAdvDialogOpen] = React.useState(false)
  const [advCalendarOpen, setAdvCalendarOpen] = React.useState(false)

  const parsedDates = React.useMemo(() => stripDateOperators(query), [query])
  const [dateRange, setDateRange] = React.useState<CalendarDateRange | undefined>(() => {
    const from = parseIsoDate(parsedDates.after)
    const to = parseIsoDate(parsedDates.before)
    return from || to ? { from, to } : undefined
  })

  // Advanced search fields
  const [advBase, setAdvBase] = React.useState("")
  const [advExact, setAdvExact] = React.useState("")
  const [advExclude, setAdvExclude] = React.useState("")
  const [advSite, setAdvSite] = React.useState("")
  const [advFiletype, setAdvFiletype] = React.useState("")
  const [advIntitle, setAdvIntitle] = React.useState("")
  const [advInurl, setAdvInurl] = React.useState("")
  const [advDateRange, setAdvDateRange] = React.useState<CalendarDateRange | undefined>(undefined)
  const [advLang, setAdvLang] = React.useState(language)
  const [advSafe, setAdvSafe] = React.useState(safeSearch)
  const [advTime, setAdvTime] = React.useState(timeRange)
  const [advEngines, setAdvEngines] = React.useState<string[]>([])

  React.useEffect(() => {
    const from = parseIsoDate(parsedDates.after)
    const to = parseIsoDate(parsedDates.before)
    setDateRange(from || to ? { from, to } : undefined)
  }, [parsedDates.after, parsedDates.before])

  const openAdvanced = () => {
    let q = parsedDates.baseQuery
    let exact = ""
    let site = ""
    let filetype = ""
    let intitle = ""
    let inurl = ""
    const excludes: string[] = []

    q = q.replace(/"([^"]+)"/g, (_, p: string) => {
      exact = exact ? `${exact} ${p}` : p
      return ""
    })
    q = q.replace(/\bsite:([^\s]+)/gi, (_, v: string) => {
      site = v
      return ""
    })
    q = q.replace(/\bfiletype:([^\s]+)/gi, (_, v: string) => {
      filetype = v
      return ""
    })
    q = q.replace(/\bintitle:([^\s]+)/gi, (_, v: string) => {
      intitle = v
      return ""
    })
    q = q.replace(/\binurl:([^\s]+)/gi, (_, v: string) => {
      inurl = v
      return ""
    })
    q = q.replace(/(?:^|\s)-([^\s]+)/g, (_, v: string) => {
      excludes.push(v)
      return " "
    })

    const from = parseIsoDate(parsedDates.after)
    const to = parseIsoDate(parsedDates.before)

    setAdvBase(q.replace(/\s+/g, " ").trim())
    setAdvExact(exact)
    setAdvExclude(excludes.join(" "))
    setAdvSite(site)
    setAdvFiletype(filetype)
    setAdvIntitle(intitle)
    setAdvInurl(inurl)
    setAdvDateRange(from || to ? { from, to } : undefined)
    setAdvCalendarOpen(false)
    setAdvLang(language)
    setAdvSafe(safeSearch)
    setAdvTime(timeRange)
    setAdvEngines(
      engines
        .split(",")
        .map((e) => e.trim())
        .filter(Boolean),
    )
    setAdvDialogOpen(true)
  }

  const handleApplyCustomDate = () => {
    const after = dateRange?.from ? formatIsoDate(dateRange.from) : ""
    const before = dateRange?.to ? formatIsoDate(dateRange.to) : ""
    const nextQ = applyDateOperators(query, after, before)
    onApplyAdvanced?.({
      query: nextQ,
      engines,
      timeRange: "",
      language,
      safeSearch,
    })
    setDateDialogOpen(false)
  }

  const handleClearCustomDate = () => {
    setDateRange(undefined)
    onApplyAdvanced?.({
      query: parsedDates.baseQuery,
      engines,
      timeRange: "",
      language,
      safeSearch,
    })
    setDateDialogOpen(false)
  }

  const handleSubmitAdvanced = (e: React.FormEvent) => {
    e.preventDefault()
    const parts: string[] = []
    if (advBase.trim()) parts.push(advBase.trim())
    if (advExact.trim()) parts.push(`"${advExact.trim()}"`)
    for (const token of advExclude.split(/\s+/).filter(Boolean)) {
      parts.push(token.startsWith("-") ? token : `-${token}`)
    }
    if (advSite.trim()) parts.push(`site:${advSite.trim()}`)
    if (advFiletype.trim()) parts.push(`filetype:${advFiletype.trim()}`)
    if (advIntitle.trim()) parts.push(`intitle:${advIntitle.trim()}`)
    if (advInurl.trim()) parts.push(`inurl:${advInurl.trim()}`)
    const advFrom = advDateRange?.from ? formatIsoDate(advDateRange.from) : ""
    const advTo = advDateRange?.to ? formatIsoDate(advDateRange.to) : ""
    if (advFrom) parts.push(`after:${advFrom}`)
    if (advTo) parts.push(`before:${advTo}`)
    const builtQuery = parts.join(" ").trim()
    if (!builtQuery) return

    onApplyAdvanced?.({
      query: builtQuery,
      engines: advEngines.join(","),
      timeRange: advFrom || advTo ? "" : advTime,
      language: advLang,
      safeSearch: advSafe,
    })
    setAdvDialogOpen(false)
  }

  const toggleAdvEngine = (name: string) => {
    setAdvEngines((prev) => (prev.includes(name) ? prev.filter((e) => e !== name) : [...prev, name]))
  }

  const timeRangeOptions = TIME_RANGES.map((item) => ({
    id: item.id,
    value: item.value,
    label: t(`filterToolbar.timeRanges.${item.id}`),
  }))

  const languageOptions = React.useMemo(() => {
    const base = LANGUAGE_OPTIONS.map((item) => ({
      id: item.id,
      value: item.value,
      label: t(`filterToolbar.languages.${item.id}`),
    }))
    if (!locales) return base
    const existing = new Set<string>(base.map((b) => b.value))
    const extra = Object.entries(locales)
      .filter(([code]) => !existing.has(code))
      .map(([code, name]) => ({ id: code, value: code, label: `${name} (${code})` }))
    return [...base, ...extra]
  }, [locales, t])

  const safeSearchOptions = SAFE_SEARCH_OPTIONS.map((item) => ({
    id: item.id,
    value: item.value,
    label: t(`filterToolbar.safeSearch.${item.id}`),
  }))

  const hasCustomDates = Boolean(parsedDates.after || parsedDates.before)
  const customRangeLabel = hasCustomDates
    ? [parsedDates.after, parsedDates.before].filter(Boolean).join(" → ")
    : t("filterToolbar.timeRanges.anytime")

  const currentLangLabel = languageOptions.find((l) => l.value === language)?.label ?? language
  const currentTimeLabel = hasCustomDates
    ? customRangeLabel
    : (timeRangeOptions.find((tr) => tr.value === timeRange)?.label ?? t("filterToolbar.timeRanges.anytime"))
  const currentSafeLabel = safeSearchOptions.find((s) => s.value === safeSearch)?.label ?? t("filterToolbar.safeSearch.fallback")

  const activeAdvancedCount = engines.split(",").filter(Boolean).length

  const selectedFromStr = dateRange?.from ? formatIsoDate(dateRange.from) : "—"
  const selectedToStr = dateRange?.to ? formatIsoDate(dateRange.to) : "—"
  const advFromStr = advDateRange?.from ? formatIsoDate(advDateRange.from) : ""
  const advToStr = advDateRange?.to ? formatIsoDate(advDateRange.to) : ""

  return (
    <>
      <div className={cn("no-scrollbar flex w-full min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto text-xs text-(--color-grey-vibrant) xl:w-auto", className)}>
        <FilterDropdown
          label={currentLangLabel}
          tooltip={t("defaults.defaultLanguage")}
          value={language}
          options={languageOptions}
          onSelect={(val) => onChangeFilter("language", val)}
        />
        <FilterDropdown
          label={currentTimeLabel}
          tooltip={t("defaults.defaultTimeRange")}
          value={hasCustomDates ? "__custom__" : timeRange}
          options={timeRangeOptions}
          onSelect={(val) => {
            if (hasCustomDates) {
              onApplyAdvanced?.({ query: parsedDates.baseQuery, engines, timeRange: val, language, safeSearch })
            } else {
              onChangeFilter("timeRange", val)
            }
          }}
          footer={
            <>
              <DropdownSeparator />
              <DropdownItem onSelect={() => setDateDialogOpen(true)} className="gap-2 text-xs">
                <IconCalendar className="size-3.5 text-primary" aria-hidden="true" />
                <span>{t("filterToolbar.customRange")}</span>
              </DropdownItem>
            </>
          }
        />
        <FilterDropdown
          label={currentSafeLabel}
          tooltip={t("defaults.safeSearch")}
          value={safeSearch}
          options={safeSearchOptions}
          onSelect={(val) => onChangeFilter("safeSearch", val)}
        />

        {onApplyAdvanced && (
          <Tooltip delayDuration={200}>
            <TooltipTrigger className="shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="s"
                onClick={openAdvanced}
                startIcon={<IconAdjustments className="size-3.5 shrink-0" aria-hidden="true" />}
                className={cn(
                  "shrink-0 whitespace-nowrap rounded-full border-0 text-xs font-medium",
                  activeAdvancedCount > 0
                    ? "bg-primary-container text-primary"
                    : "bg-(--surface-well) text-(--color-grey-vibrant) hover:bg-(--surface-well-hover) hover:text-(--foreground)",
                )}
              >
                <span>{t("advancedSearch.button")}</span>
                {activeAdvancedCount > 0 && (
                  <Badge size="xs" variant="primary" className="ms-0.5 px-1.5 text-[10px]">
                    {activeAdvancedCount}
                  </Badge>
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{t("advancedSearch.title")}</TooltipContent>
          </Tooltip>
        )}

        {layout && onChangeLayout && (
          <div className="flex shrink-0 items-center gap-0.5 rounded-full bg-(--surface-well) p-0.5">
            <Tooltip delayDuration={200}>
              <TooltipTrigger>
                <button
                  type="button"
                  onClick={() => onChangeLayout("feed")}
                  aria-pressed={layout === "feed"}
                  aria-label="List view"
                  className={cn(
                    "flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors",
                    layout === "feed" ? "bg-(--background) text-(--foreground) shadow-2xs" : "text-(--color-grey-vibrant) hover:text-(--foreground)",
                  )}
                >
                  <IconList className="size-3.5" aria-hidden="true" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">List view</TooltipContent>
            </Tooltip>
            <Tooltip delayDuration={200}>
              <TooltipTrigger>
                <button
                  type="button"
                  onClick={() => onChangeLayout("grid")}
                  aria-pressed={layout === "grid"}
                  aria-label="Grid view"
                  className={cn(
                    "flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors",
                    layout === "grid" ? "bg-(--background) text-(--foreground) shadow-2xs" : "text-(--color-grey-vibrant) hover:text-(--foreground)",
                  )}
                >
                  <IconLayoutGrid className="size-3.5" aria-hidden="true" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Grid view</TooltipContent>
            </Tooltip>
          </div>
        )}

        {responseTimeMs > 0 && (
          <div className="hidden shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-(--surface-well) px-2.5 py-1 font-mono text-[11px] tabular-nums text-(--color-grey-vibrant) md:flex">
            <span>{(responseTimeMs / 1000).toFixed(2)}s</span>
            {numberOfResults > 0 && <span>{t("filterToolbar.resultsCount", { count: numberOfResults.toLocaleString() })}</span>}
          </div>
        )}
      </div>

      {/* Custom Date Range Dialog with Hephaestus Calendar */}
      <Dialog open={dateDialogOpen} onOpenChange={setDateDialogOpen}>
        <DialogContent size="m" className="w-fit max-w-[95vw] space-y-4 p-5">
          <DialogHeader className="text-start">
            <DialogTitle className="flex items-center gap-2 text-base font-semibold">
              <IconCalendar className="size-4 text-primary" aria-hidden="true" />
              <span>{t("filterToolbar.customRange")}</span>
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-(--surface-well) px-3 py-2">
              <div className="text-[10px] font-medium uppercase tracking-wide text-(--color-grey-vibrant)">{t("filterToolbar.dateFrom")}</div>
              <div className="mt-0.5 font-mono font-semibold text-foreground">{selectedFromStr}</div>
            </div>
            <div className="rounded-xl bg-(--surface-well) px-3 py-2">
              <div className="text-[10px] font-medium uppercase tracking-wide text-(--color-grey-vibrant)">{t("filterToolbar.dateTo")}</div>
              <div className="mt-0.5 font-mono font-semibold text-foreground">{selectedToStr}</div>
            </div>
          </div>

          <div className="flex justify-center">
            <Calendar
              mode="range"
              captionLayout="dropdown"
              selected={dateRange}
              defaultMonth={dateRange?.from ?? dateRange?.to ?? new Date()}
              onSelect={(value) => {
                if (!Array.isArray(value) && !(value instanceof Date)) {
                  setDateRange(value)
                }
              }}
              className="bg-transparent p-1 shadow-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-(--border) pt-3">
            <Button type="button" variant="ghost" size="s" onClick={handleClearCustomDate} className="text-xs">
              {t("defaults.reset")}
            </Button>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" size="s" onClick={() => setDateDialogOpen(false)} className="text-xs">
                {t("history.cancel")}
              </Button>
              <Button type="button" variant="primary" size="s" onClick={handleApplyCustomDate} className="text-xs">
                {t("advancedSearch.apply")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Advanced Search Dialog */}
      <Dialog open={advDialogOpen} onOpenChange={setAdvDialogOpen}>
        <DialogContent className="max-h-[88dvh] w-[95vw] max-w-2xl overflow-y-auto p-5">
          <DialogHeader className="text-start">
            <DialogTitle className="flex items-center gap-2 text-base font-semibold">
              <IconAdjustments className="size-4 text-primary" aria-hidden="true" />
              <span>{t("advancedSearch.title")}</span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmitAdvanced} className="mt-3 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="adv-all">{t("advancedSearch.allWords")}</Label>
                <Input id="adv-all" value={advBase} onChange={(e) => setAdvBase(e.target.value)} placeholder={t("searchInput.placeholder")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adv-exact">{t("advancedSearch.exactPhrase")}</Label>
                <Input id="adv-exact" value={advExact} onChange={(e) => setAdvExact(e.target.value)} placeholder="exact phrase" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adv-exclude">{t("advancedSearch.excludeWords")}</Label>
                <Input id="adv-exclude" value={advExclude} onChange={(e) => setAdvExclude(e.target.value)} placeholder="word1 word2" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adv-site">{t("advancedSearch.site")}</Label>
                <Input id="adv-site" value={advSite} onChange={(e) => setAdvSite(e.target.value)} placeholder="github.com" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adv-filetype">{t("advancedSearch.filetype")}</Label>
                <Input id="adv-filetype" value={advFiletype} onChange={(e) => setAdvFiletype(e.target.value)} placeholder="pdf" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adv-intitle">{t("advancedSearch.intitle")}</Label>
                <Input id="adv-intitle" value={advIntitle} onChange={(e) => setAdvIntitle(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adv-inurl">{t("advancedSearch.inurl")}</Label>
                <Input id="adv-inurl" value={advInurl} onChange={(e) => setAdvInurl(e.target.value)} />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label>{t("filterToolbar.customRange")}</Label>
                <button
                  type="button"
                  onClick={() => setAdvCalendarOpen((o) => !o)}
                  className="flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-(--border) bg-(--surface-well) px-3 text-xs text-foreground transition-colors hover:bg-(--surface-well-hover)"
                >
                  <span className="flex items-center gap-2 font-mono">
                    <IconCalendar className="size-4 text-primary" aria-hidden="true" />
                    <span className={cn(!advFromStr && !advToStr && "font-sans text-(--color-grey-vibrant)")}>
                      {advFromStr || advToStr ? [advFromStr || "…", advToStr || "…"].join(" → ") : t("filterToolbar.timeRanges.anytime")}
                    </span>
                  </span>
                  {(advFromStr || advToStr) && (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation()
                        setAdvDateRange(undefined)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          e.stopPropagation()
                          setAdvDateRange(undefined)
                        }
                      }}
                      className="text-[11px] font-medium text-(--color-grey-vibrant) hover:text-foreground"
                    >
                      {t("defaults.reset")}
                    </span>
                  )}
                </button>
                {advCalendarOpen && (
                  <div className="mt-2 flex justify-center rounded-xl border border-(--border) bg-(--surface-well)/60 p-2">
                    <Calendar
                      mode="range"
                      captionLayout="dropdown"
                      selected={advDateRange}
                      defaultMonth={advDateRange?.from ?? advDateRange?.to ?? new Date()}
                      onSelect={(value) => {
                        if (!Array.isArray(value) && !(value instanceof Date)) {
                          setAdvDateRange(value)
                        }
                      }}
                      className="bg-transparent p-1 shadow-none"
                    />
                  </div>
                )}
              </div>
            </div>

            {availableEngines.length > 0 && (
              <div className="space-y-2 border-t border-(--border) pt-3">
                <div className="flex items-center justify-between">
                  <Label>{t("defaults.engines")}</Label>
                  {advEngines.length > 0 && (
                    <button type="button" onClick={() => setAdvEngines([])} className="cursor-pointer text-xs text-(--color-grey-vibrant) hover:text-(--foreground)">
                      {t("defaults.reset")}
                    </button>
                  )}
                </div>
                <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                  {availableEngines.map((eng) => {
                    const selected = advEngines.includes(eng.name)
                    return (
                      <button key={eng.name} type="button" onClick={() => toggleAdvEngine(eng.name)} className="cursor-pointer">
                        <Badge variant={selected ? "primary" : "secondary"} className="font-mono text-[11px]">
                          {eng.name}
                        </Badge>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-(--border) pt-3">
              <Button type="button" variant="ghost" size="s" onClick={() => setAdvDialogOpen(false)} className="text-xs">
                {t("history.cancel")}
              </Button>
              <Button type="submit" variant="primary" size="s" startIcon={<IconSearch className="size-3.5" aria-hidden="true" />} className="text-xs">
                {t("searchInput.search")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
})
