// 봇 차단·챌린지 페이지 감지.
// 서버에서 HTML 을 받아오면 DataDome, Cloudflare 같은 봇 방어가 실제 페이지 대신 차단 페이지를 줄 때가 있다.
// 그 상태로 분석하면 차단 페이지의 헤더만 보고 결과를 내게 되므로, 화면과 API 에서 알려 준다.

export type Blocked = {
  // 차단한 서비스. 알 수 없으면 비워 둔다
  vendor?: string
  // 사용자에게 보여줄 근거 (영문)
  reason: string
}

type Rule = {
  vendor: string
  // 차단·챌린지 페이지에만 나오는 신호 (보호만 받는 정상 페이지에서는 나오지 않아야 한다)
  html?: RegExp
  header?: [name: string, value: RegExp]
}

const RULES: Rule[] = [
  { vendor: "DataDome", html: /captcha-delivery\.com/i },
  { vendor: "Cloudflare", header: ["cf-mitigated", /challenge/i] },
  {
    vendor: "Cloudflare",
    html: /challenges\.cloudflare\.com\/cdn-cgi\/challenge-platform|<title>Just a moment\.\.\.<\/title>|cf-browser-verification|cf_chl_opt/i,
  },
  { vendor: "Vercel", header: ["x-vercel-mitigated", /challenge|deny/i] },
  { vendor: "AWS WAF", header: ["x-amzn-waf-action", /challenge|captcha/i] },
  {
    vendor: "HUMAN (PerimeterX)",
    html: /px-captcha|Access to this page has been denied/i,
  },
  { vendor: "Imperva", html: /_Incapsula_Resource|Incapsula incident ID/i },
  {
    vendor: "Akamai",
    html: /<title>Access Denied<\/title>[\s\S]*Reference&#32;&#35;/i,
  },
  { vendor: "Sucuri", header: ["x-sucuri-block", /./] },
  { vendor: "Sucuri", html: /Sucuri WebSite Firewall - Access Denied/i },
]

// 응답 코드만으로도 차단됐다고 볼 수 있는 경우
const BLOCK_STATUS: Record<number, string> = {
  403: "Forbidden",
  429: "Too Many Requests",
  503: "Service Unavailable",
}

export function detectBlocked(
  status: number,
  headers: Map<string, string[]>,
  html: string
): Blocked | undefined {
  const statusText = BLOCK_STATUS[status]
  const via = statusText ? ` with HTTP ${status} ${statusText}` : ""

  for (const rule of RULES) {
    const htmlHit = rule.html?.test(html)
    const headerHit =
      rule.header &&
      (headers.get(rule.header[0]) ?? []).some((v) => rule.header![1].test(v))
    if (htmlHit || headerHit)
      return {
        vendor: rule.vendor,
        reason: `${rule.vendor} served a bot challenge page${via} instead of the real site.`,
      }
  }

  if (statusText)
    return {
      reason: `The site responded with HTTP ${status} ${statusText}, so the page we analyzed is probably an error or block page.`,
    }
}
