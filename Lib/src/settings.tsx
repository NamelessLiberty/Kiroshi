"use client"

import * as React from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, IconBell, IconSettings } from "@NamelessLiberty/hephaestus"
import { AppNotificationsSettings, type AppSettingsTab } from "@NamelessLiberty/eleuthia-lib/react"

function KiroshiGeneralSettings() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Kiroshi Settings</CardTitle>
        <CardDescription>Configure preferences for Kiroshi.</CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        No Kiroshi-specific settings configured yet.
      </CardContent>
    </Card>
  )
}

function KiroshiNotificationsSettings() {
  return <AppNotificationsSettings appId="kiroshi" appName="Kiroshi" />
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
