import { browser } from "wxt/browser"

import type { Technology } from "./analyze"

// 팝업은 닫히면 상태가 모두 사라지므로, 탭별 분석 결과를 storage.session 에 둔다.
// storage.session 은 메모리에만 있어 브라우저를 끄면 비워지고, 디스크에 페이지 정보가 남지 않는다.
// 같은 탭이라도 주소가 바뀌면(다른 페이지로 이동, SPA 라우팅) 다시 분석한다.

export type CachedResult = {
  url: string
  technologies: Technology[]
  analyzedAt: number
}

const key = (tabId: number) => `tab:${tabId}`

export async function readCache(tabId: number, url: string) {
  const entry = (await browser.storage.session.get(key(tabId)))[key(tabId)] as
    CachedResult | undefined
  return entry?.url === url ? entry : undefined
}

export async function writeCache(tabId: number, result: CachedResult) {
  await browser.storage.session.set({ [key(tabId)]: result })

  // 닫힌 탭의 결과는 지운다. 탭 id 는 tabs 권한 없이도 읽을 수 있다
  const [all, tabs] = await Promise.all([
    browser.storage.session.get(null),
    browser.tabs.query({}),
  ])
  const open = new Set(tabs.map((t) => key(t.id ?? -1)))
  const stale = Object.keys(all).filter(
    (k) => k.startsWith("tab:") && !open.has(k)
  )
  if (stale.length) await browser.storage.session.remove(stale)
}
