"use client"

import { useEffect, useState } from "react"

const MESSAGES = [
  "Knocking on the door...",
  "Reading the HTML line by line...",
  "Peeking at response headers...",
  "Sniffing the cookies...",
  "Digging through DNS records...",
  "Matching against thousands of fingerprints...",
  "Almost caught the culprits...",
  "This site is shyer than expected...",
  "Hang in there, almost done...",
]

const INTERVAL_MS = 2000

// 분석이 진행되는 동안 2초마다 다음 문구로 넘어간다. 마지막 문구에 도달하면 거기서 멈춘다
export function AnalyzingStatus() {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const id = setInterval(
      () => setIndex((i) => Math.min(i + 1, MESSAGES.length - 1)),
      INTERVAL_MS
    )
    return () => clearInterval(id)
  }, [])

  return (
    <div role="status" aria-live="polite" className="mt-3">
      {/* key 로 문구가 바뀔 때마다 새로 마운트해 살짝 페이드인 시킨다 */}
      <div key={index} className="animate-in duration-300 fade-in">
        <p className="shimmer font-mono text-sm text-muted-foreground">
          {MESSAGES[index]}
        </p>
      </div>
    </div>
  )
}
