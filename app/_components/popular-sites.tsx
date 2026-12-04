import Link from "next/link"

import { POPULAR_SITES } from "@/lib/popular-sites"

import { SectionLabel } from "./section-label"

// 입력창 아래 빈 공간을 채우는 예시 사이트. 누르면 바로 /?url= 로 분석한다
export function PopularSites() {
  return (
    <div className="mt-10">
      <SectionLabel className="text-muted-foreground">
        Or try a popular site
      </SectionLabel>
      <ul className="flex flex-wrap gap-2">
        {POPULAR_SITES.map((site) => (
          <li key={site}>
            {/* 프리페치가 분석 요청을 미리 날리지 않도록 끈다 */}
            <Link
              href={`/?url=${encodeURIComponent(site)}`}
              prefetch={false}
              className="flex items-center gap-2 rounded-md border py-1.5 pr-3 pl-2 font-mono text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {/* 프록시 라우트가 이미 캐시하므로 next/image 최적화 없이 img 를 쓴다 */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/site-icons/${site}`}
                alt=""
                width={16}
                height={16}
                loading="lazy"
                className="size-4 shrink-0 rounded-sm"
              />
              {site}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
