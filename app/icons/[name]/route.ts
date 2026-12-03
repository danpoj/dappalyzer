// webappanalyzer 아이콘을 GitHub 원본에서 받아 이미지로 다시 내보낸다.
// - jsDelivr 의 /gh/ 경로는 저장소가 50MB 를 넘으면 파일을 주지 않는다 (webappanalyzer 는 아이콘만 80MB 이상)
// - raw.githubusercontent.com 은 SVG 를 text/plain 으로 줘서 <img> 에서 바로 쓸 수 없다
// lib/technologies.json 을 만든 커밋에 고정한다 (bun run build:tech 로 갱신하면 이 커밋도 함께 바꿀 것)
const COMMIT = "7dba7bf3e8b4f25c6a5b4b2c9f5e7a0e73e6a1bf"
const BASE = `https://raw.githubusercontent.com/enthec/webappanalyzer/${COMMIT}/src/images/icons/`

const TYPES: Record<string, string> = {
  svg: "image/svg+xml",
  png: "image/png",
}

function fetchIcon(name: string) {
  return fetch(BASE + encodeURIComponent(name), {
    signal: AbortSignal.timeout(10_000),
  })
}

export async function GET(_req: Request, ctx: RouteContext<"/icons/[name]">) {
  const { name } = await ctx.params
  const type = TYPES[name.split(".").pop()!.toLowerCase()]
  if (!type || name.includes("/") || name.includes("..")) {
    return new Response("Not found", { status: 404 })
  }

  let res = await fetchIcon(name)
  let contentType = type
  if (res.status === 404) {
    res = await fetchIcon("default.svg")
    contentType = TYPES.svg
  }
  if (!res.ok) return new Response("Upstream error", { status: 502 })

  return new Response(res.body, {
    headers: {
      "content-type": contentType,
      // 커밋이 고정돼 있어 내용이 바뀌지 않는다
      "cache-control": "public, max-age=31536000, immutable",
      // 주소로 직접 열었을 때 SVG 안의 스크립트가 이 사이트 권한으로 실행되지 않게 막는다
      "content-security-policy":
        "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      "x-content-type-options": "nosniff",
    },
  })
}
