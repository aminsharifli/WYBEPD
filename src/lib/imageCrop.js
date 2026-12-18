const marker = /([#&])wybe-crop=([0-9.,]+)$/

export function splitImageCrop(value = '') {
  if (typeof value !== 'string') return { src: '' }
  const match = value.match(marker)
  if (!match) return { src: value }
  const [x, y, width, height, outputWidth, outputHeight] = match[2].split(',').map(Number)
  if (!(x >= 0 && y >= 0 && width > 0 && height > 0 && x + width <= 1.00001 && y + height <= 1.00001 &&
    Number.isInteger(outputWidth) && Number.isInteger(outputHeight) && outputWidth >= 32 && outputHeight >= 32 &&
    outputWidth <= 4096 && outputHeight <= 4096)) return { src: value }
  return { src: value.slice(0, match.index), crop: { x, y, width, height, outputWidth, outputHeight } }
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

export function initialCrop(image, output, previous) {
  const ratio = output.width / output.height
  const previousWidth = previous ? previous.width * image.width : image.width
  const previousHeight = previous ? previous.height * image.height : image.height
  const width = Math.min(previousWidth, previousHeight * ratio)
  const height = width / ratio
  const centerX = previous ? (previous.x + previous.width / 2) * image.width : image.width / 2
  const centerY = previous ? (previous.y + previous.height / 2) * image.height : image.height / 2
  return { width, height, x: clamp(centerX - width / 2, 0, image.width - width), y: clamp(centerY - height / 2, 0, image.height - height) }
}

export function moveCrop(image, rect, dx, dy) {
  return {
    ...rect,
    x: clamp(rect.x + dx, 0, image.width - rect.width),
    y: clamp(rect.y + dy, 0, image.height - rect.height),
  }
}

export function resizeCrop(image, rect, corner, dx, dy) {
  const left = corner.endsWith('w')
  const top = corner.startsWith('n')
  const anchorX = left ? rect.x + rect.width : rect.x
  const anchorY = top ? rect.y + rect.height : rect.y
  const ratio = rect.width / rect.height
  const maxWidth = Math.min(left ? anchorX : image.width - anchorX, (top ? anchorY : image.height - anchorY) * ratio)
  const alongX = left ? -dx : dx
  const alongY = top ? -dy : dy
  const widthChange = (alongX + alongY / ratio) / (1 + 1 / (ratio * ratio))
  const width = clamp(rect.width + widthChange, Math.min(maxWidth, rect.width, 24), maxWidth)
  const height = width / ratio
  return { width, height, x: left ? anchorX - width : anchorX, y: top ? anchorY - height : anchorY }
}

export function cropFromSelection(image, rect, output) {
  return {
    x: rect.x / image.width, y: rect.y / image.height,
    width: rect.width / image.width, height: rect.height / image.height,
    outputWidth: output.width, outputHeight: output.height,
  }
}

export function croppedImageLink(src, crop) {
  const { x, y, width, height, outputWidth, outputHeight } = crop
  const values = [x.toFixed(6), y.toFixed(6), width.toFixed(6), height.toFixed(6), outputWidth, outputHeight]
  return src + (src.includes('#') ? '&' : '#') + 'wybe-crop=' + values.join(',')
}
