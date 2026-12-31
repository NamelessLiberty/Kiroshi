import { KiroshiAuthGate, KiroshiHistoryView } from "@NamelessLiberty/kiroshi-lib"

export default function HistoryRoutePage() {
  return (
    <KiroshiAuthGate>
      <KiroshiHistoryView />
    </KiroshiAuthGate>
  )
}
