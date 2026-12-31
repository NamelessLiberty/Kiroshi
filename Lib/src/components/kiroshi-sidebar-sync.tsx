"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
  IconAtom,
  IconCode,
  IconFolder,
  IconHistory,
  IconMap,
  IconMusic,
  IconNews,
  IconPhoto,
  IconPlayerPlay,
  IconSearch,
  IconUsers,
  IconWorld,
  useAppSidebar,
  type AppSidebarConfig,
} from "@NamelessLiberty/hephaestus"
import { useKiroshiI18n } from "../i18n"

const CATEGORY_DEFS = [
  { id: "general", Icon: IconWorld },
  { id: "images", Icon: IconPhoto },
  { id: "videos", Icon: IconPlayerPlay },
  { id: "news", Icon: IconNews },
  { id: "map", Icon: IconMap },
  { id: "music", Icon: IconMusic },
  { id: "it", Icon: IconCode },
  { id: "science", Icon: IconAtom },
  { id: "files", Icon: IconFolder },
  { id: "social_media", Icon: IconUsers },
] as const

export function KiroshiSidebarSync(): null {
  const { setSidebarConfig } = useAppSidebar()
  const { t } = useKiroshiI18n()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const router = useRouter()

  const isHome = pathname === "/"
  const isSearch = pathname === "/search"
  const isHistory = pathname === "/history"
  const activeCategory = isHistory ? "" : (searchParams.get("category") || "general").toLowerCase()
  const currentQ = searchParams.get("q") || ""
  const currentTime = searchParams.get("time_range") || ""
  const currentLang = searchParams.get("language") || ""
  const currentSafe = searchParams.get("safesearch") || ""

  React.useEffect(() => {
    const config: AppSidebarConfig = [
      {
        section: "",
        dataKey: "search-section",
        items: [
          {
            label: t("searchInput.search"),
            dataKey: "search-web",
            href: "/",
            isActive: isHome,
            icon: <IconSearch className="size-4" aria-hidden="true" />,
          },
          {
            label: t("history.title"),
            dataKey: "search-history",
            href: "/history",
            isActive: isHistory,
            icon: <IconHistory className="size-4" aria-hidden="true" />,
          },
        ],
      },
      {
        section: t("categoryTabs.ariaLabel"),
        dataKey: "categories-section",
        items: CATEGORY_DEFS.map(({ id, Icon }) => {
          const targetHref = (() => {
            if (isSearch && currentQ.trim()) {
              const params = new URLSearchParams()
              params.set("q", currentQ.trim())
              if (id !== "general") params.set("category", id)
              if (currentTime) params.set("time_range", currentTime)
              if (currentLang && currentLang !== "auto") params.set("language", currentLang)
              if (currentSafe && currentSafe !== "0") params.set("safesearch", currentSafe)
              return `/search?${params.toString()}`
            }
            return id === "general" ? "/" : `/?category=${id}`
          })()

          return {
            label: t(`categoryTabs.${id}`),
            dataKey: `cat-${id}`,
            href: targetHref,
            isActive: !isHistory && activeCategory === id,
            icon: <Icon className="size-4" aria-hidden="true" />,
            onClick: (e: React.MouseEvent) => {
              e.preventDefault()
              if (isSearch && currentQ.trim()) {
                router.push(targetHref)
              } else {
                // Stay on `/` and select the category without navigating away
                router.replace(id === "general" ? "/" : `/?category=${id}`, { scroll: false })
              }
            },
          }
        }),
      },
    ]

    setSidebarConfig(config)
  }, [setSidebarConfig, t, isHome, isSearch, isHistory, activeCategory, currentQ, currentTime, currentLang, currentSafe, router])

  return null
}
