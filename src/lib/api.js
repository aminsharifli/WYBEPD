const API = '/api'
export function setApiToken(token) { if (token) localStorage.setItem('wybe-token', token); else localStorage.removeItem('wybe-token') }
export async function apiRequest(path, options = {}) {
  const token = localStorage.getItem('wybe-token')
  let response
  try {
    response = await fetch(`${API}${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers } })
  } catch {
    throw new Error('API sunucusuna bağlanılamadı. Backend’in çalıştığından emin olun.')
  }
  const contentType = response.headers.get('content-type') || ''
  const payload = contentType.includes('application/json') ? await response.json().catch(() => ({})) : null
  if (!response.ok) {
    let message = payload?.error
    if (response.status === 404 && !payload) message = 'API sunucusu bu adreste bulunamadı. Backend çalışmıyor veya alan adında /api yönlendirmesi eksik.'
    else if (!message) message = ({ 400: 'Gönderilen bilgiler geçersiz.', 401: 'Ad, soyad veya şifre yanlış.', 403: 'Bu işlem için yetkiniz yok.', 404: 'İstenen kayıt bulunamadı.', 413: 'İstek izin verilen boyutu aşıyor.', 429: 'Çok fazla istek gönderildi. Biraz sonra tekrar deneyin.' })[response.status] || `Sunucu hatası (${response.status}).`
    const error = new Error(message)
    error.status = response.status
    throw error
  }
  if (!contentType.includes('application/json')) throw new Error('API yanıtı geçersiz. Backend veya /api yönlendirmesini kontrol edin.')
  return response.status === 204 ? null : payload
}
