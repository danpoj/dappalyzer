import { useEffect, useState } from "react"
import { browser } from "wxt/browser"

import {
  analyzeTab,
  iconUrl,
  reportUrl,
  UnsupportedPageError,
  type Technology,
} from "@/lib/analyze"
import { readCache, writeCache } from "@/lib/cache"

type State =
  | { status: "loading"; step: "reading" | "matching" }
  | { status: "unsupported" }
  | { status: "error"; message: string }
  | {
      status: "done"
      url: string
      technologies: Technology[]
      analyzedAt: number
    }

const STEP_LABEL = {
  reading: "Reading page…",
  matching: "Matching fingerprints…",
}

export function App() {
  const [state, setState] = useState<State>({
    status: "loading",
    step: "reading",
  })
  const [tab, setTab] = useState<{ id: number; url: string }>()
  const [run, setRun] = useState(0)

  useEffect(() => {
    let cancelled = false
    const set = (s: State) => !cancelled && setState(s)
    set({ status: "loading", step: "reading" })

    void (async () => {
      const [active] = await browser.tabs.query({
        active: true,
        currentWindow: true,
      })
      // chrome://, 웹 스토어 같은 페이지에는 스크립트를 넣을 수 없다
      if (!active?.id || !active.url || !/^https?:/.test(active.url))
        return set({ status: "unsupported" })
      if (!cancelled) setTab({ id: active.id, url: active.url })

      // 팝업을 다시 열었을 때는 저장해 둔 결과를 그대로 쓴다. 새로고침 버튼(run > 0)을 누르면 다시 분석한다
      if (run === 0) {
        const cached = await readCache(active.id, active.url).catch(
          () => undefined
        )
        if (cached) return set({ status: "done", ...cached })
      }

      try {
        const result = await analyzeTab(active.id, (step) =>
          set({ status: "loading", step })
        )
        const done = {
          url: result.url,
          technologies: result.technologies,
          analyzedAt: Date.now(),
        }
        set({ status: "done", ...done })
        // 팝업이 닫히면 이 코드도 멈추므로, 분석이 끝나기 전에 닫으면 다음에 열 때 다시 분석한다
        await writeCache(active.id, { ...done, url: active.url }).catch(
          () => {}
        )
      } catch (e) {
        set(
          e instanceof UnsupportedPageError
            ? { status: "unsupported" }
            : { status: "error", message: String((e as Error).message ?? e) }
        )
      }
    })()

    return () => {
      cancelled = true
    }
  }, [run])

  return (
    <div className="flex max-h-[600px] flex-col">
      <Header
        host={tab ? new URL(tab.url).hostname : undefined}
        loading={state.status === "loading"}
        onRefresh={() => setRun((n) => n + 1)}
      />
      <main className="min-h-0 flex-1 overflow-y-auto">
        {state.status === "loading" && <Loading step={state.step} />}
        {state.status === "unsupported" && (
          <Message title="Can't analyze this page">
            Open a regular website (http or https) and click the Dappalyzer icon
            again. Browser pages and the Chrome Web Store are off limits to
            extensions.
          </Message>
        )}
        {state.status === "error" && (
          <Message title="Analysis failed" destructive>
            <span className="font-mono text-xs break-all">{state.message}</span>
          </Message>
        )}
        {state.status === "done" && (
          <Results technologies={state.technologies} />
        )}
      </main>
      {state.status === "done" && (
        <footer className="flex items-center justify-between gap-3 border-t px-4 py-2.5">
          <a
            href={reportUrl(state.url)}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-xs tracking-wide text-muted-foreground uppercase underline-offset-4 hover:text-foreground hover:underline"
          >
            Metadata &amp; security report →
          </a>
          <time
            dateTime={new Date(state.analyzedAt).toISOString()}
            title="Click the refresh button to analyze again"
            className="shrink-0 font-mono text-xs text-muted-foreground"
          >
            {new Date(state.analyzedAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </time>
        </footer>
      )}
    </div>
  )
}

function Header({
  host,
  loading,
  onRefresh,
}: {
  host?: string
  loading: boolean
  onRefresh: () => void
}) {
  return (
    <header className="flex items-center gap-2.5 border-b px-4 py-3">
      <BrandMark className="size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-mono text-xs tracking-wide uppercase">Dappalyzer</p>
        <p className="truncate text-xs text-muted-foreground">{host ?? " "}</p>
      </div>
      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        title="Analyze again"
        aria-label="Analyze again"
        className="inline-flex size-7 items-center justify-center text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-foreground/30 disabled:opacity-40"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`size-4 ${loading ? "animate-spin" : ""}`}
          aria-hidden
        >
          <path d="M20 11A8.1 8.1 0 0 0 4.5 9M4 5v4h4" />
          <path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4" />
        </svg>
      </button>
    </header>
  )
}

// 웹사이트(app/_components/brand-mark.tsx)와 같은 D 마크
function BrandMark(props: React.ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden {...props}>
      <path
        fillRule="evenodd"
        d="M7 6H19L26 13V19L19 26H7ZM11 10V22H17.5L22 17.5V14.5L17.5 10Z"
      />
    </svg>
  )
}

function Loading({ step }: { step: keyof typeof STEP_LABEL }) {
  return (
    <div aria-busy className="flex flex-col gap-4 px-4 py-4">
      <p className="font-mono text-xs tracking-wide text-muted-foreground uppercase">
        {STEP_LABEL[step]}
      </p>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className="size-6 shrink-0 animate-pulse bg-muted" />
          <div
            className="h-3.5 animate-pulse bg-muted"
            style={{ width: `${40 + ((i * 23) % 40)}%` }}
          />
        </div>
      ))}
    </div>
  )
}

function Message({
  title,
  destructive,
  children,
}: {
  title: string
  destructive?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5 px-4 py-6">
      <p className={`font-semibold ${destructive ? "text-destructive" : ""}`}>
        {title}
      </p>
      <p className="text-muted-foreground">{children}</p>
    </div>
  )
}

// Wappalyzer 처럼 카테고리별로 묶는다. 여러 카테고리에 속한 기술은 각각에 나온다.
// 서버가 카테고리 우선순위 순으로 정렬해 주므로 처음 나온 순서를 그대로 쓴다
function groupByCategory(techs: Technology[]) {
  const groups = new Map<string, Technology[]>()
  for (const t of techs)
    for (const c of t.categories.length ? t.categories : ["Other"]) {
      const list = groups.get(c)
      if (list) list.push(t)
      else groups.set(c, [t])
    }
  return [...groups]
}

function Results({ technologies }: { technologies: Technology[] }) {
  const site = technologies.filter((t) => !t.dnsOnly)
  const dns = technologies.filter((t) => t.dnsOnly)

  if (technologies.length === 0)
    return (
      <Message title="No technologies detected">
        Nothing on this page matched a known fingerprint.
      </Message>
    )

  return (
    <div className="flex flex-col gap-5 px-4 py-4">
      {groupByCategory(site).map(([category, techs]) => (
        <Group key={category} label={category} techs={techs} />
      ))}
      {dns.length > 0 && (
        <Group
          label="From DNS records"
          hint="Services the organization uses, found in MX and TXT records"
          techs={dns}
        />
      )}
    </div>
  )
}

function Group({
  label,
  hint,
  techs,
}: {
  label: string
  hint?: string
  techs: Technology[]
}) {
  return (
    <section>
      <h2 className="mb-2 font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
        {label}
      </h2>
      {hint && (
        <p className="-mt-1 mb-2 text-xs text-muted-foreground">{hint}</p>
      )}
      <ul className="flex flex-col gap-2">
        {techs.map((t) => (
          <li key={t.name}>
            <TechRow tech={t} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function TechRow({ tech: t }: { tech: Technology }) {
  const content = (
    <>
      <img
        src={iconUrl(t.icon)}
        alt=""
        width={24}
        height={24}
        loading="lazy"
        className="size-6 shrink-0 object-contain"
      />
      <span className="min-w-0 flex-1 truncate font-medium">{t.name}</span>
      {t.version && (
        <span className="shrink-0 font-mono text-xs text-muted-foreground">
          {t.version}
        </span>
      )}
      {t.confidence < 100 && (
        <span className="shrink-0 border px-1 font-mono text-[10px] text-muted-foreground">
          {t.confidence}%
        </span>
      )}
    </>
  )
  const className = "flex items-center gap-3"
  return t.website ? (
    <a
      href={t.website}
      target="_blank"
      rel="noreferrer"
      title={t.evidence}
      className={`${className} -mx-1.5 px-1.5 py-0.5 transition-colors hover:bg-muted`}
    >
      {content}
    </a>
  ) : (
    <div title={t.evidence} className={className}>
      {content}
    </div>
  )
}
