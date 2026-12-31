import { createElement } from "react"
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
} from "@NamelessLiberty/hephaestus"
import type { AppSidebarConfig } from "@NamelessLiberty/hephaestus"

export const sidebarConfig: AppSidebarConfig = [
  {
    section: "",
    dataKey: "search-section",
    items: [
      {
        label: "Search",
        dataKey: "search-web",
        href: "/",
        icon: createElement(IconSearch, { className: "size-4" }),
      },
      {
        label: "History",
        dataKey: "search-history",
        href: "/history",
        icon: createElement(IconHistory, { className: "size-4" }),
      },
    ],
  },
  {
    section: "Categories",
    dataKey: "categories-section",
    items: [
      { label: "General", dataKey: "cat-general", href: "/search?category=general", icon: createElement(IconWorld, { className: "size-4" }) },
      { label: "Images", dataKey: "cat-images", href: "/search?category=images", icon: createElement(IconPhoto, { className: "size-4" }) },
      { label: "Videos", dataKey: "cat-videos", href: "/search?category=videos", icon: createElement(IconPlayerPlay, { className: "size-4" }) },
      { label: "News", dataKey: "cat-news", href: "/search?category=news", icon: createElement(IconNews, { className: "size-4" }) },
      { label: "Map", dataKey: "cat-map", href: "/search?category=map", icon: createElement(IconMap, { className: "size-4" }) },
      { label: "Music", dataKey: "cat-music", href: "/search?category=music", icon: createElement(IconMusic, { className: "size-4" }) },
      { label: "IT", dataKey: "cat-it", href: "/search?category=it", icon: createElement(IconCode, { className: "size-4" }) },
      { label: "Science", dataKey: "cat-science", href: "/search?category=science", icon: createElement(IconAtom, { className: "size-4" }) },
      { label: "Files", dataKey: "cat-files", href: "/search?category=files", icon: createElement(IconFolder, { className: "size-4" }) },
      { label: "Social", dataKey: "cat-social", href: "/search?category=social_media", icon: createElement(IconUsers, { className: "size-4" }) },
    ],
  },
]
