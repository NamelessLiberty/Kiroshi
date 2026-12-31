"use client"

import * as React from "react"
import { IconExternalLink, IconInfoCircle, Separator, cn } from "@NamelessLiberty/hephaestus"
import { resolveImageUrl, trackKiroshiClick } from "../client"
import { useKiroshiI18n } from "../i18n"
import type { InfoboxItem } from "../types"

export interface KiroshiInfoboxProps {
  infoboxes: InfoboxItem[]
  query?: string
  imageProxyEnabled?: boolean
  className?: string
}

export const KiroshiInfobox = React.memo(function KiroshiInfobox({
  infoboxes,
  query,
  imageProxyEnabled = false,
  className,
}: KiroshiInfoboxProps): React.JSX.Element | null {
  const { t } = useKiroshiI18n()

  if (!infoboxes || infoboxes.length === 0) return null

  return (
    <aside className={cn("w-full shrink-0 space-y-4 lg:sticky lg:top-20 lg:w-80 xl:w-96", className)} aria-label={t("infobox.knowledgePanel")}>
      {infoboxes.map((ib, idx) => {
        const imgUrl = resolveImageUrl(ib.img_src, imageProxyEnabled)
        return (
          <div key={`${ib.infobox}-${idx}`} className="flex flex-col gap-3.5 rounded-2xl bg-(--surface)/70 p-4 text-start sm:p-5">
            {imgUrl && (
              <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-(--accent)/30">
                <img
                  src={imgUrl}
                  alt={ib.infobox}
                  className="size-full object-cover"
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.parentElement?.classList.add("hidden")
                  }}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-(--color-grey-vibrant) uppercase">
                <IconInfoCircle className="size-3.5 shrink-0 text-(--color-primary-vibrant)" aria-hidden="true" />
                <span>{t("infobox.knowledgePanel")}</span>
              </div>
              <h3 className="text-lg leading-snug font-bold text-(--foreground)">{ib.infobox}</h3>
              {ib.content && <p className="line-clamp-8 text-xs leading-relaxed text-(--color-grey-vibrant) sm:text-sm">{ib.content}</p>}
            </div>

            {ib.attributes && ib.attributes.length > 0 && (
              <>
                <Separator />
                <dl className="divide-y divide-(--border) text-xs">
                  {ib.attributes.slice(0, 8).map((attr, aIdx) => {
                    if (!attr) return null
                    const label = attr.label || ""
                    const value = attr.value || ""
                    if (!label && !value) return null
                    return (
                      <div key={aIdx} className="flex justify-between gap-3 py-1.5">
                        <dt className="shrink-0 text-(--color-grey-vibrant)">{label}</dt>
                        <dd className="break-words text-end font-medium text-(--foreground)">
                          {typeof value === "string" ? value : JSON.stringify(value)}
                        </dd>
                      </div>
                    )
                  })}
                </dl>
              </>
            )}

            {ib.urls && ib.urls.length > 0 && (
              <>
                <Separator />
                <div className="flex flex-wrap gap-1.5">
                  {ib.urls.map((u, uIdx) => {
                    if (!u || !u.url) return null
                    return (
                      <a
                        key={uIdx}
                        href={u.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackKiroshiClick({
                            url: u.url,
                            title: u.title || ib.infobox,
                            category: "general",
                            thumbnail: ib.img_src || undefined,
                            query,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-(--surface-well) px-2.5 py-1 text-xs font-medium text-(--color-primary-vibrant) transition-colors hover:bg-(--surface-well-hover)"
                      >
                        <span>{u.title || t("infobox.reference")}</span>
                        <IconExternalLink className="size-3" aria-hidden="true" />
                      </a>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        )
      })}
    </aside>
  )
})
