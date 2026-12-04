import Link from "next/link"
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconCircleX,
} from "@tabler/icons-react"

import type { CheckStatus, MetaCheck } from "@/lib/metadata"
import { cn } from "@/lib/utils"

// 메타데이터·보안 리포트가 함께 쓰는 소제목과 점검 목록

export function Subheading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-3 font-mono text-xs tracking-wide text-muted-foreground uppercase">
      {children}
    </h3>
  )
}

const STATUS: Record<
  CheckStatus,
  { Icon: typeof IconCircleCheck; className: string; label: string }
> = {
  pass: {
    Icon: IconCircleCheck,
    className: "text-emerald-600 dark:text-emerald-400",
    label: "passed",
  },
  warn: {
    Icon: IconAlertTriangle,
    className: "text-amber-600 dark:text-amber-400",
    label: "warnings",
  },
  fail: { Icon: IconCircleX, className: "text-destructive", label: "failed" },
}

// 실패 → 경고 → 통과 순으로 보여준다
const ORDER: CheckStatus[] = ["fail", "warn", "pass"]

// 통과하지 못한 점검 아래에 붙이는 "고치러 가기" 링크 (점검 id 기준)
export type CheckActions = Partial<
  Record<string, { label: string; href: string }>
>

export function Checks({
  checks,
  actions,
}: {
  checks: MetaCheck[]
  actions?: CheckActions
}) {
  const sorted = [...checks].sort(
    (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status)
  )
  const count = (s: CheckStatus) => checks.filter((c) => c.status === s).length

  return (
    <div>
      <Subheading>
        Checks ·{" "}
        {[...ORDER]
          .reverse()
          .filter((s) => count(s) > 0)
          .map((s) => `${count(s)} ${STATUS[s].label}`)
          .join(" · ")}
      </Subheading>
      <ul className="flex flex-col">
        {sorted.map((c) => {
          const { Icon, className } = STATUS[c.status]
          const action = c.status !== "pass" ? actions?.[c.id] : undefined
          return (
            <li key={c.id} className="flex gap-3 border-b py-2.5 last:border-0">
              <Icon
                aria-label={c.status}
                className={cn("mt-0.5 size-4 shrink-0", className)}
              />
              <div className="min-w-0">
                <p className="text-sm font-medium">{c.label}</p>
                <p className="text-sm break-words text-muted-foreground">
                  {c.detail}
                </p>
                {action && (
                  <Link
                    href={action.href}
                    className="mt-1 inline-block font-mono text-xs tracking-wide uppercase underline-offset-4 hover:underline"
                  >
                    {action.label} →
                  </Link>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
