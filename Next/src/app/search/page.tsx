import { Suspense } from "react"
import { Spinner } from "@NamelessLiberty/hephaestus"
import { KiroshiAuthGate, KiroshiSearchPage } from "@NamelessLiberty/kiroshi-lib"

export default function SearchRoutePage() {
  return (
    <KiroshiAuthGate>
      <Suspense
        fallback={
          <div className="flex min-h-[50vh] w-full items-center justify-center">
            <Spinner size="l" />
          </div>
        }
      >
        <KiroshiSearchPage />
      </Suspense>
    </KiroshiAuthGate>
  )
}
