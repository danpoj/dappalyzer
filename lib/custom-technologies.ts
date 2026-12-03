// webappanalyzer 규칙을 보완하는 직접 작성한 규칙 (형식은 webappanalyzer 와 같음).
// 같은 이름이 DB에 있으면 패턴이 합쳐지고, 없으면 새 기술로 추가된다.
//
// 대부분 DB에 js 필드(실행 중인 전역 변수)로만 있어서, 브라우저 없이 탐지하는 이 프로젝트에선
// 놓치게 되는 기술들을 HTML / 번들 내용 패턴으로 다시 잡기 위한 것이다.

import type { RawTech } from "./detect"

const r = String.raw

export const CUSTOM: Record<string, RawTech> = {
  // 프레임워크 / 라이브러리
  "Next.js": {
    html: [r`/_next/static/`, r`__NEXT_DATA__`, r`self\.__next_f`],
    scripts: [
      r`next=\{version:"([^"]+)"\;version:\1`,
      r`version:"([^"]+)",appDir\;version:\1`,
    ],
  },
  React: {
    scripts: [
      r`__REACT_DEVTOOLS_GLOBAL_HOOK__`,
      r`version:"([^"]+)",rendererPackageName:"react-dom"\;version:\1`,
    ],
  },
  "Vue.js": { scripts: [r`__VUE__`] },
  Remix: { html: [r`__remixContext`] },
  "React Router": { html: [r`__reactRouterContext`] },
  Turbo: { dom: ["turbo-frame", "meta[name^='turbo-']"] },
  "Framer Motion": {
    scripts: [r`framer-motion`, r`motion-dom`, r`MotionConfig`],
  },
  "TanStack Query": {
    cats: [59],
    website: "https://tanstack.com/query",
    scripts: [r`tanstack/query`, r`QueryClientProvider`],
    implies: ["TanStack"],
  },

  // 빌드 도구
  Turbopack: {
    scriptSrc: [r`/turbopack-[\w-]+\.js`],
    scripts: [r`globalThis\.TURBOPACK`],
  },
  Webpack: { scripts: [r`webpackChunk`] },
  Vite: { scripts: [r`__vite__`, r`vite/modulepreload-polyfill`] },

  // UI
  "Tailwind CSS": { css: [r`tailwindcss v([\d.]+)\;version:\1`] },
  "Tabler Icons": {
    cats: [17],
    website: "https://tabler.io/icons",
    dom: ["svg.tabler-icon"],
    scripts: [r`tabler-icon-`],
  },

  // 서비스
  "Vercel Analytics": { scripts: [r`/_vercel/insights/`] },
  "Vercel Speed Insights": { scripts: [r`/_vercel/speed-insights/`] },
  Sentry: { scripts: [r`__SENTRY__`] },
  Clerk: { scripts: [r`clerk\.accounts\.dev`, r`@clerk/`] },
  "Google Cloud": { headers: { server: r`^Google Frontend$` } },

  // 기타
  "Twitter Cards": {
    cats: [19],
    website:
      "https://developer.x.com/en/docs/x-for-websites/cards/overview/abouts-cards",
    dom: ["meta[name='twitter:card']"],
  },
}
