"use client"

import * as React from "react"
import { Badge, Button, IconAdjustments, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Spinner, Switch, Tooltip, TooltipContent, TooltipTrigger, toast } from "@NamelessLiberty/hephaestus"
import { fetchKiroshiConfig, fetchKiroshiSettings, patchKiroshiSettings } from "./client"
import { useKiroshiI18n } from "./i18n"
import type { KiroshiSettings, SearxConfig } from "./types"

const DEFAULT_CATEGORIES = ["general", "images", "videos", "news", "map", "music", "it", "science", "files", "social_media"]

export function KiroshiDefaultsSettings(): React.JSX.Element {
  const { t } = useKiroshiI18n()
  const [settings, setSettings] = React.useState<KiroshiSettings | null>(null)
  const [config, setConfig] = React.useState<SearxConfig | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSaving, setIsSaving] = React.useState(false)

  React.useEffect(() => {
    let active = true
    void Promise.all([
      fetchKiroshiSettings(),
      fetchKiroshiConfig().catch(() => null),
    ])
      .then(([s, cfg]) => {
        if (!active) return
        setSettings(s)
        setConfig(cfg)
      })
      .catch(() => {
        if (active) toast.error(t("defaults.loadErrorToast"))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [t])

  const update = async (patch: Partial<KiroshiSettings>) => {
    if (!settings) return
    const prev = settings
    setSettings({ ...settings, ...patch })
    setIsSaving(true)
    try {
      const saved = await patchKiroshiSettings(patch)
      setSettings(saved)
      toast.success(t("defaults.savedToast"))
    } catch {
      setSettings(prev)
      toast.error(t("defaults.saveErrorToast"))
    } finally {
      setIsSaving(false)
    }
  }

  const toggleEngine = (engineName: string, currentlyEnabled: boolean) => {
    if (!settings) return
    const enabled = new Set(settings.enabledEngines)
    const disabled = new Set(settings.disabledEngines)
    if (currentlyEnabled) {
      enabled.delete(engineName)
      disabled.add(engineName)
    } else {
      disabled.delete(engineName)
      enabled.add(engineName)
    }
    void update({ enabledEngines: Array.from(enabled), disabledEngines: Array.from(disabled) })
  }

  const togglePlugin = (pluginName: string, currentlyEnabled: boolean) => {
    if (!settings) return
    const enabled = new Set(settings.enabledPlugins)
    const disabled = new Set(settings.disabledPlugins)
    if (currentlyEnabled) {
      enabled.delete(pluginName)
      disabled.add(pluginName)
    } else {
      disabled.delete(pluginName)
      enabled.add(pluginName)
    }
    void update({ enabledPlugins: Array.from(enabled), disabledPlugins: Array.from(disabled) })
  }

  if (isLoading || !settings) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner className="size-6 text-(--color-primary-vibrant)" />
      </div>
    )
  }

  const locales = Object.entries(config?.locales ?? {})

  return (
    <div className="space-y-6 text-(--foreground)">
      <div className="flex items-center gap-2 text-base font-semibold">
        <IconAdjustments className="size-5 text-(--color-primary-vibrant)" aria-hidden="true" />
        <span>{t("defaults.title")}</span>
      </div>

      <div className="grid gap-4 rounded-xl border border-(--border)/50 bg-(--surface) p-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>{t("defaults.defaultCategory")}</Label>
          <Select value={settings.defaultCategory} disabled={isSaving} onValueChange={(v) => void update({ defaultCategory: v })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DEFAULT_CATEGORIES.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {t(`categoryTabs.${cat}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>{t("defaults.defaultLanguage")}</Label>
          <Select value={settings.defaultLanguage} disabled={isSaving} onValueChange={(v) => void update({ defaultLanguage: v })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">{t("filterToolbar.languages.auto")}</SelectItem>
              <SelectItem value="all">{t("filterToolbar.languages.all")}</SelectItem>
              {locales.map(([code, name]) => (
                <SelectItem key={code} value={code}>
                  {name} ({code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>{t("defaults.safeSearch")}</Label>
          <Select value={String(settings.defaultSafeSearch)} disabled={isSaving} onValueChange={(v) => void update({ defaultSafeSearch: v as "0" | "1" | "2" })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">{t("filterToolbar.safeSearch.off")}</SelectItem>
              <SelectItem value="1">{t("filterToolbar.safeSearch.moderate")}</SelectItem>
              <SelectItem value="2">{t("filterToolbar.safeSearch.strict")}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>{t("defaults.defaultTimeRange")}</Label>
          <Select value={settings.defaultTimeRange || "anytime"} disabled={isSaving} onValueChange={(v) => void update({ defaultTimeRange: v === "anytime" ? "" : v })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="anytime">{t("filterToolbar.timeRanges.anytime")}</SelectItem>
              <SelectItem value="day">{t("filterToolbar.timeRanges.day")}</SelectItem>
              <SelectItem value="week">{t("filterToolbar.timeRanges.week")}</SelectItem>
              <SelectItem value="month">{t("filterToolbar.timeRanges.month")}</SelectItem>
              <SelectItem value="year">{t("filterToolbar.timeRanges.year")}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-(--border)/40 pt-3 sm:col-span-2">
          <div>
            <div className="text-sm font-medium">{t("defaults.imageProxy")}</div>
            <div className="text-xs text-(--color-grey-vibrant)">{t("defaults.imageProxyDescription")}</div>
          </div>
          <Switch checked={settings.imageProxyEnabled} disabled={isSaving} onCheckedChange={(checked) => void update({ imageProxyEnabled: checked })} />
        </div>
      </div>

      {config?.engines && config.engines.length > 0 && (
        <div className="space-y-3 rounded-xl border border-(--border)/50 bg-(--surface) p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">{t("defaults.engines")}</h3>
            <Tooltip delayDuration={200}>
              <TooltipTrigger>
                <Button size="s" variant="ghost" disabled={isSaving} onClick={() => void update({ enabledEngines: [], disabledEngines: [] })} className="text-xs">
                  {t("defaults.reset")}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">{t("defaults.reset")}</TooltipContent>
            </Tooltip>
          </div>
          <div className="flex flex-wrap gap-2">
            {config.engines.map((eng) => {
              const isEnabled = settings.enabledEngines.includes(eng.name)
                ? true
                : settings.disabledEngines.includes(eng.name)
                  ? false
                  : Boolean(eng.enabled)
              return (
                <button
                  key={eng.name}
                  type="button"
                  disabled={isSaving}
                  onClick={() => toggleEngine(eng.name, isEnabled)}
                  className="cursor-pointer disabled:opacity-50"
                >
                  <Badge variant={isEnabled ? "primary" : "outline"} className="font-mono text-xs">
                    {eng.name}
                  </Badge>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {config?.plugins && config.plugins.length > 0 && (
        <div className="space-y-3 rounded-xl border border-(--border)/50 bg-(--surface) p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">{t("defaults.plugins")}</h3>
            <Tooltip delayDuration={200}>
              <TooltipTrigger>
                <Button size="s" variant="ghost" disabled={isSaving} onClick={() => void update({ enabledPlugins: [], disabledPlugins: [] })} className="text-xs">
                  {t("defaults.reset")}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">{t("defaults.reset")}</TooltipContent>
            </Tooltip>
          </div>
          <div className="flex flex-wrap gap-2">
            {config.plugins.map((pl) => {
              const isEnabled = settings.enabledPlugins.includes(pl.name)
                ? true
                : settings.disabledPlugins.includes(pl.name)
                  ? false
                  : Boolean(pl.enabled)
              return (
                <button
                  key={pl.name}
                  type="button"
                  disabled={isSaving}
                  onClick={() => togglePlugin(pl.name, isEnabled)}
                  className="cursor-pointer disabled:opacity-50"
                >
                  <Badge variant={isEnabled ? "primary" : "outline"} className="text-xs">
                    {pl.name}
                  </Badge>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
