export const maxProfileImageUrlLength = 2048

export function normalizeProfileImageUrl(value: string) {
  const input = value.trim()
  if (!input) return ''
  if (input.length > maxProfileImageUrlLength || !/^https?:\/\//i.test(input)) return null
  try {
    const url = new URL(input)
    if (url.username || url.password || url.href.length > maxProfileImageUrlLength) return null
    return url.href
  } catch {
    return null
  }
}

export function checkProfileImageUrl(url: string, signal: AbortSignal) {
  return new Promise<{ width: number, height: number }>((resolve, reject) => {
    if (signal.aborted) { reject(signal.reason); return }
    const image = new Image()
    image.referrerPolicy = 'no-referrer'
    const timeout = window.setTimeout(() => finish(new Error('Görsel zamanında yüklenemedi. Başka bir doğrudan görsel bağlantısı deneyin.')), 10_000)
    const abort = () => finish(signal.reason)

    function finish(error?: unknown) {
      window.clearTimeout(timeout)
      signal.removeEventListener('abort', abort)
      image.onload = null
      image.onerror = null
      if (error) {
        image.removeAttribute('src')
        reject(error)
      } else {
        resolve({ width: image.naturalWidth, height: image.naturalHeight })
      }
    }

    image.onload = () => finish()
    image.onerror = () => finish(new Error('Görsel bu bağlantıdan yüklenemedi. Doğrudan bir görsel bağlantısı girin.'))
    signal.addEventListener('abort', abort, { once: true })
    image.src = url
  })
}
