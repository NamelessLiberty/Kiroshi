"use client"

import * as React from "react"
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  IconCheck,
  IconCopy,
  IconExternalLink,
  IconPhoto,
  IconWorld,
  IconX,
  Separator,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  toast,
  useHephaestusI18n,
} from "@NamelessLiberty/hephaestus"
import { resolveImageUrl, trackKiroshiClick } from "../client"
import { useKiroshiI18n } from "../i18n"
import type { SearchResult } from "../types"

export interface KiroshiImageLightboxProps {
  item: SearchResult | null
  query?: string
  imageProxyEnabled?: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
}

export const KiroshiImageLightbox = React.memo(function KiroshiImageLightbox({
  item,
  query,
  imageProxyEnabled = false,
  open,
  onOpenChange,
}: KiroshiImageLightboxProps): React.JSX.Element | null {
  const { t } = useKiroshiI18n()
  const { t: ht } = useHephaestusI18n()
  const [copied, setCopied] = React.useState(false)
  const [imgStage, setImgStage] = React.useState<"full" | "thumb" | "error">("full")

  React.useEffect(() => {
    setImgStage("full")
    setCopied(false)
  }, [item?.url, item?.img_src, item?.thumbnail])

  if (!item) return null

  const fullRaw = item.img_src || item.thumbnail || ""
  const thumbRaw = item.thumbnail || ""
  const activeRaw = imgStage === "full" ? fullRaw : imgStage === "thumb" ? thumbRaw : ""
  const displayImageUrl = activeRaw ? resolveImageUrl(activeRaw, imageProxyEnabled) : ""

  let domain = ""
  try {
    domain = new URL(item.url).hostname.replace(/^www\./, "")
  } catch {
    domain = item.url
  }

  const handleImageError = () => {
    if (imgStage === "full" && thumbRaw && thumbRaw !== fullRaw) {
      setImgStage("thumb")
    } else {
      setImgStage("error")
    }
  }

  const handleCopyLink = () => {
    if (!fullRaw) return
    void navigator.clipboard.writeText(fullRaw)
    setCopied(true)
    toast.success(t("imageLightbox.copiedToast"))
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="relative flex max-h-[92dvh] w-[96vw] max-w-5xl flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl lg:flex-row">
        {/* Always-visible frosted close button */}
        <div className="absolute end-3 top-3 z-20">
          <Tooltip delayDuration={150}>
            <TooltipTrigger>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label={ht("common.close")}
                className="frost-heavy flex size-9 cursor-pointer items-center justify-center rounded-xl text-foreground transition-colors hover:bg-(--surface-highest) focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                <IconX className="size-4" aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="left">{ht("common.close")}</TooltipContent>
          </Tooltip>
        </div>

        {/* Image stage — adapts to both small icons and tall portrait covers across viewports */}
        <div className="relative flex min-h-40 flex-1 items-center justify-center bg-black/55 p-3 sm:p-5 lg:min-h-72 lg:p-6">
          {displayImageUrl && imgStage !== "error" ? (
            <img
              src={displayImageUrl}
              alt={item.title}
              onError={handleImageError}
              className="max-h-[48dvh] w-auto max-w-full rounded-lg object-contain sm:max-h-[56dvh] lg:max-h-[82dvh]"
            />
          ) : (
            <div className="flex h-48 w-full flex-col items-center justify-center gap-2 text-(--color-grey-vibrant)">
              <IconPhoto className="size-10 opacity-40" aria-hidden="true" />
              <span className="text-xs">{t("imageLightbox.imageUnavailable")}</span>
            </div>
          )}
        </div>

        {/* Info & action rail: bottom scrollable sheet on mobile, right side rail on desktop */}
        <div className="flex shrink-0 flex-col justify-between gap-4 overflow-y-auto border-t border-(--border) bg-(--surface)/60 p-4 sm:p-5 lg:w-80 lg:border-s lg:border-t-0">
          <DialogHeader className="space-y-2 pe-10 text-start lg:pe-8">
            <div className="flex flex-wrap items-center gap-2 text-xs text-(--color-grey-vibrant)">
              <IconWorld className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="max-w-44 truncate font-mono">{domain}</span>
              {item.resolution && (
                <Badge variant="outline" size="xs" className="font-mono">
                  {item.resolution}
                </Badge>
              )}
            </div>
            <DialogTitle className="break-words text-sm leading-snug font-semibold sm:text-base">{item.title}</DialogTitle>
            {item.content && (
              <DialogDescription className="line-clamp-4 text-xs leading-relaxed text-(--color-grey-vibrant)">
                {item.content}
              </DialogDescription>
            )}
          </DialogHeader>

          <div className="space-y-3">
            <Separator />

            <div className="flex flex-col gap-2">
              <Button
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                variant="primary"
                size="s"
                className="w-full justify-center"
                endIcon={<IconExternalLink className="size-3.5" aria-hidden="true" />}
                onClick={() =>
                  trackKiroshiClick({
                    url: item.url,
                    title: item.title,
                    category: "images",
                    thumbnail: fullRaw,
                    query,
                  })
                }
              >
                {t("imageLightbox.visitWebsite")}
              </Button>

              <div className="grid grid-cols-2 gap-2">
                <Tooltip delayDuration={200}>
                  <TooltipTrigger className="w-full">
                    <Button
                      type="button"
                      variant="outline"
                      size="s"
                      className="w-full justify-center"
                      onClick={handleCopyLink}
                      startIcon={
                        copied ? (
                          <IconCheck className="size-3.5 text-(--color-positive-vibrant)" aria-hidden="true" />
                        ) : (
                          <IconCopy className="size-3.5" aria-hidden="true" />
                        )
                      }
                    >
                      <span className="truncate">{t("imageLightbox.copyImageLink")}</span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top">{t("imageLightbox.copyImageLink")}</TooltipContent>
                </Tooltip>

                {fullRaw && (
                  <Tooltip delayDuration={200}>
                    <TooltipTrigger className="w-full">
                      <Button
                        href={fullRaw}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="ghost"
                        size="s"
                        className="w-full justify-center bg-(--surface-well) hover:bg-(--surface-well-hover)"
                        endIcon={<IconExternalLink className="size-3 shrink-0" aria-hidden="true" />}
                        onClick={() =>
                          trackKiroshiClick({
                            url: fullRaw,
                            title: item.title,
                            category: "images",
                            thumbnail: fullRaw,
                            query,
                          })
                        }
                      >
                        <span className="truncate">{t("imageLightbox.directImage")}</span>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top">{t("imageLightbox.directImage")}</TooltipContent>
                  </Tooltip>
                )}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
})
