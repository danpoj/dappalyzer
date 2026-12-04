// PNG 여러 장을 하나의 .ico 로 묶는다.
// Windows Vista 이후 ICO 는 PNG 를 그대로 담을 수 있어 BMP 로 바꿀 필요가 없다
// 구조: ICONDIR(6바이트) + ICONDIRENTRY(16바이트 × n) + 이미지 데이터

export function encodeIco(
  images: { size: number; data: Uint8Array }[]
): Uint8Array {
  const headerSize = 6 + 16 * images.length
  const total = images.reduce((n, img) => n + img.data.length, headerSize)
  const out = new Uint8Array(total)
  const view = new DataView(out.buffer)

  view.setUint16(0, 0, true) // reserved
  view.setUint16(2, 1, true) // 1 = icon (2 는 cursor)
  view.setUint16(4, images.length, true)

  let offset = headerSize
  images.forEach(({ size, data }, i) => {
    const entry = 6 + i * 16
    // 256px 이상은 0 으로 적는 것이 규칙이다
    view.setUint8(entry, size >= 256 ? 0 : size) // width
    view.setUint8(entry + 1, size >= 256 ? 0 : size) // height
    view.setUint8(entry + 2, 0) // palette 색 수 (사용 안 함)
    view.setUint8(entry + 3, 0) // reserved
    view.setUint16(entry + 4, 1, true) // color planes
    view.setUint16(entry + 6, 32, true) // bits per pixel
    view.setUint32(entry + 8, data.length, true)
    view.setUint32(entry + 12, offset, true)
    out.set(data, offset)
    offset += data.length
  })

  return out
}
