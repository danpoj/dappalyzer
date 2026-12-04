// 픽셀 에디터의 데이터 모델과 순수 함수들.
// 그림은 길이 size×size 인 배열이고, 칸마다 "#rrggbb" 색 또는 null(투명)을 담는다

export type Pixel = string | null
export type Pixels = Pixel[]

export const GRID_SIZES = [16, 32] as const
export type GridSize = (typeof GRID_SIZES)[number]

export const blank = (size: number): Pixels => Array(size * size).fill(null)

export const isBlank = (pixels: Pixels) => pixels.every((p) => p === null)

// 브레젠험 직선: 포인터를 빠르게 움직여 칸을 건너뛰어도 끊기지 않게 사이 칸을 채운다
export function line(
  x0: number,
  y0: number,
  x1: number,
  y1: number
): [number, number][] {
  const points: [number, number][] = []
  const dx = Math.abs(x1 - x0)
  const dy = -Math.abs(y1 - y0)
  const sx = x0 < x1 ? 1 : -1
  const sy = y0 < y1 ? 1 : -1
  let err = dx + dy
  let x = x0
  let y = y0

  while (true) {
    points.push([x, y])
    if (x === x1 && y === y1) break
    const e2 = 2 * err
    if (e2 >= dy) {
      err += dy
      x += sx
    }
    if (e2 <= dx) {
      err += dx
      y += sy
    }
  }
  return points
}

// 같은 색으로 이어진 영역(상하좌우)을 모두 칠한다
export function floodFill(
  pixels: Pixels,
  size: number,
  start: number,
  color: Pixel
): Pixels {
  const target = pixels[start]
  if (target === color) return pixels

  const next = [...pixels]
  const stack = [start]
  while (stack.length) {
    const i = stack.pop()!
    if (next[i] !== target) continue
    next[i] = color
    const x = i % size
    if (x > 0) stack.push(i - 1)
    if (x < size - 1) stack.push(i + 1)
    if (i >= size) stack.push(i - size)
    if (i < size * (size - 1)) stack.push(i + size)
  }
  return next
}

// 격자 크기를 바꿀 때 그림을 최근접 이웃으로 늘리거나 줄인다 (16→32 은 한 칸이 2×2 가 된다)
export function resample(pixels: Pixels, from: number, to: number): Pixels {
  if (from === to) return pixels
  return Array.from({ length: to * to }, (_, i) => {
    const x = Math.floor(((i % to) * from) / to)
    const y = Math.floor((Math.floor(i / to) * from) / to)
    return pixels[y * from + x]
  })
}

export function paintToContext(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  pixels: Pixels,
  size: number
) {
  const data = new ImageData(size, size)
  pixels.forEach((p, i) => {
    if (!p) return
    const n = parseInt(p.slice(1), 16)
    data.data[i * 4] = n >> 16
    data.data[i * 4 + 1] = (n >> 8) & 0xff
    data.data[i * 4 + 2] = n & 0xff
    data.data[i * 4 + 3] = 255
  })
  ctx.putImageData(data, 0, 0)
}

export function toCanvas(pixels: Pixels, size: number): OffscreenCanvas {
  const canvas = new OffscreenCanvas(size, size)
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas 2D is not supported in this browser.")
  paintToContext(ctx, pixels, size)
  return canvas
}

// 같은 줄에서 이어지는 같은 색 칸을 하나의 <rect> 로 합친다.
// crispEdges 라 어떤 크기로 키워도 경계가 흐려지지 않는다
export function toSvg(pixels: Pixels, size: number): string {
  const rects: string[] = []
  for (let y = 0; y < size; y++) {
    let x = 0
    while (x < size) {
      const color = pixels[y * size + x]
      let run = 1
      while (x + run < size && pixels[y * size + x + run] === color) run++
      if (color) {
        rects.push(
          `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${color}"/>`
        )
      }
      x += run
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">\n${rects.join("\n")}\n</svg>\n`
}
