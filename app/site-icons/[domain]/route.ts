// 입력창 아래 예시 사이트(lib/popular-sites.ts)의 파비콘을 Google 파비콘 서비스에서 받아 다시 내보낸다.
// 방문자 브라우저가 Google 에 직접 요청하지 않게 하고, 목록 밖 도메인은 받지 않아 열린 프록시가 되지 않게 한다
import { POPULAR_SITES } from "@/lib/popular-sites"

const ALLOWED = new Set(POPULAR_SITES)

export async function GET(
  _req: Request,
  ctx: RouteContext<"/site-icons/[domain]">
) {
  const { domain } = await ctx.params
  if (!ALLOWED.has(domain)) return new Response("Not found", { status: 404 })

  const res = await fetch(
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`,
    { signal: AbortSignal.timeout(10_000) }
  )
  const type = res.headers.get("content-type") ?? ""
  if (!res.ok || !type.startsWith("image/") || type.includes("svg")) {
    return new Response("Upstream error", { status: 502 })
  }

  return new Response(res.body, {
    headers: {
      "content-type": type,
      // 파비콘은 자주 바뀌지 않으니 하루 캐시하고, 그 뒤엔 백그라운드에서 갱신한다
      "cache-control": "public, max-age=86400, stale-while-revalidate=604800",
      "x-content-type-options": "nosniff",
    },
  })
}
