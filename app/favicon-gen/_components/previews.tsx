/* eslint-disable @next/next/no-img-element -- blob: URL 미리보기라 next/image 최적화 대상이 아니다 */
import type { GeneratedIcon, IconKind } from "@/lib/favicon/bundle"

import { Subheading } from "../../_components/check-list"

export type Previews = Record<string, string>

// 투명한 부분이 보이도록 깔아 두는 체크무늬
export const CHECKERBOARD: React.CSSProperties = {
  background:
    "repeating-conic-gradient(var(--muted) 0 25%, transparent 0 50%) 0 0 / 12px 12px",
}

// 실제로 쓰이는 모습(브라우저 탭, 홈 화면)으로 보여준다
export function InContextPreview({
  previews,
  name,
}: {
  previews: Previews
  name: string
}) {
  const label = name || "My App"
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Subheading>Browser tab</Subheading>
        <div className="flex flex-col gap-2">
          <BrowserTab icon={previews["favicon-32x32.png"]} title={label} />
          <BrowserTab icon={previews["favicon-32x32.png"]} title={label} dark />
        </div>
      </div>
      <div>
        <Subheading>Home screen</Subheading>
        <div className="flex gap-6 rounded-lg bg-gradient-to-br from-sky-400 to-indigo-600 p-5">
          <HomeIcon
            src={previews["apple-touch-icon.png"]}
            label={label}
            caption="iOS"
            className="rounded-[22%]"
          />
          <HomeIcon
            src={previews["icon-512-maskable.png"]}
            label={label}
            caption="Android"
            className="rounded-full"
          />
          <HomeIcon
            src={previews["icon-512-maskable.png"]}
            label={label}
            caption="Squircle"
            className="rounded-[30%]"
          />
        </div>
      </div>
    </div>
  )
}

function BrowserTab({
  icon,
  title,
  dark,
}: {
  icon?: string
  title: string
  dark?: boolean
}) {
  return (
    <div
      className={
        dark
          ? "rounded-lg bg-neutral-800 px-2 pt-2"
          : "rounded-lg bg-neutral-200 px-2 pt-2"
      }
    >
      <div
        className={
          dark
            ? "flex w-56 items-center gap-2 rounded-t-lg bg-neutral-950 px-3 py-2 text-neutral-100"
            : "flex w-56 items-center gap-2 rounded-t-lg bg-white px-3 py-2 text-neutral-900"
        }
      >
        {icon && <img src={icon} alt="" width={16} height={16} />}
        <span className="truncate text-xs">{title}</span>
        <span className="ml-auto text-xs opacity-50">✕</span>
      </div>
    </div>
  )
}

function HomeIcon({
  src,
  label,
  caption,
  className,
}: {
  src?: string
  label: string
  caption: string
  className: string
}) {
  return (
    <div className="flex w-16 flex-col items-center gap-1.5">
      {src && (
        <img
          src={src}
          alt={`${caption} home screen icon`}
          width={60}
          height={60}
          className={`size-[60px] shadow-md ${className}`}
        />
      )}
      <span className="w-full truncate text-center text-[11px] text-white">
        {label}
      </span>
      <span className="font-mono text-[10px] text-white/70 uppercase">
        {caption}
      </span>
    </div>
  )
}

const KIND_LABEL: Record<IconKind, string> = {
  favicon: "Browser tab",
  apple: "iOS home screen",
  any: "PWA / Android",
  maskable: "Android adaptive",
}

// 생성된 파일 하나하나를 실제 크기 정보와 함께 보여준다
export function FileList({
  icons,
  previews,
  icoBytes,
  hasSvg,
}: {
  icons: GeneratedIcon[]
  previews: Previews
  icoBytes: number
  hasSvg: boolean
}) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      <FileRow
        thumb={previews["favicon-32x32.png"]}
        name="favicon.ico"
        detail="16 · 32 · 48"
        bytes={icoBytes}
      />
      {hasSvg && (
        <FileRow
          thumb={previews["favicon-32x32.png"]}
          name="favicon.svg"
          detail="Scalable vector"
        />
      )}
      {icons.map((icon) => (
        <FileRow
          key={icon.file}
          thumb={previews[icon.file]}
          name={icon.file}
          detail={`${icon.size}×${icon.size} · ${KIND_LABEL[icon.kind]}`}
          bytes={icon.blob.size}
        />
      ))}
    </ul>
  )
}

function FileRow({
  thumb,
  name,
  detail,
  bytes,
}: {
  thumb?: string
  name: string
  detail: string
  bytes?: number
}) {
  return (
    <li className="flex items-center gap-3 rounded-lg border p-2.5">
      <span
        className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border"
        style={CHECKERBOARD}
      >
        {thumb && (
          <img src={thumb} alt="" width={32} height={32} className="size-8" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-mono text-sm">{name}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {detail}
          {bytes !== undefined && ` · ${formatBytes(bytes)}`}
        </span>
      </span>
    </li>
  )
}

export function SourceThumb({
  src,
  width,
  height,
  fileName,
}: {
  src: string
  width: number
  height: number
  fileName: string
}) {
  return (
    <div className="flex items-center gap-3">
      <span
        className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-md border"
        style={CHECKERBOARD}
      >
        <img src={src} alt="" className="max-h-full max-w-full" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{fileName}</span>
        <span className="block font-mono text-xs text-muted-foreground">
          {Math.round(width)}×{Math.round(height)}
        </span>
      </span>
    </div>
  )
}

function formatBytes(n: number) {
  return n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`
}
