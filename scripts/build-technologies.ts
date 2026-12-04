// webappanalyzer/src 의 기술 핑거프린트를 하나의 JSON(lib/technologies.json)으로 합친다.
// 탐지에 쓰지 않는 필드(설명, 가격 등)는 버려서 파일 크기를 줄인다.
// js / xhr 는 서버 분석에서는 못 쓰지만 크롬 확장이 보낸 페이지 스냅샷 분석에 쓴다.
// 실행: bun run build:tech

import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const SRC = join(import.meta.dirname, "../webappanalyzer/src")
const OUT = join(import.meta.dirname, "../lib/technologies.json")

const KEEP = [
  "cats",
  "website",
  "icon",
  "headers",
  "cookies",
  "meta",
  "html",
  "text",
  "css",
  "url",
  "scriptSrc",
  "scripts",
  "dom",
  "dns",
  "js",
  "xhr",
  "implies",
  "requires",
  "requiresCategory",
  "excludes",
]

const technologies: Record<string, Record<string, unknown>> = {}
for (const file of readdirSync(join(SRC, "technologies")).sort()) {
  const json = JSON.parse(readFileSync(join(SRC, "technologies", file), "utf8"))
  for (const [name, tech] of Object.entries<Record<string, unknown>>(json)) {
    technologies[name] = Object.fromEntries(
      KEEP.filter((k) => tech[k] !== undefined).map((k) => [k, tech[k]])
    )
  }
}

const categories: Record<string, { name: string; priority: number }> = {}
const rawCategories = JSON.parse(
  readFileSync(join(SRC, "categories.json"), "utf8")
)
for (const [id, c] of Object.entries<{ name: string; priority: number }>(
  rawCategories
)) {
  categories[id] = { name: c.name, priority: c.priority }
}

writeFileSync(OUT, JSON.stringify({ categories, technologies }))
console.log(`${Object.keys(technologies).length} technologies → ${OUT}`)
