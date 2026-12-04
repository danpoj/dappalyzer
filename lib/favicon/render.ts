import type { Source } from "./source"

export type RenderOptions = {
  // 한 변 대비 여백 비율 (0 ~ 0.5)
  padding: number
  // 지정하면 정사각형 전체를 이 색으로 채운다. 없으면 투명
  background?: string
  // box: 정사각형 안에 맞춘다
  // circle: maskable 아이콘의 안전 영역(지름 80% 원) 안에 이미지의 대각선이 들어가도록 맞춘다
  fit?: "box" | "circle"
}

// maskable 아이콘에서 어떤 모양으로 잘려도 보이는 원의 지름 비율 (W3C 권장)
const MASKABLE_SAFE_ZONE = 0.8

export async function renderPng(
  source: Source,
  size: number,
  { padding, background, fit = "box" }: RenderOptions
): Promise<Blob> {
  const canvas = new OffscreenCanvas(size, size)
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas 2D is not supported in this browser.")

  if (background) {
    ctx.fillStyle = background
    ctx.fillRect(0, 0, size, size)
  }

  // 비율을 유지한 채 가능한 영역 안에 꼭 맞도록(contain) 크기를 정한다
  const area = size * (1 - padding * 2)
  let scale =
    fit === "circle"
      ? (area * MASKABLE_SAFE_ZONE) / Math.hypot(source.width, source.height)
      : Math.min(area / source.width, area / source.height)

  // 픽셀 아트를 5.625배처럼 정수가 아닌 배율로 키우면 칸마다 폭이 5px, 6px 로 들쭉날쭉해진다.
  // 정수 배율로 내리고 남는 공간은 여백으로 둔다. 줄여야 할 때(32칸 → 16px)는 평균을 내는 수밖에 없다
  const crisp = source.pixelated && scale >= 1
  if (crisp) scale = Math.floor(scale)

  const w = Math.max(1, Math.round(source.width * scale))
  const h = Math.max(1, Math.round(source.height * scale))

  ctx.imageSmoothingEnabled = !crisp
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(
    crisp ? source.image : downscale(source, w, h),
    Math.round((size - w) / 2),
    Math.round((size - h) / 2),
    w,
    h
  )

  return canvas.convertToBlob({ type: "image/png" })
}

// 큰 원본을 16px 처럼 아주 작게 한 번에 줄이면 픽셀을 건너뛰어 계단 현상이 생긴다.
// 목표 크기의 두 배 아래가 될 때까지 절반씩 줄여 가며 평균을 낸다
function downscale(
  source: Source,
  targetW: number,
  targetH: number
): CanvasImageSource {
  let current: CanvasImageSource = source.image
  let w = source.width
  let h = source.height

  while (w / 2 >= targetW && h / 2 >= targetH) {
    w = Math.max(1, Math.round(w / 2))
    h = Math.max(1, Math.round(h / 2))
    const step = new OffscreenCanvas(w, h)
    const ctx = step.getContext("2d")
    if (!ctx) break
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(current, 0, 0, w, h)
    current = step
  }

  return current
}
