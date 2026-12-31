"use client"

import * as React from "react"
import {
  Button,
  IconAtom,
  IconCode,
  IconFolder,
  IconMap,
  IconMusic,
  IconNews,
  IconPhoto,
  IconPlayerPlay,
  IconUsers,
  IconWorld,
  cn,
} from "@NamelessLiberty/hephaestus"
import { useKiroshiI18n } from "../i18n"
import type { SearchCategoryId } from "../types"

export const KIROSHI_CATEGORIES: Array<{ id: SearchCategoryId; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "general", icon: IconWorld },
  { id: "images", icon: IconPhoto },
  { id: "videos", icon: IconPlayerPlay },
  { id: "news", icon: IconNews },
  { id: "map", icon: IconMap },
  { id: "music", icon: IconMusic },
  { id: "it", icon: IconCode },
  { id: "science", icon: IconAtom },
  { id: "files", icon: IconFolder },
  { id: "social_media", icon: IconUsers },
]

export interface KiroshiCategoryTabsProps {
  activeCategory: string
  onSelectCategory: (categoryId: string) => void
  className?: string
}

export const KiroshiCategoryTabs = React.memo(function KiroshiCategoryTabs({
  activeCategory,
  onSelectCategory,
  className,
}: KiroshiCategoryTabsProps): React.JSX.Element {
  const { t } = useKiroshiI18n()

  return (
    <nav aria-label={t("categoryTabs.ariaLabel")} className={cn("relative flex items-center overflow-hidden", className)}>
      <div role="tablist" aria-orientation="horizontal" className="no-scrollbar flex w-full items-center gap-1 overflow-x-auto py-0.5">
        {KIROSHI_CATEGORIES.map((cat) => {
          const Icon = cat.icon
          const isActive = activeCategory === cat.id
          return (
            <Button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              variant={isActive ? "dim" : "ghost"}
              size="s"
              startIcon={<Icon className="size-3.5 shrink-0" aria-hidden="true" />}
              onClick={() => onSelectCategory(cat.id)}
              className={cn(
                "shrink-0 rounded-full border-0 text-xs",
                isActive
                  ? "bg-primary-container font-semibold text-primary"
                  : "bg-(--surface-well) text-(--color-grey-vibrant) hover:bg-(--surface-well-hover) hover:text-(--foreground)",
              )}
            >
              {t(`categoryTabs.${cat.id}`)}
            </Button>
          )
        })}
      </div>
    </nav>
  )
})
