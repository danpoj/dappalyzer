import {
  IconAlertTriangle,
  IconCircleCheck,
  IconCircleX,
  IconPhotoOff,
} from "@tabler/icons-react"

import { Badge } from "@/components/ui/badge"
import type { CheckStatus, Metadata } from "@/lib/metadata"
import { cn } from "@/lib/utils"

import { ImageLink } from "./image-link"
import { SectionLabel } from "./section-label"

// 서버 컴포넌트: lib/metadata.ts 가 뽑은 메타데이터를 미리보기 카드, 점검 목록, 태그 표로 보여준다
export function MetadataReport({ metadata: m }: { metadata: Metadata }) {
  return (
    <section className="flex flex-col gap-10">
      <div>
        <SectionLabel>Metadata</SectionLabel>
        <div className="grid items-start gap-6 md:grid-cols-2">
          <SocialPreview metadata={m} />
          <Checks checks={m.checks} />
        </div>
      </div>

      <div className="grid gap-10 md:grid-cols-2">
        <TagList
          title="General"
          rows={[
            ["title", m.title],
            ["description", m.description],
            ["canonical", m.canonical],
            ["lang", m.lang],
            ["charset", m.charset],
            ["viewport", m.viewport],
            ["robots", m.robots],
            ["theme-color", m.themeColor],
            ["manifest", m.manifest],
            ...m.icons.map(
              (i) =>
                [i.sizes ? `${i.rel} ${i.sizes}` : i.rel, i.href] as [
                  string,
                  string,
                ]
            ),
          ]}
        />
        <div className="flex flex-col gap-10">
          <TagList title="Open Graph" rows={Object.entries(m.openGraph)} />
          <TagList title="X / Twitter" rows={Object.entries(m.twitter)} />
        </div>
        <Headings headings={m.headings} />
        <div className="flex flex-col gap-10">
          <StructuredData types={m.structuredData.types} />
          {m.alternates.length > 0 && (
            <TagList
              title={`Alternate languages (${m.alternates.length})`}
              rows={m.alternates.map((a) => [a.hreflang, a.href])}
            />
          )}
        </div>
      </div>
    </section>
  )
}

function Subheading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-3 font-mono text-xs tracking-wide text-muted-foreground uppercase">
      {children}
    </h3>
  )
}

// 공유했을 때 보이는 링크 카드 (Open Graph → X/Twitter → 일반 태그 순으로 대체)
function SocialPreview({ metadata: m }: { metadata: Metadata }) {
  const image = m.openGraph["og:image"] ?? m.twitter["twitter:image"]
  const title = m.openGraph["og:title"] ?? m.twitter["twitter:title"] ?? m.title
  const description =
    m.openGraph["og:description"] ??
    m.twitter["twitter:description"] ??
    m.description
  let host = m.url
  try {
    host = new URL(m.openGraph["og:url"] ?? m.url).hostname
  } catch {}

  return (
    <div>
      <Subheading>Share preview</Subheading>
      <div className="overflow-hidden rounded-lg border">
        {image ? (
          // 외부 사이트 이미지라 next/image 최적화 대상이 아니다
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={absolute(image, m.url)}
            alt={m.openGraph["og:image:alt"] ?? ""}
            referrerPolicy="no-referrer"
            loading="lazy"
            className="aspect-[1.91/1] w-full bg-muted object-cover"
          />
        ) : (
          <div className="flex aspect-[1.91/1] w-full flex-col items-center justify-center gap-2 bg-muted/50 text-muted-foreground">
            <IconPhotoOff className="size-6" />
            <span className="font-mono text-xs uppercase">No og:image</span>
          </div>
        )}
        <div className="flex flex-col gap-1 border-t p-4">
          <span className="font-mono text-xs text-muted-foreground uppercase">
            {host}
          </span>
          <p className="line-clamp-2 font-semibold">
            {title ?? <span className="text-muted-foreground">No title</span>}
          </p>
          {description && (
            <p className="line-clamp-2 text-sm text-muted-foreground">
              {description}
            </p>
          )}
        </div>
      </div>
    </div>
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

function Checks({ checks }: { checks: Metadata["checks"] }) {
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
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function TagList({
  title,
  rows,
}: {
  title: string
  rows: [string, string | undefined][]
}) {
  const present = rows.filter((r): r is [string, string] => !!r[1])
  return (
    <div>
      <Subheading>{title}</Subheading>
      {present.length === 0 ? (
        <p className="text-sm text-muted-foreground">None found.</p>
      ) : (
        <dl className="flex flex-col">
          {present.map(([key, value], i) => (
            <div
              key={`${key}-${i}`}
              className="grid grid-cols-[minmax(0,9rem)_1fr] gap-4 border-b py-2 text-sm last:border-0"
            >
              <dt className="min-w-0 wrap-break-word font-mono text-xs leading-5 text-muted-foreground">
                {key}
              </dt>
              <dd className="min-w-0 break-words">
                <Value tag={key} value={value} />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

// 아이콘 링크(rel 에 icon 이 들어간 행)와 공유 이미지 태그는 이미지로 보여준다
const ICON_TAG = /(^|\s)(icon|apple-touch-icon(-precomposed)?|mask-icon)(\s|$)/
const COVER_TAG = /^(og:image(:url|:secure_url)?|twitter:image(:src)?)$/

function Value({ tag, value }: { tag: string; value: string }) {
  const isUrl = /^https?:\/\//i.test(value)
  if (isUrl && ICON_TAG.test(tag))
    return <ImageLink href={value} variant="icon" />
  if (isUrl && COVER_TAG.test(tag))
    return <ImageLink href={value} variant="cover" />
  if (isUrl)
    return (
      <a
        href={value}
        target="_blank"
        rel="noreferrer"
        className="break-all underline-offset-4 hover:underline"
      >
        {value}
      </a>
    )
  return value
}

function Headings({ headings }: { headings: Metadata["headings"] }) {
  return (
    <div>
      <Subheading>Headings</Subheading>
      <div className="mb-4 grid grid-cols-6 overflow-hidden rounded-lg border text-center">
        {headings.counts.map((n, i) => (
          <div key={i} className="border-r py-2 last:border-0">
            <div className="font-mono text-xs text-muted-foreground">
              h{i + 1}
            </div>
            <div
              className={cn(
                "text-lg font-semibold",
                n === 0 && "text-muted-foreground"
              )}
            >
              {n}
            </div>
          </div>
        ))}
      </div>
      {headings.h1.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm">
          {headings.h1.map((text, i) => (
            <li key={i} className="flex gap-2">
              <span className="font-mono text-xs leading-5 text-muted-foreground">
                h1
              </span>
              <span className="min-w-0 break-words">
                {text || <span className="text-muted-foreground">(empty)</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function StructuredData({ types }: { types: string[] }) {
  return (
    <div>
      <Subheading>Structured data (JSON-LD)</Subheading>
      {types.length === 0 ? (
        <p className="text-sm text-muted-foreground">None found.</p>
      ) : (
        <div className="flex flex-wrap gap-1">
          {types.map((t) => (
            <Badge key={t} variant="secondary">
              {t}
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

function absolute(href: string, base: string) {
  try {
    return new URL(href, base).href
  } catch {
    return href
  }
}
