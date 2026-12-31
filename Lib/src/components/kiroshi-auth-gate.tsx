"use client"

import * as React from "react"
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, IconLock, Spinner } from "@NamelessLiberty/hephaestus"
import { resolveBrowserUrl, useApps, useEleuthia } from "@NamelessLiberty/eleuthia-lib/react"
import { useKiroshiI18n } from "../i18n"

export function KiroshiAuthGate({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { t } = useKiroshiI18n()
  const { isAuthenticated, isLoading } = useEleuthia()
  const { apps } = useApps()

  const eleuthiaApp = React.useMemo(() => apps.find((a) => a.id === "eleuthia"), [apps])
  const loginHref = React.useMemo(() => {
    const base = resolveBrowserUrl(eleuthiaApp?.url) ?? "http://localhost:10000"
    const clean = base.replace(/\/$/, "")
    if (typeof window === "undefined") return `${clean}/login`
    return `${clean}/login?redirect=${encodeURIComponent(window.location.href)}`
  }, [eleuthiaApp?.url])

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] w-full flex-col items-center justify-center gap-3 p-6">
        <Spinner size="l" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-[70vh] w-full items-center justify-center p-6">
        <Card className="w-full max-w-md text-center">
          <CardHeader className="items-center space-y-2">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-(--accent) text-(--color-primary-vibrant)">
              <IconLock className="size-6" aria-hidden="true" />
            </div>
            <CardTitle>{t("auth.title")}</CardTitle>
            <CardDescription>{t("auth.description")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button href={loginHref} variant="primary" className="w-full">
              {t("auth.signIn")}
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return <>{children}</>
}
