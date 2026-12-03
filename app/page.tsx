import { Suspense, ViewTransition } from "react"
import Form from "next/form"
import {
  IconAlertTriangle,
  IconArrowRight,
  IconSearch,
  IconWorldOff,
} from "@tabler/icons-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { detect, type Detected } from "@/lib/detect"

import { AnalyzingStatus } from "./_components/analyzing-status"
import { HideWhileAnalyzing } from "./_components/hide-while-analyzing"

// webappanalyzer 아이콘은 app/icons/[name]/route.ts 가 GitHub 에서 받아 내보낸다
const iconUrl = (icon = "default.svg") => `/icons/${encodeURIComponent(icon)}`

// skills.sh 처럼 figlet "ANSI Shadow" 스타일 로고. █ 는 본체, 나머지 선 문자는 그림자
const BANNER = [
  // DAPPA
  "██████╗  █████╗ ██████╗ ██████╗  █████╗ ",
  "██╔══██╗██╔══██╗██╔══██╗██╔══██╗██╔══██╗",
  "██║  ██║███████║██████╔╝██████╔╝███████║",
  "██║  ██║██╔══██║██╔═══╝ ██╔═══╝ ██╔══██║",
  "██████╔╝██║  ██║██║     ██║     ██║  ██║",
  "╚═════╝ ╚═╝  ╚═╝╚═╝     ╚═╝     ╚═╝  ╚═╝",
  "",
  // LYZER
  "██╗     ██╗   ██╗███████╗███████╗██████╗ ",
  "██║     ╚██╗ ██╔╝╚══███╔╝██╔════╝██╔══██╗",
  "██║      ╚████╔╝   ███╔╝ █████╗  ██████╔╝",
  "██║       ╚██╔╝   ███╔╝  ██╔══╝  ██╔══██╗",
  "███████╗   ██║   ███████╗███████╗██║  ██║",
  "╚══════╝   ╚═╝   ╚══════╝╚══════╝╚═╝  ╚═╝",
]

// skills.sh 의 "TRY IT NOW" 같은 모노스페이스 대문자 섹션 라벨
function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-4 font-mono text-sm tracking-wide uppercase">
      {children}
    </h2>
  )
}

function Banner() {
  return (
    <h1>
      <span className="sr-only">Dappalyzer</span>
      <pre
        aria-hidden
        className="font-[family-name:Menlo,Consolas,'DejaVu_Sans_Mono',monospace] text-[min(3.5vw,18px)] leading-[1.1] whitespace-pre select-none"
      >
        {BANNER.map((line, row) => (
          <span key={row} className="block">
            {line === "" && " "}
            {line.split(/(█+)/).map((part, i) =>
              i % 2 ? (
                <span
                  key={i}
                  className="animate-[banner-fill_180ms_ease-out_both] text-foreground motion-reduce:animate-none"
                  style={{ animationDelay: `${50 + row * 20}ms` }}
                >
                  {part}
                </span>
              ) : (
                <span key={i} className="text-muted-foreground">
                  {part}
                </span>
              )
            )}
          </span>
        ))}
      </pre>
    </h1>
  )
}

function Hero() {
  return (
    <section className="grid items-start gap-10 md:grid-cols-[auto_1fr] md:gap-16">
      <div className="flex flex-col gap-5">
        <Banner />
        <p className="font-mono text-sm tracking-wide uppercase">
          The web technology profiler
        </p>
      </div>
      <p className="text-lg leading-snug text-balance text-muted-foreground [view-transition-name:hero-description] md:text-xl">
        Enter a URL to uncover the frameworks, hosting, analytics and CDNs
        behind any site. Matched against thousands of webappanalyzer
        fingerprints across HTML, headers, cookies and DNS.
      </p>
    </section>
  )
}

export default function Page({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-16 px-6 pt-8 pb-16">
      {/* useSearchParams 는 요청 시점 데이터라 Suspense 가 필요하다. 정적 셸에는 히어로를 그대로 보여준다 */}
      <Suspense fallback={<Hero />}>
        <HideWhileAnalyzing>
          <Hero />
        </HideWhileAnalyzing>
      </Suspense>

      {/* 히어로가 사라질 때 입력창이 순간이동하지 않고 위로 미끄러지도록 감싼다 */}
      <ViewTransition>
        <section>
          <SectionLabel>Try it now</SectionLabel>
          {/* next/form 은 클라이언트 내비게이션(transition)으로 /?url= 로 이동해 ViewTransition 이 동작한다 */}
          <Form action="/">
            <InputGroup className="h-12 bg-muted/50">
              <InputGroupAddon>
                <IconSearch />
              </InputGroupAddon>
              <InputGroupInput
                name="url"
                placeholder="example.com"
                aria-label="Website URL to analyze"
                autoComplete="url"
                className="font-mono"
                required
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton type="submit" variant="default" size="sm">
                  Analyze
                  <IconArrowRight data-icon="inline-end" />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </Form>

          {/* 분석 중 문구가 input 바로 아래에 붙도록 결과도 이 section 안에 둔다 */}
          {/* searchParams 는 요청 시점 데이터라 Suspense 안에서만 읽는다 (cacheComponents) */}
          <Suspense>
            <Results searchParams={searchParams} />
          </Suspense>
        </section>
      </ViewTransition>
    </main>
  )
}

async function Results({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const { url } = await searchParams
  if (typeof url !== "string" || !url) return null

  // key 로 URL 이 바뀔 때마다 Suspense 를 새로 만들어, 재검색 중에도 스켈레톤을 보여준다
  return (
    <Suspense key={url} fallback={<ResultsSkeleton url={url} />}>
      <div className="mt-16">
        <Analysis url={url} />
      </div>
    </Suspense>
  )
}

async function Analysis({ url }: { url: string }) {
  let techs
  try {
    techs = await detect(url)
  } catch (e) {
    return (
      <Alert variant="destructive">
        <IconAlertTriangle />
        <AlertTitle>Request failed</AlertTitle>
        <AlertDescription className="font-mono break-all">
          {String(e)}
        </AlertDescription>
      </Alert>
    )
  }

  const site = techs.filter((t) => !t.dnsOnly)
  const dns = techs.filter((t) => t.dnsOnly)

  if (techs.length === 0) return <NothingFound url={url} />

  return (
    <div className="flex flex-col gap-16">
      <section>
        <SectionLabel>
          Detected on <span className="text-muted-foreground">{url}</span> (
          {site.length})
        </SectionLabel>
        {site.length > 0 ? (
          <TechTable techs={site} />
        ) : (
          <NothingFound url={url} />
        )}
      </section>
      {dns.length > 0 && (
        <section>
          <SectionLabel>From DNS records ({dns.length})</SectionLabel>
          <p className="-mt-2 mb-4 text-sm text-muted-foreground">
            Found in the domain&apos;s MX and TXT records. These are more likely
            services the organization uses than part of the site itself.
          </p>
          <TechTable techs={dns} />
        </section>
      )}
    </div>
  )
}

function NothingFound({ url }: { url: string }) {
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <IconWorldOff />
        </EmptyMedia>
        <EmptyTitle>No technologies detected</EmptyTitle>
        <EmptyDescription>
          Nothing on {url} matched a known fingerprint.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

function TechTable({ techs }: { techs: Detected[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="font-mono uppercase hover:bg-transparent">
          <TableHead className="w-12 text-muted-foreground">#</TableHead>
          <TableHead className="text-muted-foreground">Technology</TableHead>
          <TableHead className="hidden text-right text-muted-foreground md:table-cell">
            Category
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {techs.map((t, i) => (
          <TableRow key={t.name}>
            <TableCell className="py-4 align-top font-mono text-muted-foreground">
              {i + 1}
            </TableCell>
            <TableCell className="py-4 whitespace-normal">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {/* SVG 는 next/image 로도 최적화되지 않으므로 그냥 img 를 쓴다 */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={iconUrl(t.icon)}
                  alt=""
                  width={16}
                  height={16}
                  loading="lazy"
                  className="size-4 object-contain"
                />
                {t.website ? (
                  <a
                    href={t.website}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold hover:underline"
                  >
                    {t.name}
                  </a>
                ) : (
                  <span className="font-semibold">{t.name}</span>
                )}
                {t.version && (
                  <span className="font-mono text-muted-foreground">
                    {t.version}
                  </span>
                )}
                {t.confidence < 100 && (
                  <Badge variant="outline">{t.confidence}%</Badge>
                )}
              </div>
              <p className="mt-1 font-mono text-xs break-all text-muted-foreground">
                {t.evidence}
              </p>
              <div className="mt-2 flex flex-wrap gap-1 md:hidden">
                <Categories categories={t.categories} />
              </div>
            </TableCell>
            <TableCell className="hidden py-4 align-top md:table-cell">
              <div className="flex flex-wrap justify-end gap-1">
                <Categories categories={t.categories} />
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function Categories({ categories }: { categories: string[] }) {
  return categories.map((c) => (
    <Badge key={c} variant="secondary">
      {c}
    </Badge>
  ))
}

function ResultsSkeleton({ url }: { url: string }) {
  return (
    <div aria-busy aria-label="Analyzing">
      <AnalyzingStatus />
      <div className="mt-12">
        <SectionLabel>
          Detected on <span className="text-muted-foreground">{url}</span> (
          {/* h2 안에는 div 를 둘 수 없어 Skeleton 과 같은 스타일의 span 을 쓴다 */}
          <span className="inline-block h-3.5 w-5 animate-pulse rounded-sm bg-muted align-middle" />
          )
        </SectionLabel>
      </div>
      <div className="flex flex-col">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-b py-4">
            <Skeleton className="size-4" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-3/4" />
            </div>
            <Skeleton className="hidden h-5 w-24 md:block" />
          </div>
        ))}
      </div>
    </div>
  )
}
