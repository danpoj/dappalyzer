import { IconLock, IconLockOpen } from "@tabler/icons-react"

import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { Grade, Security } from "@/lib/security"
import { cn } from "@/lib/utils"

import { Checks, Subheading } from "./check-list"
import { SectionLabel } from "./section-label"

// 서버 컴포넌트: lib/security.ts 의 점검 결과를 등급, 점검 목록, 헤더 원문, 쿠키 표로 보여준다
export function SecurityReport({ security: s }: { security: Security }) {
  return (
    <section className="flex flex-col gap-10">
      <div>
        <SectionLabel>Security headers</SectionLabel>
        <div className="grid items-start gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-10">
            <GradeCard security={s} />
            <RawHeaders headers={s.headers} />
          </div>
          <Checks checks={s.checks} />
        </div>
      </div>
      {s.cookies.length > 0 && <Cookies cookies={s.cookies} />}
    </section>
  )
}

const GRADE_COLOR: Record<Grade, string> = {
  "A+": "text-emerald-600 dark:text-emerald-400",
  A: "text-emerald-600 dark:text-emerald-400",
  B: "text-amber-600 dark:text-amber-400",
  C: "text-amber-600 dark:text-amber-400",
  D: "text-destructive",
  F: "text-destructive",
}

function GradeCard({ security: s }: { security: Security }) {
  let host = s.url
  try {
    host = new URL(s.url).host
  } catch {}
  const Lock = s.https ? IconLock : IconLockOpen

  return (
    <div>
      <Subheading>Grade</Subheading>
      <div className="flex items-center gap-6 rounded-lg border p-5">
        <span
          className={cn(
            "font-mono text-6xl leading-none font-semibold tracking-tight",
            GRADE_COLOR[s.grade]
          )}
        >
          {s.grade}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-2xl font-semibold">
            {s.score}
            <span className="text-base text-muted-foreground"> / 100</span>
          </span>
          <span className="flex min-w-0 items-center gap-1.5 font-mono text-xs text-muted-foreground uppercase">
            <Lock className="size-3.5 shrink-0" />
            <span className="truncate">
              {s.https ? "HTTPS" : "HTTP"} · {host}
            </span>
          </span>
        </div>
      </div>
    </div>
  )
}

function RawHeaders({ headers }: { headers: Security["headers"] }) {
  return (
    <div>
      <Subheading>Response headers</Subheading>
      {headers.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No security-related headers were sent.
        </p>
      ) : (
        <dl className="flex flex-col">
          {headers.map(({ name, value }, i) => (
            <div
              key={`${name}-${i}`}
              className="flex flex-col gap-1 border-b py-2 last:border-0"
            >
              <dt className="font-mono text-xs text-muted-foreground">
                {name}
              </dt>
              <dd className="font-mono text-xs leading-5 break-all">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

function Flag({ on }: { on: boolean }) {
  return (
    <span className={on ? "text-foreground" : "text-muted-foreground"}>
      {on ? "Yes" : "No"}
    </span>
  )
}

function Cookies({ cookies }: { cookies: Security["cookies"] }) {
  return (
    <div>
      <Subheading>Cookies ({cookies.length})</Subheading>
      <Table>
        <TableHeader>
          <TableRow className="font-mono uppercase hover:bg-transparent">
            <TableHead className="text-muted-foreground">Name</TableHead>
            <TableHead className="text-muted-foreground">Secure</TableHead>
            <TableHead className="text-muted-foreground">HttpOnly</TableHead>
            <TableHead className="text-muted-foreground">SameSite</TableHead>
            <TableHead className="hidden text-muted-foreground md:table-cell">
              Issues
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {cookies.map((c, i) => (
            <TableRow key={`${c.name}-${i}`}>
              <TableCell className="font-mono text-xs break-all whitespace-normal">
                {c.name}
                {/* 좁은 화면에서는 문제를 이름 아래에 보여준다 */}
                <div className="mt-1 flex flex-wrap gap-1 md:hidden">
                  <Issues issues={c.issues} />
                </div>
              </TableCell>
              <TableCell>
                <Flag on={c.secure} />
              </TableCell>
              <TableCell>
                <Flag on={c.httpOnly} />
              </TableCell>
              <TableCell>
                {c.sameSite ?? <span className="text-muted-foreground">—</span>}
              </TableCell>
              <TableCell className="hidden whitespace-normal md:table-cell">
                <div className="flex flex-wrap gap-1">
                  <Issues issues={c.issues} />
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function Issues({ issues }: { issues: string[] }) {
  return issues.map((issue) => (
    <Badge key={issue} variant="outline">
      {issue}
    </Badge>
  ))
}
