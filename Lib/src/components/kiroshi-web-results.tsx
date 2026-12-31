"use client"

import * as React from "react"
import { IconExternalLink, IconWorld, Tooltip, TooltipContent, TooltipTrigger } from "@NamelessLiberty/hephaestus"
import { resolveImageUrl, trackKiroshiClick } from "../client"
import { useKiroshiI18n } from "../i18n"
import type { SearchResult } from "../types"

export interface KiroshiWebResultsProps {
  results: SearchResult[]
  query: string
  category?: string
  imageProxyEnabled?: boolean
  layout?: "feed" | "grid"
  className?: string
}

const STOP_WORDS = new Set([
  "the", "and", "for", "are", "but", "not", "you", "all", "can", "her", "was", "one", "our", "out",
  "day", "get", "has", "him", "his", "how", "man", "new", "now", "old", "see", "two", "way", "who",
  "did", "its", "let", "put", "say", "she", "too", "use", "with", "from", "this", "that", "into",
  "over", "such", "when", "what", "will", "your", "have", "been", "more", "some", "them", "than",
])

function highlightSnippet(snippet: string, searchQuery: string) {
  if (!snippet || !searchQuery) return snippet
  // Strip search operators like site:..., after:..., before:..., filetype:..., intitle:..., inurl:..., -exclude
  const cleaned = searchQuery
    .replace(/\b(?:site|filetype|intitle|inurl|after|before):[^\s]+/gi, " ")
    .replace(/(^|\s)-[^\s]+/g, " ")
    .replace(/"/g, " ")
  const words = Array.from(
    new Set(
      cleaned
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 3 && !STOP_WORDS.has(w.toLowerCase()))
        .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    ),
  )
  if (words.length === 0) return snippet
  const regex = new RegExp(`\\b(${words.join("|")})\\b`, "gi")
  const matchCheck = new RegExp(`^(?:${words.join("|")})$`, "i")
  const parts = snippet.split(regex)
  return parts.map((part, i) =>
    matchCheck.test(part) ? (
      <strong key={i} className="font-semibold text-(--foreground)">
        {part}
      </strong>
    ) : (
      part
    ),
  )
}

function getDomain(urlStr: string) {
  try {
    return new URL(urlStr).hostname.replace(/^www\./, "")
  } catch {
    return ""
  }
}

function getPathBreadcrumb(urlStr: string) {
  try {
    const parsed = new URL(urlStr)
    const segs = parsed.pathname.replace(/^\/+/, "").split("/").filter(Boolean).slice(0, 3)
    return segs
      .map((s) => {
        try {
          return decodeURIComponent(s)
        } catch {
          return s
        }
      })
      .join(" / ")
  } catch {
    return ""
  }
}

function formatDate(val?: string | null) {
  if (!val) return null
  const d = new Date(val)
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString()
}

function ResultPreviewImage({
  primaryUrl,
  fallbackUrl,
  alt,
  imageProxyEnabled,
  className,
}: {
  primaryUrl?: string | null
  fallbackUrl?: string | null
  alt: string
  imageProxyEnabled: boolean
  className: string
}) {
  const [src, setSrc] = React.useState(() => resolveImageUrl(primaryUrl || fallbackUrl, imageProxyEnabled))
  const [hidden, setHidden] = React.useState(false)
  const triedFallbackRef = React.useRef(false)

  React.useEffect(() => {
    setSrc(resolveImageUrl(primaryUrl || fallbackUrl, imageProxyEnabled))
    setHidden(false)
    triedFallbackRef.current = false
  }, [primaryUrl, fallbackUrl, imageProxyEnabled])

  if (!src || hidden) return null

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      onError={() => {
        if (!triedFallbackRef.current && fallbackUrl && fallbackUrl !== primaryUrl) {
          triedFallbackRef.current = true
          setSrc(resolveImageUrl(fallbackUrl, imageProxyEnabled))
        } else {
          setHidden(true)
        }
      }}
    />
  )
}

export const KiroshiWebResults = React.memo(function KiroshiWebResults({
  results,
  query,
  category = "general",
  imageProxyEnabled = false,
  layout = "feed",
  className,
}: KiroshiWebResultsProps): React.JSX.Element {
  const { t } = useKiroshiI18n()

  const handleTrackClick = (url: string, title: string, thumbUrl?: string | null) => {
    trackKiroshiClick({ url, title, category, thumbnail: thumbUrl || undefined, query })
  }

  if (layout === "grid") {
    return (
      <div className={className ?? "grid w-full grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3"}>
        {results.map((res, i) => {
          // Prefer high-resolution img_src first, fallback to thumbnail on error
          const primaryImg = res.img_src || res.thumbnail
          const fallbackImg = res.thumbnail && res.thumbnail !== res.img_src ? res.thumbnail : null
          const domain = getDomain(res.url)
          const dateLabel = formatDate(res.publishedDate)
          const archiveUrl = `https://web.archive.org/web/${res.url}`

          return (
            <article
              key={`${res.url}-${i}`}
              className="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border border-(--border) bg-(--surface)/70 p-4 text-start transition-colors hover:bg-(--surface)"
            >
              <div className="flex min-w-0 flex-col gap-2.5">
                {primaryImg && (
                  <a
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleTrackClick(res.url, res.title, primaryImg)}
                    className="block aspect-[16/9] w-full overflow-hidden rounded-xl bg-(--accent)/25"
                  >
                    <ResultPreviewImage
                      primaryUrl={primaryImg}
                      fallbackUrl={fallbackImg}
                      alt={res.title}
                      imageProxyEnabled={imageProxyEnabled}
                      className="size-full object-cover"
                    />
                  </a>
                )}

                <div className="flex items-center gap-2 text-[11px] text-(--color-grey-vibrant)">
                  {domain ? (
                    <img
                      src={resolveImageUrl(`https://www.google.com/s2/favicons?domain=${domain}&sz=32`, imageProxyEnabled)}
                      alt=""
                      className="size-4 shrink-0 rounded-xs"
                      onError={(e) => {
                        e.currentTarget.style.display = "none"
                      }}
                    />
                  ) : (
                    <IconWorld className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
                  )}
                  <span className="truncate font-medium text-(--foreground)/80">{domain}</span>
                  {dateLabel && <span className="ms-auto shrink-0 font-mono text-[10px] opacity-75">{dateLabel}</span>}
                </div>

                <h2 className="line-clamp-2 break-words text-base leading-snug font-semibold">
                  <a
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleTrackClick(res.url, res.title, primaryImg)}
                    className="text-(--foreground) transition-colors hover:text-(--color-primary-vibrant) hover:underline"
                  >
                    {res.title}
                  </a>
                </h2>

                {res.content && <p className="line-clamp-3 break-words text-xs leading-relaxed text-(--color-grey-vibrant)">{highlightSnippet(res.content, query)}</p>}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-(--border) pt-2.5 text-[10px] text-(--color-grey-vibrant)">
                <div className="flex flex-wrap items-center gap-1">
                  {(res.engines?.length ? res.engines : res.engine ? [res.engine] : []).map((eng) => (
                    <span key={eng} className="rounded-md bg-(--surface-well) px-1.5 py-0.5 font-mono">
                      {eng}
                    </span>
                  ))}
                </div>
                <Tooltip delayDuration={300}>
                  <TooltipTrigger>
                    <a
                      href={archiveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleTrackClick(archiveUrl, `${res.title} (${t("webResults.cached")})`, primaryImg)}
                      className="hover:text-(--foreground) hover:underline"
                    >
                      {t("webResults.cached")}
                    </a>
                  </TooltipTrigger>
                  <TooltipContent side="top">web.archive.org</TooltipContent>
                </Tooltip>
              </div>
            </article>
          )
        })}
      </div>
    )
  }

  // Feed mode: each result inside its own clean card across full width
  return (
    <div className={className ?? "min-w-0 w-full space-y-3"}>
      {results.map((res, i) => {
        const primaryImg = res.img_src || res.thumbnail
        const fallbackImg = res.thumbnail && res.thumbnail !== res.img_src ? res.thumbnail : null
        const domain = getDomain(res.url)
        const pathTail = getPathBreadcrumb(res.url)
        const dateLabel = formatDate(res.publishedDate)
        const archiveUrl = `https://web.archive.org/web/${res.url}`

        return (
          <article
            key={`${res.url}-${i}`}
            className="flex min-w-0 items-start justify-between gap-5 rounded-2xl border border-(--border) bg-(--surface)/70 p-4 text-start transition-colors hover:bg-(--surface) sm:gap-6 sm:p-5"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-(--color-grey-vibrant)">
                {domain ? (
                  <img
                    src={resolveImageUrl(`https://www.google.com/s2/favicons?domain=${domain}&sz=32`, imageProxyEnabled)}
                    alt=""
                    className="size-4 shrink-0 rounded-xs"
                    onError={(e) => {
                      e.currentTarget.style.display = "none"
                    }}
                  />
                ) : (
                  <IconWorld className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
                )}
                <span className="font-semibold text-(--foreground)/90">{domain || res.url}</span>
                {pathTail && <span className="truncate font-mono text-[11px] opacity-65">/ {pathTail}</span>}
                {dateLabel && (
                  <>
                    <span className="opacity-40">·</span>
                    <span className="font-mono text-[11px] opacity-75">{dateLabel}</span>
                  </>
                )}
              </div>

              <h2 className="break-words text-lg leading-snug font-semibold tracking-tight sm:text-xl">
                <a
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleTrackClick(res.url, res.title, primaryImg)}
                  className="inline-flex items-center gap-2 text-(--color-primary-vibrant) transition-colors hover:underline"
                >
                  <span>{res.title}</span>
                  <IconExternalLink className="size-3.5 shrink-0 opacity-50" aria-hidden="true" />
                </a>
              </h2>

              {res.content && <p className="max-w-5xl break-words text-sm leading-relaxed text-(--foreground)/75">{highlightSnippet(res.content, query)}</p>}

              <div className="flex flex-wrap items-center gap-2 pt-1.5 text-[11px] text-(--color-grey-vibrant)">
                {(res.engines?.length ? res.engines : res.engine ? [res.engine] : []).map((eng) => (
                  <span key={eng} className="rounded-md bg-(--surface-well) px-1.5 py-0.5 font-mono text-[10px]">
                    {eng}
                  </span>
                ))}
                <Tooltip delayDuration={300}>
                  <TooltipTrigger>
                    <a
                      href={archiveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleTrackClick(archiveUrl, `${res.title} (${t("webResults.cached")})`, primaryImg)}
                      className="text-[11px] opacity-75 transition-opacity hover:text-(--foreground) hover:underline hover:opacity-100"
                    >
                      {t("webResults.cached")}
                    </a>
                  </TooltipTrigger>
                  <TooltipContent side="top">web.archive.org</TooltipContent>
                </Tooltip>
              </div>
            </div>

            {primaryImg && (
              <a
                href={res.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleTrackClick(res.url, res.title, primaryImg)}
                className="hidden shrink-0 overflow-hidden rounded-xl bg-(--accent)/25 sm:block"
              >
                <ResultPreviewImage
                  primaryUrl={primaryImg}
                  fallbackUrl={fallbackImg}
                  alt={res.title}
                  imageProxyEnabled={imageProxyEnabled}
                  className="h-24 w-36 object-cover md:h-28 md:w-44"
                />
              </a>
            )}
          </article>
        )
      })}
    </div>
  )
})
