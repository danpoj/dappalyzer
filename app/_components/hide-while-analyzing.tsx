"use client"

import { ViewTransition } from "react"
import { useSearchParams } from "next/navigation"

// ?url= 이 붙어 분석이 시작되면 children(브랜드 배너, 설명)을 숨긴다.
// next/form 제출은 라우터 transition 이라 ViewTransition 의 exit 가 발동한다.
// 나타날 때는 배너 채우기 애니메이션과 겹쳐 어색하므로 opacity 페이드 인을 주지 않는다.
// VT 는 DOM 노드보다 먼저 와야 enter/exit 가 동작하므로 조건부 렌더의 최상단에 둔다
export function HideWhileAnalyzing({
  children,
}: {
  children: React.ReactNode
}) {
  const url = useSearchParams().get("url")
  if (url) return null

  return (
    <ViewTransition exit="fade-out" default="none">
      {children}
    </ViewTransition>
  )
}
