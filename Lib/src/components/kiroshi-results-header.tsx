"use client"

import * as React from "react"
import Link from "next/link"
import { Tooltip, TooltipContent, TooltipTrigger } from "@NamelessLiberty/hephaestus"
import { useKiroshiI18n } from "../i18n"
import type { SearxEngineInfo } from "../types"
import { KiroshiCategoryTabs } from "./kiroshi-category-tabs"
import { KiroshiFilterToolbar, type AdvancedSearchPayload } from "./kiroshi-filter-toolbar"
import { KiroshiSearchInput } from "./kiroshi-search-input"

export interface KiroshiResultsHeaderProps {
  query: string
  activeCategory: string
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
  onSubmitSearch: (newQuery: string) => void
  onSelectCategory: (categoryId: string) => void
  onChangeFilter: (key: "timeRange" | "language" | "safeSearch", value: string) => void
  onApplyAdvanced: (payload: AdvancedSearchPayload) => void
}

export const KiroshiResultsHeader = React.memo(function KiroshiResultsHeader({
  query,
  activeCategory,
  timeRange,
  language,
  safeSearch,
  engines,
  locales,
  availableEngines,
  responseTimeMs,
  numberOfResults,
  layout,
  onChangeLayout,
  onSubmitSearch,
  onSelectCategory,
  onChangeFilter,
  onApplyAdvanced,
}: KiroshiResultsHeaderProps): React.JSX.Element {
  const { t } = useKiroshiI18n()

  return (
    <header className="sticky top-0 z-30 w-full border-b border-(--border) bg-(--background)/85 backdrop-blur-xl">
      <div className="flex w-full flex-col gap-2 px-3 py-2.5 sm:gap-2.5 sm:px-6 sm:py-3 lg:px-8">
        <div className="flex w-full flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between xl:gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <Tooltip delayDuration={200}>
              <TooltipTrigger className="shrink-0">
                <Link
                  href={activeCategory && activeCategory !== "general" ? `/?category=${activeCategory}` : "/"}
                  className="block overflow-hidden rounded-(--radius-sm)"
                  aria-label={t("resultsHeader.homeTitle")}
                >
                  <img src="/logo.png" alt="Kiroshi" width={36} height={36} className="size-8 rounded-(--radius-sm) object-contain sm:size-9" />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="bottom">{t("resultsHeader.homeTitle")}</TooltipContent>
            </Tooltip>
            <div className="min-w-0 flex-1">
              <KiroshiSearchInput
                initialValue={query}
                variant="compact"
                language={language}
                placeholder={t("resultsHeader.searchPlaceholder")}
                onSubmit={onSubmitSearch}
              />
            </div>
          </div>

          <KiroshiFilterToolbar
            query={query}
            timeRange={timeRange}
            language={language}
            safeSearch={safeSearch}
            engines={engines}
            locales={locales}
            availableEngines={availableEngines}
            responseTimeMs={responseTimeMs}
            numberOfResults={numberOfResults}
            layout={layout}
            onChangeLayout={onChangeLayout}
            onChangeFilter={onChangeFilter}
            onApplyAdvanced={onApplyAdvanced}
            className="shrink-0"
          />
        </div>

        <div className="lg:hidden">
          <KiroshiCategoryTabs activeCategory={activeCategory} onSelectCategory={onSelectCategory} />
        </div>
      </div>
    </header>
  )
})
