// 브라우저 탭·홈 화면 아이콘 점검에 필요한 파일을 받아 온다.
// HTML 만으로는 알 수 없는 두 가지: 링크된 web manifest 의 내용과, <link rel="icon"> 이 없을 때 /favicon.ico 가 실제로 있는지

import type * as cheerio from "cheerio"

export type ManifestIcon = { src: string; sizes?: string; purpose?: string }

export type WebManifest = {
  // 받지 못했거나 JSON 이 아니면 이유를 담는다
  error?: string
  name?: string
  icons: ManifestIcon[]
}

export type AppIcons = {
  // <link rel="icon"> 이 없을 때만 확인한다 (있으면 undefined)
  faviconIco?: boolean
  webManifest?: WebManifest
}

type Get = (url: string) => Promise<Response>

export async function probeAppIcons(
  $: cheerio.CheerioAPI,
  pageUrl: string,
  get: Get
): Promise<AppIcons> {
  const manifestUrl = resolve(
    $('link[rel="manifest" i]').first().attr("href"),
    pageUrl
  )
  const hasIconLink = $('link[rel~="icon" i]').length > 0

  const [faviconIco, webManifest] = await Promise.all([
    hasIconLink ? undefined : hasFaviconIco(pageUrl, get),
    manifestUrl ? readManifest(manifestUrl, get) : undefined,
  ])
  return { faviconIco, webManifest }
}

async function hasFaviconIco(pageUrl: string, get: Get) {
  try {
    const res = await get(new URL("/favicon.ico", pageUrl).href)
    // SPA 는 없는 경로에도 200 과 index.html 을 돌려주므로 HTML 은 없는 것으로 본다
    const isHtml = res.headers.get("content-type")?.includes("text/html")
    await res.body?.cancel()
    return res.ok && !isHtml
  } catch {
    return false
  }
}

async function readManifest(url: string, get: Get): Promise<WebManifest> {
  let json: unknown
  try {
    const res = await get(url)
    if (!res.ok) {
      await res.body?.cancel()
      return { error: `HTTP ${res.status}`, icons: [] }
    }
    json = JSON.parse(await res.text())
  } catch (e) {
    return {
      error: e instanceof SyntaxError ? "not valid JSON" : "request failed",
      icons: [],
    }
  }
  if (!json || typeof json !== "object") {
    return { error: "not a JSON object", icons: [] }
  }

  const m = json as Record<string, unknown>
  const str = (v: unknown) => (typeof v === "string" && v ? v : undefined)
  const icons = (Array.isArray(m.icons) ? m.icons : [])
    .filter((i): i is Record<string, unknown> => !!i && typeof i === "object")
    .flatMap((i) => {
      // 아이콘 경로는 페이지가 아니라 manifest 파일 위치를 기준으로 푼다
      const src = resolve(str(i.src), url)
      return src ? [{ src, sizes: str(i.sizes), purpose: str(i.purpose) }] : []
    })

  return { name: str(m.name) ?? str(m.short_name), icons }
}

function resolve(href: string | undefined, base: string) {
  if (!href) return undefined
  try {
    return new URL(href, base).href
  } catch {
    return undefined
  }
}
