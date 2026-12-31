"use client"

import * as React from "react"
import { Tooltip, TooltipContent, TooltipTrigger, cn } from "@NamelessLiberty/hephaestus"
import { resolveImageUrl, trackKiroshiClick } from "../client"
import type { SearchResult } from "../types"
import { KiroshiImageLightbox } from "./kiroshi-image-lightbox"

export interface KiroshiImagesGridProps {
  results: SearchResult[]
  query?: string
  imageProxyEnabled?: boolean
  className?: string
}

function useColumnCount(): number {
  const [columns, setColumns] = React.useState(4)

  React.useEffect(() => {
    function calculateColumns() {
      const w = window.innerWidth
      if (w < 640) return 2
      if (w < 768) return 3
      if (w < 1024) return 4
      if (w < 1280) return 5
      if (w < 1536) return 6
      if (w < 1920) return 7
      return 8
    }
    setColumns(calculateColumns())
    const handleResize = () => setColumns(calculateColumns())
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [])

  return columns
}

function parseAspectRatio(resolution?: string | null): number | undefined {
  if (!resolution) return undefined
  const match = resolution.match(/(\d+)\s*[x×]\s*(\d+)/i)
  if (match && match[1] && match[2]) {
    const w = Number.parseInt(match[1], 10)
    const h = Number.parseInt(match[2], 10)
    if (w > 0 && h > 0) return w / h
  }
  return undefined
}

export const KiroshiImagesGrid = React.memo(function KiroshiImagesGrid({
  results,
  query,
  imageProxyEnabled = false,
  className,
}: KiroshiImagesGridProps): React.JSX.Element {
  const [selectedImage, setSelectedImage] = React.useState<SearchResult | null>(null)
  const [lightboxOpen, setLightboxOpen] = React.useState(false)
  const columnCount = useColumnCount()

  const handleOpenLightbox = (item: SearchResult) => {
    trackKiroshiClick({
      url: item.url,
      title: item.title,
      category: "images",
      thumbnail: item.img_src || item.thumbnail || undefined,
      query,
    })
    setSelectedImage(item)
    setLightboxOpen(true)
  }

  const validImages = React.useMemo(() => results.filter((res) => Boolean(res.img_src || res.thumbnail)), [results])

  const columns = React.useMemo(() => {
    const cols: SearchResult[][] = Array.from({ length: columnCount }, () => [])
    validImages.forEach((img, idx) => {
      const targetCol = cols[idx % columnCount]
      if (targetCol) targetCol.push(img)
    })
    return cols
  }, [validImages, columnCount])

  return (
    <>
      <div className={cn("flex w-full items-start gap-3.5", className)}>
        {columns.map((columnImages, colIndex) => (
          <div key={colIndex} className="flex min-w-0 flex-1 flex-col gap-3.5">
            {columnImages.map((res, itemIndex) => {
              const rawImgUrl = res.img_src || res.thumbnail || ""
              const imgUrl = resolveImageUrl(rawImgUrl, imageProxyEnabled)
              const ratio = parseAspectRatio(res.resolution)

              return (
                <Tooltip key={`${res.url}-${itemIndex}`} delayDuration={450}>
                  <TooltipTrigger className="w-full">
                    <button
                      type="button"
                      onClick={() => handleOpenLightbox(res)}
                      aria-label={res.title}
                      className="relative block w-full shrink-0 cursor-pointer overflow-hidden rounded-xl border border-(--border) bg-(--surface) text-start focus-visible:ring-2 focus-visible:ring-(--color-primary-vibrant) focus-visible:outline-none"
                    >
                      <div className="relative w-full overflow-hidden bg-(--accent)/25" style={ratio ? { aspectRatio: String(ratio) } : undefined}>
                        <img
                          src={imgUrl}
                          alt={res.title}
                          className="h-auto w-full object-cover"
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            const wrapper = e.currentTarget.closest('[data-slot="tooltip-trigger"]') as HTMLElement | null
                            if (wrapper) wrapper.style.display = "none"
                          }}
                        />
                      </div>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="max-w-xs truncate">
                    {res.resolution ? `${res.title} · ${res.resolution}` : res.title}
                  </TooltipContent>
                </Tooltip>
              )
            })}
          </div>
        ))}
      </div>

      <KiroshiImageLightbox
        item={selectedImage}
        query={query}
        imageProxyEnabled={imageProxyEnabled}
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
      />
    </>
  )
})
