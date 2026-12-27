"use client"

import * as React from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, IconBell, IconSettings } from "@NamelessLiberty/hephaestus"
import { AppNotificationsSettings, type AppSettingsTab } from "@NamelessLiberty/eleuthia-lib/react"
import { appMeta } from "./config"
import { useKiroshiI18n } from "./i18n"

function KiroshiGeneralSettings() {
  const { t } = useKiroshiI18n()
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("settings.title")}</CardTitle>
        <CardDescription>{t("settings.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground">{t("settings.empty")}</p>
      </CardContent>
    </Card>
  )
}

function KiroshiNotificationsSettings() {
  return <AppNotificationsSettings appId={appMeta.id} appName={appMeta.name} />
}

export const settingsTabs: AppSettingsTab[] = [
  {
    id: "general",
    label: "General",
    icon: <IconSettings className="size-4" />,
    component: KiroshiGeneralSettings,
  },
  {
    id: "notifications",
    label: "Notifications",
    icon: <IconBell className="size-4" />,
    component: KiroshiNotificationsSettings,
  },
]

export default settingsTabs
