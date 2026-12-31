"use client"

import * as React from "react"
import { IconPlayerPlay, IconWorld, Tooltip, TooltipContent, TooltipTrigger } from "@NamelessLiberty/hephaestus"
import { resolveImageUrl, trackKiroshiClick } from "../client"
import type { SearchResult } from "../types"

export interface KiroshiVideosListProps {
  results: SearchResult[]
  query: string
  imageProxyEnabled?: boolean
  className?: string
}

function VideoThumb({
  primaryUrl,
  fallbackUrl,
  alt,
  imageProxyEnabled,
}: {
  primaryUrl?: string | null
  fallbackUrl?: string | null
  alt: string
  imageProxyEnabled: boolean
}) {
  const [src, setSrc] = React.useState(() => resolveImageUrl(primaryUrl || fallbackUrl, imageProxyEnabled))
  const [failed, setFailed] = React.useState(false)
  const triedFallbackRef = React.useRef(false)

  React.useEffect(() => {
    setSrc(resolveImageUrl(primaryUrl || fallbackUrl, imageProxyEnabled))
    setFailed(false)
    triedFallbackRef.current = false
  }, [primaryUrl, fallbackUrl, imageProxyEnabled])

  if (!src || failed) {
    return (
      <div className="flex size-full items-center justify-center text-(--color-grey-vibrant)">
        <IconPlayerPlay className="size-8 opacity-40" aria-hidden="true" />
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      className="size-full object-cover"
      loading="lazy"
      decoding="async"
      onError={() => {
        if (!triedFallbackRef.current && fallbackUrl && fallbackUrl !== primaryUrl) {
          triedFallbackRef.current = true
          setSrc(resolveImageUrl(fallbackUrl, imageProxyEnabled))
        } else {
          setFailed(true)
        }
      }}
    />
  )
}

export const KiroshiVideosList = React.memo(function KiroshiVideosList({
  results,
  query,
  imageProxyEnabled = false,
  className,
}: KiroshiVideosListProps): React.JSX.Element {
  const getDomain = (urlStr: string) => {
    try {
      return new URL(urlStr).hostname.replace(/^www\./, "")
    } catch {
      return urlStr
    }
  }

  const formatPublishedDate = (dateVal: unknown): string | null => {
    if (!dateVal) return null
    if (dateVal instanceof Date) return dateVal.toLocaleDateString()
    if (typeof dateVal === "string") {
      const parsed = new Date(dateVal)
      return Number.isNaN(parsed.getTime()) ? dateVal : parsed.toLocaleDateString()
    }
    if (typeof dateVal === "number") return new Date(dateVal).toLocaleDateString()
    return null
  }

  return (
    <div className={className ?? "grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"}>
      {results.map((res, i) => {
        const primaryThumb = res.img_src || res.thumbnail
        const fallbackThumb = res.thumbnail && res.thumbnail !== res.img_src ? res.thumbnail : null
        const domain = getDomain(res.url)
        const dateStr = formatPublishedDate(res.publishedDate)

        return (
          <article
            key={`${res.url}-${i}`}
            className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-(--border) bg-(--surface)/70 text-start transition-colors hover:bg-(--surface)"
          >
            <Tooltip delayDuration={350}>
              <TooltipTrigger className="block w-full">
                <a
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackKiroshiClick({
                      url: res.url,
                      title: res.title,
                      category: "videos",
                      query,
                      thumbnail: primaryThumb || undefined,
                    })
                  }
                  className="relative block aspect-video w-full overflow-hidden bg-(--accent)/30"
                >
                  <VideoThumb
                    primaryUrl={primaryThumb}
                    fallbackUrl={fallbackThumb}
                    alt={res.title}
                    imageProxyEnabled={imageProxyEnabled}
                  />
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20">
                    <div className="flex size-11 items-center justify-center rounded-xl bg-black/65 text-white backdrop-blur-md">
                      <IconPlayerPlay className="ms-0.5 size-5" aria-hidden="true" />
                    </div>
                  </div>
                  {res.engine && (
                    <span className="absolute bottom-2 end-2 rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-[10px] text-white backdrop-blur-sm">
                      {res.engine}
                    </span>
                  )}
                </a>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-xs truncate">{res.title}</TooltipContent>
            </Tooltip>

            <div className="flex flex-1 flex-col gap-1.5 p-3.5">
              <h3 className="line-clamp-2 text-sm leading-snug font-semibold">
                <a
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackKiroshiClick({
                      url: res.url,
                      title: res.title,
                      category: "videos",
                      query,
                      thumbnail: primaryThumb || undefined,
                    })
                  }
                  className="text-(--foreground) transition-colors hover:text-(--color-primary-vibrant) hover:underline"
                >
                  {res.title}
                </a>
              </h3>

              <div className="mt-auto flex items-center justify-between gap-2 pt-1 text-[11px] text-(--color-grey-vibrant)">
                <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                  <IconWorld className="size-3 shrink-0 opacity-60" aria-hidden="true" />
                  <span className="truncate">{domain}</span>
                </span>
                {dateStr && <span className="shrink-0 font-mono text-[10px] opacity-75">{dateStr}</span>}
              </div>
            </div>
          </article>
        )
      })}
    </div>
  )
})
