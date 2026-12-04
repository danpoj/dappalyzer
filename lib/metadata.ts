// 페이지의 메타데이터(SEO, 소셜 공유 미리보기, 구조화 데이터)를 뽑고 흔한 실수를 점검한다.
// detect.ts 의 collect 가 이미 받아 둔 HTML(cheerio)과 응답 헤더를 그대로 쓴다.
// 아이콘 점검에 필요한 manifest 와 /favicon.ico 만 app-icons.ts 가 따로 받아 넘겨준다.

import type * as cheerio from "cheerio"

import type { AppIcons, WebManifest } from "./app-icons"

export type CheckStatus = "pass" | "warn" | "fail"

export type MetaCheck = {
  id: string
  label: string
  status: CheckStatus
  detail: string
}

export type Metadata = {
  // 리다이렉트를 따라간 뒤의 최종 URL
  url: string
  title?: string
  description?: string
  canonical?: string
  lang?: string
  charset?: string
  viewport?: string
  // <meta name="robots"> 와 X-Robots-Tag 헤더를 합친 값
  robots?: string
  themeColor?: string
  manifest?: string
  // 링크된 manifest 를 받아 읽은 결과
  webManifest?: WebManifest
  icons: { rel: string; href: string; sizes?: string }[]
  // <link rel="icon"> 이 없을 때 브라우저가 대신 요청하는 /favicon.ico 가 있는지
  faviconIco?: boolean
  // og:* / twitter:* 태그 (같은 키가 여럿이면 첫 번째)
  openGraph: Record<string, string>
  twitter: Record<string, string>
  alternates: { hreflang: string; href: string }[]
  headings: { h1: string[]; counts: number[] } // counts[0] 이 h1, counts[5] 가 h6
  structuredData: { types: string[]; invalid: number }
  images: { total: number; missingAlt: number }
  checks: MetaCheck[]
}

// 검색 결과에서 잘리지 않는 대략적인 길이 (Google 기준, 글자 수)
const TITLE_RANGE = [10, 60] as const
const DESCRIPTION_RANGE = [50, 160] as const

const clean = (s: string | undefined) =>
  s?.replace(/\s+/g, " ").trim() || undefined
// 이모지·한글 등을 한 글자로 센다
const length = (s: string) => [...s].length

export function extractMetadata(
  $: cheerio.CheerioAPI,
  url: string,
  headers: Map<string, string[]>,
  appIcons: AppIcons = {}
): Metadata {
  const abs = (href: string | undefined) => {
    if (!href) return undefined
    try {
      return new URL(href, url).href
    } catch {
      return href
    }
  }

  // name / property 어느 쪽에 써도 찾도록 한다
  const prefixed = (prefix: string) => {
    const out: Record<string, string> = {}
    $("meta").each((_, el) => {
      const key = ($(el).attr("property") ?? $(el).attr("name"))?.toLowerCase()
      const content = clean($(el).attr("content"))
      if (key?.startsWith(prefix) && content && !(key in out))
        out[key] = content
    })
    return out
  }
  const metaName = (name: string) =>
    clean($(`meta[name="${name}" i]`).first().attr("content"))

  const openGraph = prefixed("og:")
  const twitter = prefixed("twitter:")

  const robots =
    [metaName("robots"), ...(headers.get("x-robots-tag") ?? [])]
      .filter(Boolean)
      .join(", ") || undefined

  const icons = $('link[rel~="icon" i], link[rel~="apple-touch-icon" i]')
    .map((_, el) => ({
      rel: $(el).attr("rel")!.toLowerCase(),
      href: abs($(el).attr("href"))!,
      sizes: $(el).attr("sizes"),
    }))
    .get()
    .filter((i) => i.href)

  const alternates = $('link[rel="alternate" i][hreflang]')
    .map((_, el) => ({
      hreflang: $(el).attr("hreflang")!,
      href: abs($(el).attr("href")) ?? "",
    }))
    .get()

  const counts = [1, 2, 3, 4, 5, 6].map((n) => $(`h${n}`).length)
  const h1 = $("h1")
    .map((_, el) => clean($(el).text()) ?? "")
    .get()

  const structuredData = parseJsonLd($)

  const images = $("img")
  const missingAlt = images.filter((_, el) => $(el).attr("alt") === undefined)

  const meta: Omit<Metadata, "checks"> = {
    url,
    title: clean($("head title").first().text() || $("title").first().text()),
    description: metaName("description"),
    canonical: abs($('link[rel="canonical" i]').first().attr("href")),
    lang: clean($("html").attr("lang")),
    charset:
      clean($("meta[charset]").first().attr("charset")) ??
      /charset=([^;]+)/i.exec(
        $('meta[http-equiv="content-type" i]').attr("content") ?? ""
      )?.[1],
    viewport: metaName("viewport"),
    robots,
    themeColor: metaName("theme-color"),
    manifest: abs($('link[rel="manifest" i]').first().attr("href")),
    webManifest: appIcons.webManifest,
    icons,
    faviconIco: appIcons.faviconIco,
    openGraph,
    twitter,
    alternates,
    headings: { h1, counts },
    structuredData,
    images: { total: images.length, missingAlt: missingAlt.length },
  }
  return { ...meta, checks: runChecks(meta) }
}

function parseJsonLd($: cheerio.CheerioAPI) {
  const types = new Set<string>()
  let invalid = 0
  const walk = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(walk)
    if (!node || typeof node !== "object") return
    const obj = node as Record<string, unknown>
    for (const t of [obj["@type"]].flat())
      if (typeof t === "string") types.add(t.replace(/^.*[/#]/, ""))
    if (obj["@graph"]) walk(obj["@graph"])
  }
  $('script[type="application/ld+json" i]').each((_, el) => {
    try {
      walk(JSON.parse($(el).text()))
    } catch {
      invalid++
    }
  })
  return { types: [...types], invalid }
}

function runChecks(m: Omit<Metadata, "checks">): MetaCheck[] {
  const checks: MetaCheck[] = []
  const add = (
    id: string,
    label: string,
    status: CheckStatus,
    detail: string
  ) => checks.push({ id, label, status, detail })

  const ranged = (
    id: string,
    label: string,
    value: string | undefined,
    [min, max]: readonly [number, number]
  ) => {
    if (!value)
      return add(id, label, "fail", `No ${label.toLowerCase()} found.`)
    const n = length(value)
    if (n < min || n > max)
      return add(
        id,
        label,
        "warn",
        `${n} characters. Aim for ${min}–${max} so search results don't truncate it.`
      )
    add(id, label, "pass", `${n} characters.`)
  }

  ranged("title", "Title", m.title, TITLE_RANGE)
  ranged("description", "Meta description", m.description, DESCRIPTION_RANGE)

  if (m.canonical) add("canonical", "Canonical URL", "pass", m.canonical)
  else
    add(
      "canonical",
      "Canonical URL",
      "warn",
      'No <link rel="canonical">. Duplicate URLs may split search ranking.'
    )

  if (m.lang) add("lang", "Language", "pass", `lang="${m.lang}"`)
  else
    add(
      "lang",
      "Language",
      "warn",
      "No lang attribute on <html>. Screen readers and translators have to guess."
    )

  if (m.viewport) add("viewport", "Mobile viewport", "pass", m.viewport)
  else
    add(
      "viewport",
      "Mobile viewport",
      "fail",
      "No viewport meta tag. Mobile browsers render the page zoomed out."
    )

  const h1 = m.headings.counts[0]
  if (h1 === 1 && !m.headings.h1[0])
    add(
      "h1",
      "Main heading",
      "warn",
      "The only <h1> has no text, likely an image logo. Search engines can't read it."
    )
  else if (h1 === 1) add("h1", "Main heading", "pass", "Exactly one <h1>.")
  else if (h1 === 0)
    add(
      "h1",
      "Main heading",
      "warn",
      "No <h1> in the HTML. It may be rendered later by JavaScript."
    )
  else
    add(
      "h1",
      "Main heading",
      "warn",
      `${h1} <h1> elements. One per page is clearer.`
    )

  const og = ["og:title", "og:description", "og:image"]
  const missingOg = og.filter((k) => !m.openGraph[k])
  if (missingOg.length === 0)
    add("og", "Open Graph", "pass", "Title, description and image are set.")
  else if (missingOg.length === og.length)
    add(
      "og",
      "Open Graph",
      "fail",
      "No Open Graph tags. Shared links show a bare URL or a guess."
    )
  else add("og", "Open Graph", "warn", `Missing ${missingOg.join(", ")}.`)

  const ogImage = m.openGraph["og:image"]
  if (ogImage && !/^https?:\/\//i.test(ogImage))
    add(
      "og-image-url",
      "Open Graph image URL",
      "warn",
      "og:image is a relative URL. Most crawlers require an absolute one."
    )

  if (m.twitter["twitter:card"])
    add(
      "twitter",
      "X / Twitter card",
      "pass",
      `twitter:card="${m.twitter["twitter:card"]}"`
    )
  else
    add(
      "twitter",
      "X / Twitter card",
      "warn",
      "No twitter:card. X falls back to a small summary card."
    )

  if (m.robots && /\b(noindex|none)\b/i.test(m.robots))
    add(
      "robots",
      "Indexing",
      "warn",
      `Search engines are asked not to index this page (${m.robots}).`
    )
  else add("robots", "Indexing", "pass", m.robots ?? "No robots restrictions.")

  checkAppIcons(m, add)

  const { types, invalid } = m.structuredData
  if (invalid > 0)
    add(
      "jsonld",
      "Structured data",
      "fail",
      `${invalid} JSON-LD block${invalid > 1 ? "s" : ""} could not be parsed.`
    )
  else if (types.length > 0)
    add("jsonld", "Structured data", "pass", types.join(", "))
  else
    add(
      "jsonld",
      "Structured data",
      "warn",
      "No JSON-LD. Rich results (ratings, breadcrumbs, FAQs) need it."
    )

  const { total, missingAlt } = m.images
  if (total > 0) {
    if (missingAlt === 0)
      add(
        "alt",
        "Image alt text",
        "pass",
        `All ${total} images have an alt attribute.`
      )
    else
      add(
        "alt",
        "Image alt text",
        "warn",
        `${missingAlt} of ${total} images have no alt attribute.`
      )
  }

  return checks
}

// 브라우저 탭, iOS 홈 화면, 앱 설치(Android·데스크톱)에 쓰이는 아이콘을 따로따로 점검한다.
// id 가 favicon / apple-touch-icon / manifest 인 점검은 화면에서 favicon 생성기 링크를 붙인다
export const APP_ICON_CHECK_IDS = ["favicon", "apple-touch-icon", "manifest"]

function checkAppIcons(
  m: Omit<Metadata, "checks">,
  add: (id: string, label: string, status: CheckStatus, detail: string) => void
) {
  const rels = (i: { rel: string }) => i.rel.split(/\s+/)
  const tabIcons = m.icons.filter((i) => rels(i).includes("icon"))
  const appleIcons = m.icons.filter((i) =>
    rels(i).some((r) => r.startsWith("apple-touch-icon"))
  )

  if (tabIcons.length > 0)
    add(
      "favicon",
      "Favicon",
      "pass",
      `${tabIcons.length} icon link${tabIcons.length > 1 ? "s" : ""}.`
    )
  else if (m.faviconIco)
    add(
      "favicon",
      "Favicon",
      "pass",
      'No <link rel="icon">, but /favicon.ico is served.'
    )
  else
    add(
      "favicon",
      "Favicon",
      "fail",
      'No <link rel="icon"> and no /favicon.ico. Tabs and bookmarks show a blank icon.'
    )

  if (appleIcons.length > 0)
    add(
      "apple-touch-icon",
      "Apple touch icon",
      "pass",
      appleIcons
        .map((i) => (i.sizes ? `${i.sizes}` : "default size"))
        .join(", ")
    )
  else
    add(
      "apple-touch-icon",
      "Apple touch icon",
      "warn",
      'No <link rel="apple-touch-icon">. Added to an iOS home screen, the site shows a screenshot unless /apple-touch-icon.png exists.'
    )

  const manifest = m.webManifest
  if (!m.manifest)
    add(
      "manifest",
      "Web app manifest",
      "warn",
      "No manifest. Android and desktop browsers need one to install the site as an app."
    )
  else if (!manifest || manifest.error)
    add(
      "manifest",
      "Web app manifest",
      "fail",
      `The linked manifest could not be read${manifest?.error ? ` (${manifest.error})` : ""}.`
    )
  else {
    const has = (size: string) =>
      manifest.icons.some((i) =>
        i.sizes?.split(/\s+/).some((s) => s === size || s === "any")
      )
    const missing = ["192x192", "512x512"].filter((s) => !has(s))
    const maskable = manifest.icons.some((i) =>
      i.purpose?.split(/\s+/).includes("maskable")
    )
    if (missing.length > 0)
      add(
        "manifest",
        "Web app manifest",
        "warn",
        `No ${missing.join(" or ")} icon in the manifest. Install prompts need both sizes.`
      )
    else
      add(
        "manifest",
        "Web app manifest",
        "pass",
        `Icons cover 192 and 512px${maskable ? ", plus a maskable icon" : "; no maskable icon, so Android may shrink it onto a white circle"}.`
      )
  }
}
