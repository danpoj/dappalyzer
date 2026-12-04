import { strToU8, zipSync, type Zippable } from "fflate"

import { encodeIco } from "./ico"
import { renderPng } from "./render"
import type { Source } from "./source"

export type FaviconOptions = {
  name: string
  shortName: string
  themeColor: string
  backgroundColor: string
  // 한 변 대비 여백 비율 (0 ~ 0.3)
  padding: number
  // 탭 아이콘과 일반 앱 아이콘도 배경색으로 채울지. apple/maskable 은 항상 채운다
  fillBackground: boolean
}

// 아이콘 픽셀에 영향을 주는 옵션. 이름처럼 manifest 에만 쓰이는 값이 바뀌어도 다시 그리지 않도록 나눈다
export type RenderLook = Pick<
  FaviconOptions,
  "padding" | "fillBackground" | "backgroundColor"
>

export type Layout = "static" | "nextjs"

export type IconKind = "favicon" | "apple" | "any" | "maskable"

export type GeneratedIcon = {
  // 정적 사이트 기준 파일 이름 (public/ 루트)
  file: string
  size: number
  kind: IconKind
  blob: Blob
}

export type Generated = {
  icons: GeneratedIcon[]
  ico: Uint8Array
  svg?: string
}

const ICON_SPECS: { file: string; size: number; kind: IconKind }[] = [
  { file: "favicon-16x16.png", size: 16, kind: "favicon" },
  { file: "favicon-32x32.png", size: 32, kind: "favicon" },
  { file: "apple-touch-icon.png", size: 180, kind: "apple" },
  { file: "icon-192.png", size: 192, kind: "any" },
  { file: "icon-512.png", size: 512, kind: "any" },
  { file: "icon-512-maskable.png", size: 512, kind: "maskable" },
]

// favicon.ico 에 함께 담는 크기. 16(탭), 32(고해상도 탭·북마크), 48(Windows 바탕화면)
const ICO_SIZES = [16, 32, 48]

export async function generateIcons(
  source: Source,
  options: RenderLook
): Promise<Generated> {
  const renderFor = (size: number, kind: IconKind) =>
    renderPng(source, size, {
      // maskable 은 안전 영역 원에 맞추는 것 자체가 여백이라 사용자 여백을 더하지 않는다
      padding: kind === "maskable" ? 0 : options.padding,
      // iOS 는 투명한 부분을 검게 칠하고, maskable 은 잘린 바깥이 보이지 않도록 꽉 채워야 한다
      background:
        kind === "apple" || kind === "maskable" || options.fillBackground
          ? options.backgroundColor
          : undefined,
      fit: kind === "maskable" ? "circle" : "box",
    })

  const [icons, icoImages] = await Promise.all([
    Promise.all(
      ICON_SPECS.map(async (spec) => ({
        ...spec,
        blob: await renderFor(spec.size, spec.kind),
      }))
    ),
    Promise.all(
      ICO_SIZES.map(async (size) => ({
        size,
        data: await bytes(await renderFor(size, "favicon")),
      }))
    ),
  ])

  return { icons, ico: encodeIco(icoImages), svg: source.svg }
}

export async function buildZip(
  generated: Generated,
  options: FaviconOptions,
  layout: Layout
): Promise<Uint8Array> {
  const png = async (file: string) => {
    const icon = generated.icons.find((i) => i.file === file)
    if (!icon) throw new Error(`Missing ${file}`)
    return bytes(icon.blob)
  }
  const hasSvg = !!generated.svg

  const files: Zippable =
    layout === "static"
      ? {
          "favicon.ico": generated.ico,
          ...(hasSvg && { "favicon.svg": strToU8(generated.svg!) }),
          "favicon-16x16.png": await png("favicon-16x16.png"),
          "favicon-32x32.png": await png("favicon-32x32.png"),
          "apple-touch-icon.png": await png("apple-touch-icon.png"),
          "icon-192.png": await png("icon-192.png"),
          "icon-512.png": await png("icon-512.png"),
          "icon-512-maskable.png": await png("icon-512-maskable.png"),
          "site.webmanifest": strToU8(
            JSON.stringify(manifest(options), null, 2) + "\n"
          ),
          "head.html": strToU8(staticHeadSnippet(options, hasSvg) + "\n"),
          "README.md": strToU8(staticReadme(options, hasSvg)),
        }
      : {
          // app/ 의 파일 규칙(favicon.ico, icon, apple-icon, manifest)은 Next.js 가 <head> 태그를 자동으로 만든다
          app: {
            "favicon.ico": generated.ico,
            ...(hasSvg && { "icon.svg": strToU8(generated.svg!) }),
            "apple-icon.png": await png("apple-touch-icon.png"),
            "manifest.ts": strToU8(nextManifestSource(options)),
          },
          // manifest 아이콘은 URL 로 가리켜야 해서 public/ 에 둔다
          public: {
            "icon-192.png": await png("icon-192.png"),
            "icon-512.png": await png("icon-512.png"),
            "icon-512-maskable.png": await png("icon-512-maskable.png"),
          },
          "README.md": strToU8(nextReadme(options, hasSvg)),
        }

  // PNG 와 ICO 는 이미 압축된 형식이라 다시 deflate 해도 거의 줄지 않는다
  return zipSync(files, { level: 6 })
}

export function manifest(options: FaviconOptions) {
  return {
    name: options.name,
    short_name: options.shortName || options.name,
    start_url: "/",
    display: "standalone",
    background_color: options.backgroundColor,
    theme_color: options.themeColor,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  }
}

export function staticHeadSnippet(options: FaviconOptions, hasSvg: boolean) {
  return [
    `<link rel="icon" href="/favicon.ico" sizes="32x32">`,
    hasSvg && `<link rel="icon" href="/favicon.svg" type="image/svg+xml">`,
    `<link rel="icon" href="/favicon-32x32.png" type="image/png" sizes="32x32">`,
    `<link rel="icon" href="/favicon-16x16.png" type="image/png" sizes="16x16">`,
    `<link rel="apple-touch-icon" href="/apple-touch-icon.png">`,
    `<link rel="manifest" href="/site.webmanifest">`,
    `<meta name="theme-color" content="${options.themeColor}">`,
  ]
    .filter(Boolean)
    .join("\n")
}

export function nextManifestSource(options: FaviconOptions) {
  const body = JSON.stringify(manifest(options), null, 2)
    // JSON 키의 따옴표를 빼 TS 객체 리터럴처럼 보이게 한다
    .replace(/^(\s+)"([a-z_]+)":/gm, "$1$2:")
    .replace(/\n/g, "\n  ")

  return `import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return ${body}
}
`
}

export function nextViewportSnippet(options: FaviconOptions) {
  return `export const viewport: Viewport = {
  themeColor: "${options.themeColor}",
}`
}

function staticReadme(options: FaviconOptions, hasSvg: boolean) {
  return `# Favicons for ${options.name}

1. Copy every file in this folder to the root of your site (for example \`public/\`).
2. Paste the tags from \`head.html\` into the \`<head>\` of your pages:

\`\`\`html
${staticHeadSnippet(options, hasSvg)}
\`\`\`
`
}

function nextReadme(options: FaviconOptions, hasSvg: boolean) {
  return `# Favicons for ${options.name} (Next.js App Router)

1. Merge \`app/\` and \`public/\` into your project. Remove any existing
   \`app/favicon.ico\`, \`app/icon.*\`, \`app/apple-icon.*\` or \`app/manifest.*\` first.
2. Next.js adds the \`<link>\` tags for ${hasSvg ? "`favicon.ico`, `icon.svg`" : "`favicon.ico`"}, \`apple-icon.png\`
   and \`manifest.ts\` automatically.
3. Set the theme color in \`app/layout.tsx\`:

\`\`\`ts
import type { Viewport } from "next"

${nextViewportSnippet(options)}
\`\`\`
`
}

async function bytes(blob: Blob) {
  return new Uint8Array(await blob.arrayBuffer())
}
