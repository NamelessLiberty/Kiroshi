"use client"

import * as React from "react"
import { Button, IconCheck, IconCopy, IconSparkles, Tooltip, TooltipContent, TooltipTrigger, cn, toast } from "@NamelessLiberty/hephaestus"
import { trackKiroshiClick } from "../client"
import { useKiroshiI18n } from "../i18n"

export interface KiroshiAnswersCardProps {
  answers: string[]
  query?: string
  className?: string
}

function renderAnswerWithLinks(answer: string, query?: string) {
  const urlRegex = /(https?:\/\/[^\s]+)/g
  const parts = answer.split(urlRegex)
  return parts.map((part, i) => {
    if (part.startsWith("http://") || part.startsWith("https://")) {
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackKiroshiClick({ url: part, title: part, category: "general", query })}
          className="font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
        >
          {part}
        </a>
      )
    }
    return part
  })
}

export const KiroshiAnswersCard = React.memo(function KiroshiAnswersCard({
  answers,
  query,
  className,
}: KiroshiAnswersCardProps): React.JSX.Element | null {
  const { t } = useKiroshiI18n()
  const [copiedIndex, setCopiedIndex] = React.useState<number | null>(null)

  if (!answers || answers.length === 0) return null

  const handleCopy = (ans: string, index: number) => {
    void navigator.clipboard.writeText(ans)
    setCopiedIndex(index)
    toast.success(t("answersCard.copiedToast"))
    setTimeout(() => setCopiedIndex(null), 2000)
  }

  return (
    <div className={cn("min-w-0 w-full space-y-3", className)}>
      {answers.map((ans, idx) => (
        <div
          key={idx}
          className="flex w-full min-w-0 flex-col gap-3 rounded-2xl border border-(--border) bg-(--surface)/80 p-5 text-start"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-container px-2.5 py-1 text-[11px] font-semibold text-primary">
              <IconSparkles className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{t("answersCard.quickAnswer")}</span>
            </span>
            <Tooltip delayDuration={200}>
              <TooltipTrigger>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  iconOnly
                  onClick={() => handleCopy(ans, idx)}
                  aria-label={t("answersCard.copyAnswer")}
                  className="rounded-lg text-(--color-grey-vibrant) hover:bg-(--surface-well-hover) hover:text-(--foreground)"
                >
                  {copiedIndex === idx ? (
                    <IconCheck className="size-3.5 text-(--color-positive-vibrant)" aria-hidden="true" />
                  ) : (
                    <IconCopy className="size-3.5" aria-hidden="true" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="left">{t("answersCard.copyAnswer")}</TooltipContent>
            </Tooltip>
          </div>
          <p className="max-w-[90ch] break-words text-[15px] leading-7 font-normal text-(--foreground)/95">
            {renderAnswerWithLinks(ans, query)}
          </p>
        </div>
      ))}
    </div>
  )
})
