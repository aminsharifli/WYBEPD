export const themeColorAreas = [
  { id: 'accent', label: 'Vurgular ve simgeler', defaultColor: '#98b9e9' },
  { id: 'page', label: 'Sayfa arka planı', defaultColor: '#0b111b' },
  { id: 'sidebar', label: 'Sol menü', defaultColor: '#0e1520' },
  { id: 'header', label: 'Üst çubuk', defaultColor: '#0b111b' },
  { id: 'cards', label: 'Kartlar', defaultColor: '#849dbe' },
  { id: 'buttons', label: 'Birincil düğmeler', defaultColor: '#304565' },
]

const siteAreas = new Set(themeColorAreas.map(({ id }) => id))
const presets = new Set(['original', 'blue', 'emerald', 'violet', 'amber', 'rose'])
const storageKey = 'pd-site-colors'
const modeKey = 'pd-site-color-mode'
const savedThemesKey = 'pd-saved-color-themes'

function validColors(saved) {
  return Object.fromEntries(Object.entries(saved ?? {}).filter(([id, color]) =>
    siteAreas.has(id) && typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)
  ))
}

export function normalizeThemeName(name) {
  return name.trim().normalize('NFC').toLocaleLowerCase('tr-TR')
}

export function readPresetTheme() {
  try {
    const theme = localStorage.getItem('pd-site-theme')
    if (presets.has(theme)) return theme
  } catch {}
  return 'original'
}

export function readThemeColors() {
  try { return validColors(JSON.parse(localStorage.getItem(storageKey))) } catch { return {} }
}

export function readThemeColorMode() {
  try {
    const saved = localStorage.getItem(modeKey)
    if (saved === 'preset' || saved === 'rgb' || saved?.startsWith('saved:')) return saved
  } catch {}
  return 'preset'
}

export function readSavedThemes() {
  try {
    const saved = JSON.parse(localStorage.getItem(savedThemesKey))
    if (!Array.isArray(saved)) return []
    const ids = new Set()
    const names = new Set()
    return saved.flatMap((item) => {
      if (typeof item?.id !== 'string' || !item.id || typeof item.name !== 'string' || !presets.has(item.base)) return []
      const name = item.name.trim().normalize('NFC')
      const key = normalizeThemeName(name)
      if (!key || name.length > 40 || ids.has(item.id) || names.has(key)) return []
      ids.add(item.id)
      names.add(key)
      return [{ id: item.id, name, base: item.base, colors: validColors(item.colors) }]
    })
  } catch {
    return []
  }
}

export function saveNamedThemes(themes) {
  try { localStorage.setItem(savedThemesKey, JSON.stringify(themes)) } catch {}
}

export function withThemeColor(colors, area, color) {
  if (color) return { ...colors, [area]: color }
  const next = { ...colors }
  delete next[area]
  return next
}

export function saveThemeColors(colors, mode) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(colors))
    localStorage.setItem(modeKey, mode)
  } catch {}
}

function readableAccent(color) {
  const channels = [1, 3, 5].map((index) => Number.parseInt(color.slice(index, index + 2), 16) / 255)
  const linear = channels.map((channel) => (
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  ))
  const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
  if (luminance >= 0.45) return color
  const weight = (0.45 - luminance) / (1 - luminance)
  return `color-mix(in srgb-linear,${color},white ${weight * 100}%)`
}

export function themeColorStyle(colors) {
  return Object.fromEntries(themeColorAreas
    .filter(({ id }) => colors[id])
    .map(({ id }) => [`--rgb-${id}`, id === 'accent' ? readableAccent(colors[id]) : colors[id]]))
}
