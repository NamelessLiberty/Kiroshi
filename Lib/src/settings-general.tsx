"use client"

import * as React from "react"
import { Button, IconBrowser, IconCheck, IconCopy, IconHistory, IconInfoCircle, IconTrash, Switch, Tooltip, TooltipContent, TooltipTrigger, toast } from "@NamelessLiberty/hephaestus"
import { clearKiroshiHistory, fetchKiroshiSettings, patchKiroshiSettings } from "./client"
import { useKiroshiI18n } from "./i18n"

export function KiroshiGeneralSettings(): React.JSX.Element {
  const { t } = useKiroshiI18n()
  const [historyEnabled, setHistoryEnabled] = React.useState(true)
  const [isLoading, setIsLoading] = React.useState(true)
  const [isUpdating, setIsUpdating] = React.useState(false)
  const [isClearing, setIsClearing] = React.useState(false)
  const [confirmClear, setConfirmClear] = React.useState(false)
  const [copiedUrl, setCopiedUrl] = React.useState(false)

  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:10006"
  const searchEngineUrl = `${origin}/search?q=%s`

  React.useEffect(() => {
    let active = true
    void fetchKiroshiSettings()
      .then((s) => {
        if (active) setHistoryEnabled(s.historyEnabled)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleToggleHistory = async (checked: boolean) => {
    setIsUpdating(true)
    setHistoryEnabled(checked)
    try {
      await patchKiroshiSettings({ historyEnabled: checked })
      toast.success(checked ? t("settings.historyEnabledToast") : t("settings.historyPausedToast"))
    } catch {
      setHistoryEnabled(!checked)
      toast.error(t("settings.historyUpdateErrorToast"))
    } finally {
      setIsUpdating(false)
    }
  }

  const handleClearHistory = async () => {
    if (!confirmClear) {
      setConfirmClear(true)
      return
    }
    setIsClearing(true)
    try {
      await clearKiroshiHistory()
      toast.success(t("settings.historyClearedToast"))
      setConfirmClear(false)
    } catch {
      toast.error(t("settings.historyClearErrorToast"))
    } finally {
      setIsClearing(false)
    }
  }

  const handleCopy = () => {
    void navigator.clipboard.writeText(searchEngineUrl)
    setCopiedUrl(true)
    toast.success(t("settings.copiedToast"))
    setTimeout(() => setCopiedUrl(false), 2000)
  }

  return (
    <div className="space-y-6 text-(--foreground)">
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-base font-semibold">
          <IconHistory className="size-5 text-(--color-primary-vibrant)" aria-hidden="true" />
          <span>{t("settings.searchHistory")}</span>
        </div>

        <div className="space-y-4 rounded-xl border border-(--border)/50 bg-(--surface) p-4">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium">{t("settings.recordHistory")}</span>
            <Switch checked={historyEnabled} disabled={isLoading || isUpdating} onCheckedChange={(c) => void handleToggleHistory(c)} />
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-(--border)/40 pt-3">
            <span className="text-sm font-medium text-destructive">{t("settings.clearHistory")}</span>
            <div className="flex items-center gap-2">
              {confirmClear && (
                <Button size="s" variant="ghost" onClick={() => setConfirmClear(false)} disabled={isClearing}>
                  {t("settings.cancel")}
                </Button>
              )}
              <Button size="s" variant={confirmClear ? "destructive" : "outline"} disabled={isClearing} onClick={() => void handleClearHistory()} className="gap-1.5">
                <IconTrash className="size-4" aria-hidden="true" />
                {confirmClear ? t("settings.confirmClear") : t("settings.clearAllHistory")}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4 border-t border-(--border)/50 pt-4">
        <div className="flex items-center gap-2 text-base font-semibold">
          <IconBrowser className="size-5 text-(--color-primary-vibrant)" aria-hidden="true" />
          <span>{t("settings.browserSearchEngine")}</span>
        </div>

        <div className="space-y-3 rounded-xl border border-(--border)/50 bg-(--surface) p-4">
          <div className="space-y-1.5">
            <span className="text-xs font-medium tracking-wider text-(--color-grey-vibrant) uppercase">{t("settings.searchUrlTemplate")}</span>
            <div className="flex items-center gap-2">
              <div className="flex-1 truncate rounded-lg border border-(--border)/30 bg-(--accent)/60 p-2.5 font-mono text-xs select-all">{searchEngineUrl}</div>
              <Tooltip delayDuration={200}>
                <TooltipTrigger>
                  <Button size="s" variant="outline" onClick={handleCopy} className="shrink-0 gap-1.5">
                    {copiedUrl ? <IconCheck className="size-4 text-emerald-500" aria-hidden="true" /> : <IconCopy className="size-4" aria-hidden="true" />}
                    {copiedUrl ? t("settings.copied") : t("settings.copy")}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">{t("settings.searchUrlTemplate")}</TooltipContent>
              </Tooltip>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg bg-(--accent)/40 p-3 text-xs text-(--color-grey-vibrant)">
            <IconInfoCircle className="mt-0.5 size-4 shrink-0 text-(--color-primary-vibrant)" aria-hidden="true" />
            <span>
              <strong>{t("settings.authNoteLabel")}</strong> {t("settings.authNoteBefore")}
              <code className="rounded bg-(--accent) px-1 py-0.5 text-(--foreground)">x-api-key</code>
              {t("settings.authNoteOr")}
              <code className="rounded bg-(--accent) px-1 py-0.5 text-(--foreground)">Authorization: Bearer &lt;key&gt;</code>
              {t("settings.authNoteAfter")}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
