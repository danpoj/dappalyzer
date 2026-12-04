"use client"

import { useCallback, useEffect, useState } from "react"
import {
  IconAlertTriangle,
  IconCheck,
  IconCopy,
  IconDownload,
  IconInfoCircle,
} from "@tabler/icons-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import {
  buildZip,
  generateIcons,
  nextViewportSnippet,
  staticHeadSnippet,
  type FaviconOptions,
  type Generated,
  type Layout,
  type RenderLook,
} from "@/lib/favicon/bundle"
import { isBlank } from "@/lib/favicon/pixels"
import {
  ACCEPTED_TYPES,
  loadSource,
  sourceFromPixels,
  type Source,
} from "@/lib/favicon/source"
import { cn } from "@/lib/utils"

import { Subheading } from "../../_components/check-list"
import { SectionLabel } from "../../_components/section-label"
import { Dropzone } from "./dropzone"
import { OptionsForm } from "./options-form"
import { PixelEditor } from "./pixel-editor"
import {
  FileList,
  InContextPreview,
  SourceThumb,
  type Previews,
} from "./previews"
import { usePixelEditor } from "./use-pixel-editor"

type Mode = "upload" | "draw"
type Loaded = { source: Source; url: string }
// 어느 탭에서 만든 결과인지 기억해, 탭을 바꾼 직후 다른 탭의 결과를 보여주지 않는다
type Result = { mode: Mode; generated: Generated; previews: Previews }

const MODES: { value: Mode; label: string }[] = [
  { value: "upload", label: "Upload" },
  { value: "draw", label: "Draw" },
]

// 그리는 동안이나 슬라이더를 끄는 동안 매번 다시 만들지 않도록 잠깐 기다린다
const GENERATE_DELAY = 120

const DEFAULT_OPTIONS: FaviconOptions = {
  name: "My App",
  shortName: "",
  themeColor: "#ffffff",
  backgroundColor: "#ffffff",
  padding: 0,
  fillBackground: false,
}

// 이보다 작은 원본은 512px 아이콘으로 늘릴 때 흐려진다
const RECOMMENDED_MIN_SIZE = 512

// 모든 처리는 브라우저 안에서 끝난다. 이미지가 서버로 전송되지 않는다
export function FaviconGenerator() {
  const [mode, setMode] = useState<Mode>("upload")
  // 탭을 오가도 그림이 남도록 에디터 상태는 여기서 들고 있는다
  const editor = usePixelEditor()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [options, setOptions] = useState(DEFAULT_OPTIONS)
  const [result, setResult] = useState<Result | null>(null)

  const handleFile = useCallback(async (file: File) => {
    const isSvg = /\.svg$/i.test(file.name)
    if (!ACCEPTED_TYPES.includes(file.type) && !isSvg) {
      setError(`${file.name} is not a supported image type.`)
      return
    }
    try {
      const source = await loadSource(file)
      setLoaded({ source, url: URL.createObjectURL(file) })
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  // 원본 미리보기 URL 은 다른 이미지로 바뀌거나 페이지를 떠날 때 해제한다
  useEffect(() => {
    if (!loaded) return
    return () => URL.revokeObjectURL(loaded.url)
  }, [loaded])

  const { padding, fillBackground, backgroundColor } = options

  // 아이콘 픽셀에 영향을 주는 값이 바뀔 때만 다시 그린다 (이름 입력에는 반응하지 않는다)
  const { size: gridSize, pixels } = editor
  const ready = mode === "upload" ? !!loaded : !isBlank(pixels)

  useEffect(() => {
    const getSource =
      mode === "upload"
        ? loaded && (() => loaded.source)
        : !isBlank(pixels) && (() => sourceFromPixels(pixels, gridSize))
    if (!getSource) return

    const look: RenderLook = { padding, fillBackground, backgroundColor }
    let cancelled = false
    const timer = setTimeout(() => {
      generateIcons(getSource(), look).then(
        (generated) => {
          if (cancelled) return
          const previews = Object.fromEntries(
            generated.icons.map((i) => [i.file, URL.createObjectURL(i.blob)])
          )
          setResult({ mode, generated, previews })
        },
        (e) => {
          if (!cancelled) setError(e instanceof Error ? e.message : String(e))
        }
      )
    }, GENERATE_DELAY)

    // 이전 요청 결과가 나중에 도착해 최신 결과를 덮어쓰지 않도록 한다
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [mode, loaded, pixels, gridSize, padding, fillBackground, backgroundColor])

  // 새 결과가 화면에 반영된 뒤에 이전 미리보기 URL 을 해제해 깜빡임을 막는다
  useEffect(() => {
    if (!result) return
    return () => Object.values(result.previews).forEach(URL.revokeObjectURL)
  }, [result])

  const current = result?.mode === mode ? result : null
  const source = loaded?.source
  const isSmall =
    source &&
    !source.svg &&
    Math.min(source.width, source.height) < RECOMMENDED_MIN_SIZE
  const isNotSquare =
    source && Math.abs(source.width / source.height - 1) > 0.01

  return (
    <div className="flex flex-col gap-16">
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <SectionLabel className="mb-0">1. Image</SectionLabel>
          <SegmentedToggle
            label="Image source"
            options={MODES}
            value={mode}
            onChange={setMode}
          />
        </div>
        {mode === "draw" ? (
          <PixelEditor editor={editor} />
        ) : loaded ? (
          <div className="flex flex-col gap-4">
            <div className="grid items-center gap-4 sm:grid-cols-[1fr_auto]">
              <SourceThumb
                src={loaded.url}
                width={loaded.source.width}
                height={loaded.source.height}
                fileName={loaded.source.fileName}
              />
              <Dropzone onFile={handleFile} compact />
            </div>
            {(isSmall || isNotSquare) && (
              <Alert>
                <IconInfoCircle />
                <AlertTitle>Heads up</AlertTitle>
                <AlertDescription>
                  {isSmall &&
                    `The image is smaller than ${RECOMMENDED_MIN_SIZE}px, so the larger icons may look blurry. `}
                  {isNotSquare &&
                    "The image is not square; it will be centered with empty space on the shorter side."}
                </AlertDescription>
              </Alert>
            )}
          </div>
        ) : (
          <Dropzone onFile={handleFile} />
        )}
        {error && (
          <Alert variant="destructive" className="mt-4">
            <IconAlertTriangle />
            <AlertTitle>Could not use this image</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </section>

      {mode === "draw" && !ready && (
        <p className="-mt-8 text-sm text-muted-foreground">
          Start drawing to see your icons. Your drawing is saved in this
          browser.
        </p>
      )}

      {ready && (
        <>
          <section className="grid items-start gap-10 md:grid-cols-2 md:gap-16">
            <div>
              <SectionLabel>2. Customize</SectionLabel>
              <OptionsForm
                options={options}
                onChange={(patch) =>
                  setOptions((prev) => ({ ...prev, ...patch }))
                }
              />
            </div>
            <div>
              <SectionLabel>Preview</SectionLabel>
              {current ? (
                <InContextPreview
                  previews={current.previews}
                  name={options.shortName || options.name}
                />
              ) : (
                <Spinner />
              )}
            </div>
          </section>

          {current && <DownloadSection result={current} options={options} />}
        </>
      )}
    </div>
  )
}

const LAYOUTS: { value: Layout; label: string }[] = [
  { value: "static", label: "HTML" },
  { value: "nextjs", label: "Next.js" },
]

function DownloadSection({
  result,
  options,
}: {
  result: Result
  options: FaviconOptions
}) {
  const [layout, setLayout] = useState<Layout>("static")
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { generated, previews } = result
  const hasSvg = !!generated.svg

  async function download() {
    setDownloading(true)
    setError(null)
    try {
      const zip = await buildZip(generated, options, layout)
      const url = URL.createObjectURL(
        new Blob([zip as BlobPart], { type: "application/zip" })
      )
      const a = document.createElement("a")
      a.href = url
      a.download = layout === "nextjs" ? "favicons-nextjs.zip" : "favicons.zip"
      a.click()
      // 클릭 직후 해제하면 일부 브라우저에서 다운로드가 취소되므로 잠시 뒤에 해제한다
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setDownloading(false)
    }
  }

  return (
    <section className="flex flex-col gap-10">
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <SectionLabel className="mb-0">3. Download</SectionLabel>
          <div className="flex items-center gap-3">
            <SegmentedToggle
              label="Project type"
              options={LAYOUTS}
              value={layout}
              onChange={setLayout}
            />
            <Button onClick={download} disabled={downloading}>
              {downloading ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <IconDownload data-icon="inline-start" />
              )}
              Download .zip
            </Button>
          </div>
        </div>
        {error && (
          <Alert variant="destructive" className="mb-4">
            <IconAlertTriangle />
            <AlertTitle>Could not build the zip</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <FileList
          icons={generated.icons}
          previews={previews}
          icoBytes={generated.ico.length}
          hasSvg={hasSvg}
        />
      </div>

      {layout === "static" ? (
        <CodeBlock
          title="Paste into <head>"
          note="Copy the files to your site root, then add these tags. The zip also includes site.webmanifest and this snippet as head.html."
          code={staticHeadSnippet(options, hasSvg)}
        />
      ) : (
        <CodeBlock
          title="app/layout.tsx"
          note={`Merge app/ and public/ into your project. Next.js generates the <link> tags for favicon.ico, ${hasSvg ? "icon.svg, " : ""}apple-icon.png and manifest.ts on its own; only the theme color needs to be set by hand.`}
          code={nextViewportSnippet(options)}
        />
      )}
    </section>
  )
}

// results-view.tsx 의 보기 토글과 같은 모양의 라디오 그룹
function SegmentedToggle<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex items-center gap-0.5 rounded-full border p-0.5"
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex h-7 items-center rounded-full px-3 font-mono text-xs tracking-wide text-muted-foreground uppercase transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50",
              active && "bg-muted text-foreground"
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

function CodeBlock({
  title,
  note,
  code,
}: {
  title: string
  note: string
  code: string
}) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-4">
        <Subheading>{title}</Subheading>
        <Button
          variant="ghost"
          size="sm"
          className="-mt-3"
          onClick={() =>
            navigator.clipboard.writeText(code).then(() => setCopied(true))
          }
        >
          {copied ? (
            <IconCheck data-icon="inline-start" />
          ) : (
            <IconCopy data-icon="inline-start" />
          )}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p className="mb-3 text-sm text-muted-foreground">{note}</p>
      <pre className="overflow-x-auto rounded-lg border bg-muted/40 px-4 py-3 font-mono text-xs leading-relaxed">
        {code}
      </pre>
    </div>
  )
}
