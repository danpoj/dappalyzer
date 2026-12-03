"use client"

import { useSyncExternalStore } from "react"
import { IconLayoutGrid, IconList } from "@tabler/icons-react"

import { cn } from "@/lib/utils"

type View = "table" | "grid"

const STORAGE_KEY = "dappalyzer:results-view"

const OPTIONS = [
  { value: "table", label: "Table view", Icon: IconList },
  { value: "grid", label: "Grid view", Icon: IconLayoutGrid },
] as const

// 선택한 보기 방식을 localStorage 에 저장하고, 같은 페이지의 모든 토글/결과 섹션이 함께 바뀌도록 구독자에게 알린다
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  // 다른 탭에서 바꾼 값도 따라간다
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener()
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

function getSnapshot(): View {
  try {
    return localStorage.getItem(STORAGE_KEY) === "grid" ? "grid" : "table"
  } catch {
    return "table"
  }
}

// 서버에서는 저장된 값을 알 수 없으므로 기본값인 테이블로 그린다
const getServerSnapshot = (): View => "table"

function setView(view: View) {
  try {
    localStorage.setItem(STORAGE_KEY, view)
  } catch {
    // 저장이 막힌 환경(시크릿 모드 등)에서는 무시한다
  }
  listeners.forEach((l) => l())
}

const useView = () =>
  useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

export function ViewToggle() {
  const view = useView()

  return (
    <div
      role="radiogroup"
      aria-label="Results layout"
      className="inline-flex items-center gap-0.5 rounded-full border p-0.5"
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const active = view === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => setView(value)}
            className={cn(
              "inline-flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50",
              active && "bg-muted text-foreground"
            )}
          >
            <Icon className="size-4" />
          </button>
        )
      })}
    </div>
  )
}

// 테이블과 그리드는 서버 컴포넌트로 미리 그려 받고, 여기서는 어느 쪽을 보여줄지만 고른다
export function ResultsView({
  table,
  grid,
}: {
  table: React.ReactNode
  grid: React.ReactNode
}) {
  return useView() === "grid" ? grid : table
}
