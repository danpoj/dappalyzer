// 공개 REST API (Hono). app/api/[[...route]]/route.ts 가 /api/* 요청을 전부 이 앱으로 넘긴다.
// - GET /api/analyze?url=...  분석 결과(JSON)
// - GET /api/openapi.json     OpenAPI 3.1 스펙 (라우트 정의에서 자동 생성)
// - GET /api/docs             Scalar 문서 UI

import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi"
import { Scalar } from "@scalar/hono-api-reference"
import { cors } from "hono/cors"

import { detect } from "@/lib/detect"

// ---------- 스키마 ----------

// detect 의 collect 와 같은 규칙: 스킴이 없으면 https:// 를 붙인다
const isUrl = (input: string) => {
  try {
    const url = new URL(
      /^https?:\/\//i.test(input) ? input : `https://${input}`
    )
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".")
  } catch {
    return false
  }
}

const AnalyzeQuery = z.object({
  url: z
    .string()
    .trim()
    .min(1)
    .refine(isUrl, "Not a valid http(s) URL or domain")
    .openapi({
      param: { name: "url", in: "query" },
      description:
        "Site to analyze. If the scheme is omitted, https:// is used.",
      example: "vercel.com",
    }),
})

const Technology = z
  .object({
    name: z.string().openapi({ example: "Next.js" }),
    categories: z
      .array(z.string())
      .openapi({ example: ["JavaScript frameworks"] }),
    version: z.string().optional().openapi({ example: "15.3.0" }),
    confidence: z.number().int().min(0).max(100).openapi({ example: 100 }),
    evidence: z
      .string()
      .openapi({ description: "The first signal that matched" }),
    website: z.string().optional(),
    icon: z.string().optional().openapi({
      description: "Icon file name. The image is served at /icons/{icon}.",
      example: "Next.js.svg",
    }),
    dnsOnly: z.boolean().openapi({
      description:
        "Detected only from DNS records: likely a service the organization uses rather than part of the site itself",
    }),
  })
  .openapi("Technology")

const AnalyzeResult = z
  .object({
    url: z.string(),
    technologies: z.array(Technology),
  })
  .openapi("AnalyzeResult")

const ErrorBody = z.object({ error: z.string() }).openapi("Error")

// ---------- 라우트 ----------

const analyzeRoute = createRoute({
  method: "get",
  path: "/analyze",
  summary: "Analyze a site's tech stack",
  description:
    "Detects the technologies a site uses from its HTML, response headers, cookies, JS/CSS files and DNS records. Results are sorted by category priority, most important first.",
  request: { query: AnalyzeQuery },
  responses: {
    200: {
      content: { "application/json": { schema: AnalyzeResult } },
      description: "Analysis result",
    },
    400: {
      content: { "application/json": { schema: ErrorBody } },
      description: "Invalid url",
    },
    502: {
      content: { "application/json": { schema: ErrorBody } },
      description: "Could not fetch the target site",
    },
  },
})

export const app = new OpenAPIHono({
  // 검증 실패를 다른 에러와 같은 { error } 형태로 돌려준다
  defaultHook: (result, c) => {
    if (!result.success) {
      return c.json(
        { error: result.error.issues.map((i) => i.message).join(", ") },
        400
      )
    }
  },
}).basePath("/api")

app.use("*", cors())

app.openapi(analyzeRoute, async (c) => {
  const { url } = c.req.valid("query")
  try {
    const technologies = await detect(url)
    return c.json({ url, technologies }, 200)
  } catch (e) {
    return c.json({ error: String(e) }, 502)
  }
})

app.doc31("/openapi.json", (c) => ({
  openapi: "3.1.0",
  info: {
    title: "Dappalyzer API",
    version: "1.0.0",
    description:
      "Uncover the frameworks, hosting, analytics and CDNs behind any website.",
  },
  servers: [{ url: new URL(c.req.url).origin }],
}))

app.get(
  "/docs",
  Scalar({ url: "/api/openapi.json", pageTitle: "Dappalyzer API" })
)

app.notFound((c) => c.json({ error: "Not found" }, 404))

app.onError((err, c) => {
  console.error(err)
  return c.json({ error: "Internal Server Error" }, 500)
})
