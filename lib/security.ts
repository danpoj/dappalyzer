// 응답 헤더와 쿠키로 보안 설정을 점검하고 securityheaders.com 처럼 등급을 매긴다.
// detect.ts 의 fetchDocument 가 이미 받아 둔 최종 응답(리다이렉트 후)만 보므로 추가 요청이 없다.

import type * as cheerio from "cheerio"

import type { CheckStatus, MetaCheck } from "./metadata"

export type Grade = "A+" | "A" | "B" | "C" | "D" | "F"

export type SecurityCookie = {
  name: string
  secure: boolean
  httpOnly: boolean
  sameSite?: string
  issues: string[]
}

export type Security = {
  // 리다이렉트를 따라간 뒤의 최종 URL
  url: string
  https: boolean
  grade: Grade
  // 100 점에서 실패한 점검은 가중치만큼, 경고는 절반만큼 뺀 값
  score: number
  // 보안과 관련된 응답 헤더 원문 (받은 것만, HEADER_NAMES 순서)
  headers: { name: string; value: string }[]
  checks: MetaCheck[]
  cookies: SecurityCookie[]
}

// 화면과 API 에 원문을 보여줄 헤더
const HEADER_NAMES = [
  "strict-transport-security",
  "content-security-policy",
  "content-security-policy-report-only",
  "x-frame-options",
  "x-content-type-options",
  "referrer-policy",
  "permissions-policy",
  "cross-origin-opener-policy",
  "cross-origin-embedder-policy",
  "cross-origin-resource-policy",
  "access-control-allow-origin",
  "access-control-allow-credentials",
  "x-xss-protection",
  "server",
  "x-powered-by",
  "x-aspnet-version",
  "x-aspnetmvc-version",
]

// 점검별 감점. 핵심 헤더 7개가 합쳐서 100 점이고, 나머지는 덤으로 깎는다
const WEIGHTS: Record<string, number> = {
  csp: 25,
  hsts: 20,
  "frame-options": 15,
  nosniff: 15,
  "referrer-policy": 10,
  "permissions-policy": 10,
  coop: 5,
  cookies: 5,
  cors: 5,
  "info-leak": 5,
  "xss-protection": 0,
}

const ONE_YEAR = 31_536_000

export function extractSecurity(
  $: cheerio.CheerioAPI,
  url: string,
  headers: Map<string, string[]>,
  setCookies: string[]
): Security {
  const https = new URL(url).protocol === "https:"
  const all = (name: string) =>
    (headers.get(name) ?? []).map((v) => v.trim()).filter(Boolean)
  const first = (name: string) => all(name)[0]
  const metaHttpEquiv = (name: string) =>
    $("meta[http-equiv]")
      .filter((_, el) => $(el).attr("http-equiv")?.toLowerCase() === name)
      .map((_, el) => $(el).attr("content")?.trim() ?? "")
      .get()
      .filter(Boolean)

  const checks: MetaCheck[] = []
  const add = (
    id: string,
    label: string,
    status: CheckStatus,
    detail: string
  ) => checks.push({ id, label, status, detail })

  // ---- HTTPS ----
  add(
    "https",
    "HTTPS",
    https ? "pass" : "fail",
    https
      ? "The page is served over HTTPS."
      : "The page is served over plain HTTP, so traffic can be read and modified in transit."
  )

  // ---- Strict-Transport-Security ----
  const hsts = first("strict-transport-security")
  if (!https) {
    add(
      "hsts",
      "Strict-Transport-Security",
      "fail",
      "Browsers ignore HSTS on plain HTTP responses. Serve the site over HTTPS first."
    )
  } else if (!hsts) {
    add(
      "hsts",
      "Strict-Transport-Security",
      "fail",
      "Missing. Browsers may still try plain HTTP first, leaving a window for downgrade attacks."
    )
  } else {
    const maxAge = Number(/max-age\s*=\s*"?(\d+)/i.exec(hsts)?.[1] ?? NaN)
    const flags = [
      /includesubdomains/i.test(hsts) && "includeSubDomains",
      /preload/i.test(hsts) && "preload",
    ].filter(Boolean)
    const suffix = flags.length ? ` with ${flags.join(" and ")}` : ""
    if (Number.isNaN(maxAge))
      add(
        "hsts",
        "Strict-Transport-Security",
        "fail",
        "Invalid: no max-age directive."
      )
    else if (maxAge === 0)
      add(
        "hsts",
        "Strict-Transport-Security",
        "fail",
        "max-age=0 tells browsers to forget the HSTS policy."
      )
    else if (maxAge < ONE_YEAR)
      add(
        "hsts",
        "Strict-Transport-Security",
        "warn",
        `max-age is ${days(maxAge)}${suffix}. At least 1 year (31536000) is recommended.`
      )
    else
      add(
        "hsts",
        "Strict-Transport-Security",
        "pass",
        `max-age is ${days(maxAge)}${suffix}.`
      )
  }

  // ---- Content-Security-Policy ----
  const csp = all("content-security-policy")
  const cspMeta = metaHttpEquiv("content-security-policy")
  const cspReportOnly = all("content-security-policy-report-only")
  if (csp.length || cspMeta.length) {
    const issues = bestPolicyIssues([...csp, ...cspMeta])
    const via = csp.length ? "" : " (set via <meta>)"
    add(
      "csp",
      "Content-Security-Policy",
      issues.length ? "warn" : "pass",
      issues.length
        ? `Present${via}, but ${issues.join("; ")}.`
        : `Present${via} and restricts where scripts can load from.`
    )
  } else if (cspReportOnly.length) {
    add(
      "csp",
      "Content-Security-Policy",
      "warn",
      "Only Content-Security-Policy-Report-Only is set, so violations are reported but not blocked."
    )
  } else {
    add(
      "csp",
      "Content-Security-Policy",
      "fail",
      "Missing. Nothing limits which scripts the page can run, so an injected script runs freely (XSS)."
    )
  }

  // ---- 클릭재킹: X-Frame-Options 또는 CSP frame-ancestors ----
  // frame-ancestors 는 <meta> 로 지정하면 무시되므로 헤더만 본다
  const frameAncestors = csp
    .map((p) => parseCsp(p).get("frame-ancestors"))
    .find(Boolean)
  const xfo = first("x-frame-options")?.toUpperCase()
  if (frameAncestors)
    add(
      "frame-options",
      "Clickjacking protection",
      "pass",
      `CSP frame-ancestors ${summarize(frameAncestors)}.`
    )
  else if (xfo === "DENY" || xfo === "SAMEORIGIN")
    add(
      "frame-options",
      "Clickjacking protection",
      "pass",
      `X-Frame-Options: ${xfo}.`
    )
  else if (xfo)
    add(
      "frame-options",
      "Clickjacking protection",
      "warn",
      `X-Frame-Options: ${xfo} is not supported by modern browsers. Use DENY, SAMEORIGIN or CSP frame-ancestors.`
    )
  else
    add(
      "frame-options",
      "Clickjacking protection",
      "fail",
      "Neither X-Frame-Options nor CSP frame-ancestors is set, so any site can embed this page in a frame."
    )

  // ---- X-Content-Type-Options ----
  const nosniff = first("x-content-type-options")
  add(
    "nosniff",
    "X-Content-Type-Options",
    nosniff?.toLowerCase() === "nosniff" ? "pass" : "fail",
    nosniff?.toLowerCase() === "nosniff"
      ? "nosniff: browsers will not guess content types."
      : nosniff
        ? `Invalid value "${nosniff}". The only valid value is nosniff.`
        : "Missing. Browsers may MIME-sniff responses and run them as a different type."
  )

  // ---- Referrer-Policy ----
  // 쉼표로 여러 값을 주면 브라우저가 아는 마지막 값을 쓴다. <meta name="referrer"> 도 인정한다
  const referrer = [
    ...all("referrer-policy"),
    ...$('meta[name="referrer" i]')
      .map((_, el) => $(el).attr("content") ?? "")
      .get(),
  ]
    .flatMap((v) => v.split(","))
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean)
    .at(-1)
  if (!referrer)
    add(
      "referrer-policy",
      "Referrer-Policy",
      "warn",
      "Missing. Browsers fall back to strict-origin-when-cross-origin, but setting it explicitly is recommended."
    )
  else if (
    referrer === "unsafe-url" ||
    referrer === "no-referrer-when-downgrade"
  )
    add(
      "referrer-policy",
      "Referrer-Policy",
      "warn",
      `${referrer} sends the full URL, including path and query, to other sites.`
    )
  else add("referrer-policy", "Referrer-Policy", "pass", `${referrer}.`)

  // ---- Permissions-Policy ----
  const permissions = first("permissions-policy")
  const featurePolicy = first("feature-policy")
  add(
    "permissions-policy",
    "Permissions-Policy",
    permissions ? "pass" : featurePolicy ? "warn" : "fail",
    permissions
      ? `Restricts ${countFeatures(permissions)} browser features.`
      : featurePolicy
        ? "Only the deprecated Feature-Policy header is set. Use Permissions-Policy."
        : "Missing. Embedded content can request the camera, microphone, geolocation and other features."
  )

  // ---- Cross-Origin-Opener-Policy ----
  const coop = first("cross-origin-opener-policy")?.toLowerCase()
  add(
    "coop",
    "Cross-Origin-Opener-Policy",
    coop?.startsWith("same-origin") ? "pass" : "warn",
    coop?.startsWith("same-origin")
      ? `${coop}: other sites cannot keep a reference to this window.`
      : coop
        ? `${coop} lets pages opened from other sites keep a reference to this window.`
        : "Missing. Pages that open this site in a popup keep a reference to its window (XS-Leaks)."
  )

  // ---- CORS (보낸 경우에만) ----
  const acao = first("access-control-allow-origin")
  if (acao)
    add(
      "cors",
      "Access-Control-Allow-Origin",
      acao === "*" ? "warn" : "pass",
      acao === "*"
        ? "* lets any site read this page with JavaScript. Fine for public data, risky for anything user-specific."
        : `Limited to ${acao}.`
    )

  // ---- 서버·프레임워크 정보 노출 ----
  // Server 는 대부분 보내므로 버전 숫자가 있을 때만, 나머지는 보내는 것 자체를 문제로 본다
  const leaks = [
    ["server", first("server")],
    ["x-powered-by", first("x-powered-by")],
    ["x-aspnet-version", first("x-aspnet-version")],
    ["x-aspnetmvc-version", first("x-aspnetmvc-version")],
  ].filter(([name, value]) => value && (name !== "server" || /\d/.test(value)))
  const versioned = leaks.some(([, v]) => /\d/.test(v!))
  add(
    "info-leak",
    "Server info disclosure",
    leaks.length ? "warn" : "pass",
    leaks.length
      ? `${leaks.map(([n, v]) => `${n}: ${v}`).join(", ")}. ${
          versioned
            ? "Exposing versions helps attackers find known vulnerabilities."
            : "This tells attackers which software to target and is safe to remove."
        }`
      : "No server versions or framework names exposed in headers."
  )

  // ---- X-XSS-Protection (보낸 경우에만) ----
  const xxp = first("x-xss-protection")
  if (xxp)
    add(
      "xss-protection",
      "X-XSS-Protection",
      xxp.startsWith("0") ? "pass" : "warn",
      xxp.startsWith("0")
        ? "Disabled, as recommended. Modern browsers removed the XSS auditor."
        : `${xxp}: deprecated, and the old XSS auditor could itself leak data. Set it to 0 or remove it, and rely on CSP.`
    )

  // ---- 쿠키 ----
  const cookies = setCookies.map((c) => parseCookie(c, https))
  if (cookies.length) {
    const without = (pred: (c: SecurityCookie) => boolean, what: string) => {
      const n = cookies.filter(pred).length
      return n ? `${n} of ${cookies.length} without ${what}` : undefined
    }
    const insecure = https ? without((c) => !c.secure, "Secure") : undefined
    const others = [
      without((c) => !c.httpOnly, "HttpOnly"),
      without((c) => !c.sameSite, "SameSite"),
    ].filter(Boolean)
    const problems = [insecure, ...others].filter(Boolean)
    add(
      "cookies",
      "Cookie flags",
      insecure ? "fail" : others.length ? "warn" : "pass",
      problems.length
        ? `${problems.join(", ")}.`
        : `All ${cookies.length} cookies set Secure, HttpOnly and SameSite.`
    )
  }

  const score = Math.max(
    0,
    Math.round(
      checks.reduce((s, c) => {
        const w = WEIGHTS[c.id] ?? 0
        return s - (c.status === "fail" ? w : c.status === "warn" ? w / 2 : 0)
      }, 100)
    )
  )

  return {
    url,
    https,
    grade: https ? toGrade(score, checks) : "F",
    score,
    headers: HEADER_NAMES.flatMap((name) =>
      all(name).map((value) => ({ name, value }))
    ),
    checks,
    cookies,
  }
}

function toGrade(score: number, checks: MetaCheck[]): Grade {
  if (score >= 95 && !checks.some((c) => c.status === "fail")) return "A+"
  if (score >= 85) return "A"
  if (score >= 70) return "B"
  if (score >= 55) return "C"
  if (score >= 40) return "D"
  return "F"
}

function days(seconds: number) {
  const d = Math.round(seconds / 86_400)
  return d >= 365 && d % 365 === 0
    ? `${d / 365} year${d === 365 ? "" : "s"}`
    : `${d} day${d === 1 ? "" : "s"}`
}

// 소스 목록이 길면 앞의 몇 개만 보여준다
function summarize(values: string[], max = 3) {
  return values.length > max
    ? `${values.slice(0, max).join(" ")} and ${values.length - max} more`
    : values.join(" ")
}

function countFeatures(policy: string) {
  return policy.split(",").filter((p) => p.trim()).length
}

// 지시어 이름 → 소스 목록. 같은 지시어가 두 번 나오면 첫 번째만 유효하다
function parseCsp(policy: string) {
  const out = new Map<string, string[]>()
  for (const part of policy.split(";")) {
    const [name, ...values] = part.trim().split(/\s+/)
    const key = name?.toLowerCase()
    if (key && !out.has(key)) out.set(key, values)
  }
  return out
}

// 스크립트를 막는 데 쓸모없게 만드는 흔한 실수를 찾는다
function cspIssues(policy: string) {
  const d = parseCsp(policy)
  const script = (d.get("script-src") ?? d.get("default-src"))?.map((v) =>
    v.toLowerCase()
  )
  if (!script)
    return ["has no script-src or default-src, so scripts are not restricted"]

  const issues: string[] = []
  // nonce/hash 나 strict-dynamic 이 있으면 브라우저가 'unsafe-inline' 을 무시한다
  const strictDynamic = script.includes("'strict-dynamic'")
  const nonceOrHash = script.some((v) =>
    /^'(nonce|sha256|sha384|sha512)-/.test(v)
  )
  if (script.includes("'unsafe-inline'") && !nonceOrHash && !strictDynamic)
    issues.push("'unsafe-inline' allows inline scripts")
  if (script.includes("'unsafe-eval'"))
    issues.push("'unsafe-eval' allows eval()")
  // strict-dynamic 은 호스트 허용 목록을 무시하므로 와일드카드도 문제가 없다
  const wide = strictDynamic
    ? []
    : script.filter((v) => ["*", "http:", "https:", "data:"].includes(v))
  if (wide.length) issues.push(`${wide.join(" ")} allows scripts from any host`)
  return issues
}

// 정책이 여럿이면 모두 적용되므로 가장 엄격한 정책 기준으로 본다
function bestPolicyIssues(policies: string[]) {
  return policies
    .map(cspIssues)
    .reduce((best, issues) => (issues.length < best.length ? issues : best))
}

function parseCookie(header: string, https: boolean): SecurityCookie {
  const [pair, ...attrs] = header.split(";")
  const name =
    pair.slice(0, Math.max(0, pair.indexOf("="))).trim() || pair.trim()
  const flags = new Map(
    attrs.map((a) => {
      const i = a.indexOf("=")
      return i < 0
        ? [a.trim().toLowerCase(), ""]
        : [a.slice(0, i).trim().toLowerCase(), a.slice(i + 1).trim()]
    })
  )
  const secure = flags.has("secure")
  const httpOnly = flags.has("httponly")
  const sameSite = flags.get("samesite") || undefined

  const issues: string[] = []
  if (https && !secure) issues.push("no Secure")
  if (!httpOnly) issues.push("no HttpOnly")
  if (!sameSite) issues.push("no SameSite")
  else if (sameSite.toLowerCase() === "none" && !secure)
    issues.push("SameSite=None without Secure is rejected by browsers")
  return { name, secure, httpOnly, sameSite, issues }
}
