"use client"

import * as React from "react"
import { SearchBar, type SearchBarParam } from "@NamelessLiberty/hephaestus"
import { fetchSuggestions } from "../client"
import { useKiroshiI18n } from "../i18n"

const SUGGESTION_DEBOUNCE_MS = 300
const MAX_SUGGESTION_CACHE = 80
const clientSuggestionCache = new Map<string, string[]>()

export interface KiroshiSearchInputProps {
  initialValue?: string
  variant?: "hero" | "compact"
  placeholder?: string
  autoFocus?: boolean
  language?: string
  onSubmit: (query: string) => void
  className?: string
}

export const KiroshiSearchInput = React.memo(function KiroshiSearchInput({
  initialValue = "",
  variant = "compact",
  placeholder,
  autoFocus = false,
  language,
  onSubmit,
  className,
}: KiroshiSearchInputProps): React.JSX.Element {
  const { t } = useKiroshiI18n()
  const [value, setValue] = React.useState(initialValue)
  const [suggestions, setSuggestions] = React.useState<string[]>([])
  const hasTypedRef = React.useRef(false)
  const lastRequestIdRef = React.useRef(0)
  const debounceTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastFetchedKeyRef = React.useRef<string>("")

  const cancelPending = React.useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
    lastRequestIdRef.current += 1
  }, [])

  React.useEffect(() => {
    return () => cancelPending()
  }, [cancelPending])

  React.useEffect(() => {
    setValue(initialValue)
    hasTypedRef.current = false
    lastFetchedKeyRef.current = ""
    cancelPending()
    setSuggestions([])
  }, [initialValue, cancelPending])

  const params = React.useMemo<SearchBarParam[]>(
    () => [
      { key: "site", label: "site", description: t("advancedSearch.site"), placeholder: "github.com" },
      { key: "filetype", label: "filetype", description: t("advancedSearch.filetype"), placeholder: "pdf" },
      { key: "intitle", label: "intitle", description: t("advancedSearch.intitle"), placeholder: "guide" },
      { key: "inurl", label: "inurl", description: t("advancedSearch.inurl"), placeholder: "docs" },
      { key: "after", label: "after", description: t("filterToolbar.dateFrom"), placeholder: "YYYY-MM-DD", inputType: "date" },
      { key: "before", label: "before", description: t("filterToolbar.dateTo"), placeholder: "YYYY-MM-DD", inputType: "date" },
    ],
    [t],
  )

  const handleTextChange = React.useCallback(
    (freeText: string) => {
      hasTypedRef.current = true
      cancelPending()

      const trimmed = freeText.trim()
      if (trimmed.length < 2) {
        lastFetchedKeyRef.current = ""
        setSuggestions([])
        return
      }

      const key = `${(language ?? "auto").toLowerCase()}:${trimmed.toLowerCase()}`
      if (key === lastFetchedKeyRef.current) return

      const cached = clientSuggestionCache.get(key)
      if (cached) {
        lastFetchedKeyRef.current = key
        setSuggestions(cached)
        return
      }

      const requestId = lastRequestIdRef.current
      debounceTimerRef.current = setTimeout(async () => {
        debounceTimerRef.current = null
        if (requestId !== lastRequestIdRef.current) return
        try {
          const list = await fetchSuggestions(trimmed, language)
          if (requestId !== lastRequestIdRef.current) return
          const sliced = list.slice(0, 8)
          if (clientSuggestionCache.size >= MAX_SUGGESTION_CACHE) {
            const oldest = clientSuggestionCache.keys().next().value
            if (oldest) clientSuggestionCache.delete(oldest)
          }
          clientSuggestionCache.set(key, sliced)
          lastFetchedKeyRef.current = key
          setSuggestions(sliced)
        } catch {
          if (requestId === lastRequestIdRef.current) setSuggestions([])
        }
      }, SUGGESTION_DEBOUNCE_MS)
    },
    [language, cancelPending],
  )

  const handleSubmit = React.useCallback(
    (nextQuery: string) => {
      hasTypedRef.current = false
      cancelPending()
      setSuggestions([])
      setValue(nextQuery)
      onSubmit(nextQuery)
    },
    [onSubmit, cancelPending],
  )

  const isHero = variant === "hero"

  return (
    <SearchBar
      value={value}
      onChange={(next) => setValue(next)}
      onTextChange={handleTextChange}
      onSubmit={handleSubmit}
      params={params}
      suggestions={hasTypedRef.current ? suggestions : []}
      placeholder={placeholder ?? t("searchInput.placeholder")}
      ariaLabel={t("searchInput.search")}
      clearLabel={t("searchInput.clearInput")}
      submitLabel={t("searchInput.search")}
      autoFocus={autoFocus}
      size={isHero ? "l" : "m"}
      showLeadingIcon={!isHero}
      showSubmitButton={isHero}
      className={className}
    />
  )
})
