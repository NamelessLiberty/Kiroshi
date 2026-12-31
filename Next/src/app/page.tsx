import { Suspense } from "react"
import { Spinner } from "@NamelessLiberty/hephaestus"
import { KiroshiAuthGate, KiroshiHome } from "@NamelessLiberty/kiroshi-lib"

export default function HomePage() {
  return (
    <KiroshiAuthGate>
      <Suspense
        fallback={
          <div className="flex min-h-[60vh] w-full items-center justify-center">
            <Spinner size="l" />
          </div>
        }
      >
        <KiroshiHome />
      </Suspense>
    </KiroshiAuthGate>
  )
}
