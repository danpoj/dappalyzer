import { toCanvas, toSvg, type Pixels } from "./pixels"

// 업로드한 파일이나 픽셀 에디터의 그림을 캔버스에 그릴 수 있는 이미지로 바꾼다 (브라우저 전용)

export type Source = {
  image: CanvasImageSource
  width: number
  height: number
  // SVG 원본. 있으면 favicon.svg / app/icon.svg 로 그대로 내보낸다
  svg?: string
  fileName: string
  // 픽셀 아트: 보간 없이 정수 배율로만 키워 경계를 선명하게 유지한다
  pixelated?: boolean
}

export function sourceFromPixels(pixels: Pixels, size: number): Source {
  return {
    image: toCanvas(pixels, size),
    width: size,
    height: size,
    svg: toSvg(pixels, size),
    fileName: `pixel-art-${size}.svg`,
    pixelated: true,
  }
}

export const ACCEPTED_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/svg+xml",
]

// 래스터화할 때 쓰는 SVG 기준 크기. 가장 큰 출력(512px)의 두 배
const SVG_RASTER_SIZE = 1024

export async function loadSource(file: File): Promise<Source> {
  const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(file.name)

  if (isSvg) {
    const svg = await file.text()
    const { markup, width, height } = withExplicitSize(svg)
    const image = await loadImage(new Blob([markup], { type: "image/svg+xml" }))
    return { image, width, height, svg, fileName: file.name }
  }

  const image = await loadImage(file)
  if (!image.naturalWidth || !image.naturalHeight) {
    throw new Error("Could not read the image dimensions.")
  }
  return {
    image,
    width: image.naturalWidth,
    height: image.naturalHeight,
    fileName: file.name,
  }
}

async function loadImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } catch {
    throw new Error("This file could not be decoded as an image.")
  } finally {
    // decode() 가 끝나면 픽셀은 이미 메모리에 있으므로 URL 을 바로 해제해도 된다
    URL.revokeObjectURL(url)
  }
}

// width/height 가 없는 SVG 는 브라우저마다 크기를 다르게(또는 0 으로) 잡아 캔버스에 그려지지 않는다.
// viewBox 비율을 유지한 채 명시적인 크기를 넣어 준다
function withExplicitSize(svg: string) {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml")
  const root = doc.documentElement
  if (root.nodeName !== "svg" || doc.querySelector("parsererror")) {
    throw new Error("This SVG file could not be parsed.")
  }

  const viewBox = root
    .getAttribute("viewBox")
    ?.split(/[\s,]+/)
    .map(Number)
  let ratio = 1
  if (viewBox?.length === 4 && viewBox[2] > 0 && viewBox[3] > 0) {
    ratio = viewBox[2] / viewBox[3]
  } else {
    const w = parseFloat(root.getAttribute("width") ?? "")
    const h = parseFloat(root.getAttribute("height") ?? "")
    if (w > 0 && h > 0) {
      ratio = w / h
      // viewBox 가 없으면 크기를 바꿀 때 내용이 따라 늘어나지 않으므로 원래 크기로 만들어 준다
      root.setAttribute("viewBox", `0 0 ${w} ${h}`)
    }
  }

  const width = ratio >= 1 ? SVG_RASTER_SIZE : SVG_RASTER_SIZE * ratio
  const height = ratio >= 1 ? SVG_RASTER_SIZE / ratio : SVG_RASTER_SIZE
  root.setAttribute("width", String(width))
  root.setAttribute("height", String(height))

  return {
    markup: new XMLSerializer().serializeToString(doc),
    width,
    height,
  }
}
