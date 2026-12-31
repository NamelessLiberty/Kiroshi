"use client"

import * as React from "react"
import { IconAdjustments, IconBell, IconSettings } from "@NamelessLiberty/hephaestus"
import { AppNotificationsSettings, type AppSettingsTab } from "@NamelessLiberty/eleuthia-lib/react"
import { appMeta } from "./config"

const LazyGeneral = React.lazy(() => import("./settings-general").then((m) => ({ default: m.KiroshiGeneralSettings })))
const LazyDefaults = React.lazy(() => import("./settings-defaults").then((m) => ({ default: m.KiroshiDefaultsSettings })))
const LazyNotifications = React.lazy(() =>
  Promise.resolve({
    default: () => <AppNotificationsSettings appId={appMeta.id} appName={appMeta.name} />,
  }),
)

export const settingsTabs: AppSettingsTab[] = [
  {
    id: "general",
    label: "General",
    icon: <IconSettings className="size-4" aria-hidden="true" />,
    component: LazyGeneral,
  },
  {
    id: "defaults",
    label: "Search Defaults",
    icon: <IconAdjustments className="size-4" aria-hidden="true" />,
    component: LazyDefaults,
  },
  {
    id: "notifications",
    label: "Notifications",
    icon: <IconBell className="size-4" aria-hidden="true" />,
    component: LazyNotifications,
  },
]

export default settingsTabs
