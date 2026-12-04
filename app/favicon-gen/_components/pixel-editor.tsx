"use client"

import { useEffect, useRef, useState } from "react"
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconBucketDroplet,
  IconColorPicker,
  IconEraser,
  IconFlipVertical,
  IconGrid4x4,
  IconPencil,
  IconTrash,
} from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  GRID_SIZES,
  line,
  paintToContext,
  type GridSize,
  type Pixels,
} from "@/lib/favicon/pixels"
import { cn } from "@/lib/utils"

import { Subheading } from "../../_components/check-list"
import { CHECKERBOARD } from "./previews"
import type { PixelEditorState } from "./use-pixel-editor"

type Tool = "pencil" | "eraser" | "fill" | "picker"

const TOOLS: {
  value: Tool
  label: string
  description: string
  Icon: typeof IconPencil
}[] = [
  {
    value: "pencil",
    label: "Pencil",
    description: "Click or drag to paint pixels",
    Icon: IconPencil,
  },
  {
    value: "eraser",
    label: "Eraser",
    description: "Click or drag to make pixels transparent",
    Icon: IconEraser,
  },
  {
    value: "fill",
    label: "Fill",
    description: "Paint every connected pixel of the same color",
    Icon: IconBucketDroplet,
  },
  {
    value: "picker",
    label: "Eyedropper",
    description: "Pick a color from the canvas",
    Icon: IconColorPicker,
  },
]

const GRID_SIZE_HINTS: Record<GridSize, string> = {
  16: "Classic favicon size, crisp in browser tabs",
  32: "More room for detail; your drawing is scaled up",
}

const PALETTE = [
  "#000000",
  "#ffffff",
  "#6b7280",
  "#d1d5db",
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#facc15",
  "#84cc16",
  "#22c55e",
  "#14b8a6",
  "#06b6d4",
  "#3b82f6",
  "#6366f1",
  "#a855f7",
  "#ec4899",
]

const RECENT_LIMIT = 8

type Stroke = { x: number; y: number; erase: boolean }

export function PixelEditor({ editor }: { editor: PixelEditorState }) {
  const { size, pixels, canUndo, canRedo, dispatch } = editor
  const [tool, setTool] = useState<Tool>("pencil")
  const [color, setColor] = useState("#000000")
  const [recent, setRecent] = useState<string[]>([])
  const [mirror, setMirror] = useState(false)
  const [showGrid, setShowGrid] = useState(true)
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null)
  const stroke = useRef<Stroke | null>(null)

  function rememberColor(next: string) {
    setColor(next)
    setRecent((prev) =>
      [next, ...prev.filter((c) => c !== next)].slice(0, RECENT_LIMIT)
    )
  }

  // 대칭 모드에서는 세로 중심선 건너편 칸도 함께 칠한다
  function indicesFor(points: [number, number][]) {
    const indices = new Set<number>()
    for (const [x, y] of points) {
      indices.add(y * size + x)
      if (mirror) indices.add(y * size + (size - 1 - x))
    }
    return [...indices]
  }

  function cellAt(e: React.PointerEvent<HTMLElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const clamp = (n: number) => Math.min(size - 1, Math.max(0, n))
    return {
      x: clamp(Math.floor(((e.clientX - rect.left) / rect.width) * size)),
      y: clamp(Math.floor(((e.clientY - rect.top) / rect.height) * size)),
    }
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    // 왼쪽 버튼과 오른쪽 버튼(지우기)만 받는다
    if (e.button !== 0 && e.button !== 2) return
    e.preventDefault()
    const { x, y } = cellAt(e)
    const index = y * size + x
    const erase = tool === "eraser" || e.button === 2

    if (tool === "picker" && !erase) {
      const picked = pixels[index]
      if (picked) {
        rememberColor(picked)
        setTool("pencil")
      }
      return
    }

    if (tool === "fill") {
      dispatch({ type: "fill", index, color: erase ? null : color })
      if (!erase) rememberColor(color)
      return
    }

    e.currentTarget.setPointerCapture(e.pointerId)
    stroke.current = { x, y, erase }
    dispatch({ type: "strokeStart" })
    dispatch({
      type: "paint",
      indices: indicesFor([[x, y]]),
      color: erase ? null : color,
    })
    if (!erase) rememberColor(color)
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const { x, y } = cellAt(e)
    if (hover?.x !== x || hover?.y !== y) setHover({ x, y })

    const current = stroke.current
    if (!current || (current.x === x && current.y === y)) return
    dispatch({
      type: "paint",
      indices: indicesFor(line(current.x, current.y, x, y)),
      color: current.erase ? null : color,
    })
    stroke.current = { ...current, x, y }
  }

  function endStroke() {
    stroke.current = null
  }

  // 단축키는 되돌리기/다시하기만 둔다. 입력창에 타이핑 중일 때는 가로채지 않는다
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.closest("input, textarea, select, [contenteditable]")) return

      const key = e.key.toLowerCase()
      if ((e.metaKey || e.ctrlKey) && key === "z") {
        e.preventDefault()
        dispatch({ type: e.shiftKey ? "redo" : "undo" })
      } else if ((e.metaKey || e.ctrlKey) && key === "y") {
        e.preventDefault()
        dispatch({ type: "redo" })
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [dispatch])

  return (
    <TooltipProvider>
      <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_17rem]">
        <div
          className="relative mx-auto aspect-square w-full max-w-[32rem] touch-none overflow-hidden rounded-md border select-none"
          style={CHECKERBOARD}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endStroke}
          onPointerCancel={endStroke}
          onPointerLeave={() => setHover(null)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <PixelCanvas
            pixels={pixels}
            size={size}
            className={cn(
              "absolute inset-0 size-full",
              tool === "picker" ? "cursor-copy" : "cursor-crosshair"
            )}
          />
          {showGrid && <GridLines size={size} />}
          {mirror && (
            <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-primary/60" />
          )}
          {hover && (
            <div
              className="pointer-events-none absolute ring-2 ring-primary ring-inset"
              style={{
                left: `${(hover.x / size) * 100}%`,
                top: `${(hover.y / size) * 100}%`,
                width: `${100 / size}%`,
                height: `${100 / size}%`,
              }}
            />
          )}
        </div>

        <div className="flex flex-col gap-6">
          <div>
            <Subheading>Tools</Subheading>
            <div role="radiogroup" aria-label="Tool" className="flex gap-1">
              {TOOLS.map(({ value, label, description, Icon }) => (
                <ToggleButton
                  key={value}
                  role="radio"
                  active={tool === value}
                  onClick={() => setTool(value)}
                  label={label}
                  description={description}
                >
                  <Icon className="size-4" />
                </ToggleButton>
              ))}
              <span className="mx-1 w-px self-stretch bg-border" />
              <ToggleButton
                active={mirror}
                onClick={() => setMirror((m) => !m)}
                label="Mirror"
                description="Also paint the opposite side of the center line"
              >
                <IconFlipVertical className="size-4" />
              </ToggleButton>
              <ToggleButton
                active={showGrid}
                onClick={() => setShowGrid((g) => !g)}
                label={showGrid ? "Hide grid" : "Show grid"}
                description="Toggle the lines between pixels"
              >
                <IconGrid4x4 className="size-4" />
              </ToggleButton>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Right-click to erase with any tool.
            </p>
          </div>

          <div>
            <Subheading>Color</Subheading>
            <div className="mb-3 flex h-9 items-center gap-3 rounded-4xl border border-input bg-input/30 pr-3 pl-1.5 has-focus-visible:border-ring has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
              <input
                type="color"
                aria-label="Custom color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="size-6 cursor-pointer rounded-full border-0 bg-transparent p-0 outline-none [&::-moz-color-swatch]:rounded-full [&::-moz-color-swatch]:border [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border [&::-webkit-color-swatch-wrapper]:p-0"
              />
              <span className="font-mono text-sm uppercase">{color}</span>
            </div>
            <Swatches colors={PALETTE} current={color} onPick={setColor} />
            {recent.length > 0 && (
              <div className="mt-3">
                <p className="mb-1.5 font-mono text-[10px] tracking-wide text-muted-foreground uppercase">
                  Recent
                </p>
                <Swatches colors={recent} current={color} onPick={setColor} />
              </div>
            )}
          </div>

          <div>
            <Subheading>Canvas</Subheading>
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="radiogroup"
                aria-label="Grid size"
                className="inline-flex items-center gap-0.5 rounded-full border p-0.5"
              >
                {GRID_SIZES.map((s) => (
                  <Hint
                    key={s}
                    label={`${s}×${s} grid`}
                    description={GRID_SIZE_HINTS[s]}
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={size === s}
                      onClick={() => dispatch({ type: "resize", size: s })}
                      className={cn(
                        "inline-flex h-7 items-center rounded-full px-3 font-mono text-xs text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50",
                        size === s && "bg-muted text-foreground"
                      )}
                    >
                      {s}×{s}
                    </button>
                  </Hint>
                ))}
              </div>
              {/* 비활성 버튼은 포인터 이벤트를 받지 않아, span 으로 감싸야 툴팁이 뜬다 */}
              <Hint
                label="Undo"
                description={
                  canUndo ? "Revert the last change" : "Nothing to undo"
                }
                keys={["⌘", "Z"]}
                wrap
              >
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Undo"
                  disabled={!canUndo}
                  onClick={() => dispatch({ type: "undo" })}
                >
                  <IconArrowBackUp />
                </Button>
              </Hint>
              <Hint
                label="Redo"
                description={
                  canRedo ? "Restore the undone change" : "Nothing to redo"
                }
                keys={["⇧", "⌘", "Z"]}
                wrap
              >
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Redo"
                  disabled={!canRedo}
                  onClick={() => dispatch({ type: "redo" })}
                >
                  <IconArrowForwardUp />
                </Button>
              </Hint>
              <Hint
                label="Clear"
                description="Erase the whole canvas (undoable)"
              >
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Clear canvas"
                  onClick={() => dispatch({ type: "clear" })}
                >
                  <IconTrash />
                </Button>
              </Hint>
            </div>
          </div>

          <div>
            <Subheading>Actual size</Subheading>
            <div className="flex items-end gap-4">
              {[1, 2, 4].map((scale) => (
                <div key={scale} className="flex flex-col items-center gap-1.5">
                  <span
                    className="flex items-center justify-center border"
                    style={CHECKERBOARD}
                  >
                    <PixelCanvas
                      pixels={pixels}
                      size={size}
                      style={{ width: 16 * scale, height: 16 * scale }}
                    />
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {16 * scale}px
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </TooltipProvider>
  )
}

// 그림 데이터를 실제 크기의 캔버스에 찍고, CSS 로 보간 없이 확대해 보여준다
function PixelCanvas({
  pixels,
  size,
  className,
  style,
}: {
  pixels: Pixels
  size: GridSize
  className?: string
  style?: React.CSSProperties
}) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const ctx = ref.current?.getContext("2d")
    if (ctx) paintToContext(ctx, pixels, size)
  }, [pixels, size])

  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      className={cn("[image-rendering:pixelated]", className)}
      style={style}
    />
  )
}

function GridLines({ size }: { size: number }) {
  const step = `${100 / size}%`
  return (
    <div
      className="pointer-events-none absolute inset-0 opacity-60"
      style={{
        backgroundImage:
          "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
        backgroundSize: `${step} ${step}`,
      }}
    />
  )
}

// 버튼 이름과 하는 일, 단축키를 보여주는 툴팁
function Hint({
  label,
  description,
  keys,
  wrap,
  children,
}: {
  label: string
  description?: string
  keys?: string[]
  // disabled 될 수 있는 버튼은 span 으로 감싸 툴팁을 띄운다
  wrap?: boolean
  children: React.ReactElement
}) {
  return (
    <Tooltip>
      {wrap ? (
        <TooltipTrigger render={<span className="inline-flex" />}>
          {children}
        </TooltipTrigger>
      ) : (
        <TooltipTrigger render={children} />
      )}
      <TooltipContent>
        <span className="flex flex-col">
          <span className="font-medium">{label}</span>
          {description && <span className="opacity-70">{description}</span>}
        </span>
        {keys && (
          <KbdGroup>
            {keys.map((k) => (
              <Kbd key={k}>{k}</Kbd>
            ))}
          </KbdGroup>
        )}
      </TooltipContent>
    </Tooltip>
  )
}

function ToggleButton({
  active,
  onClick,
  label,
  description,
  role,
  children,
}: {
  active: boolean
  onClick: () => void
  label: string
  description?: string
  role?: "radio"
  children: React.ReactNode
}) {
  return (
    <Hint label={label} description={description}>
      <button
        type="button"
        role={role}
        aria-checked={role ? active : undefined}
        aria-pressed={role ? undefined : active}
        aria-label={label}
        onClick={onClick}
        className={cn(
          "inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50",
          active && "bg-muted text-foreground"
        )}
      >
        {children}
      </button>
    </Hint>
  )
}

function Swatches({
  colors,
  current,
  onPick,
}: {
  colors: string[]
  current: string
  onPick: (color: string) => void
}) {
  return (
    <div className="grid grid-cols-8 gap-1.5">
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={c}
          title={c}
          onClick={() => onPick(c)}
          className={cn(
            "aspect-square rounded-md border outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            c === current &&
              "ring-2 ring-foreground ring-offset-2 ring-offset-background"
          )}
          style={{ backgroundColor: c }}
        />
      ))}
    </div>
  )
}
