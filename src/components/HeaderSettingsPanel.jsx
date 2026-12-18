import { useEffect, useState } from 'react'
import { ArrowLeft, Check, Palette, Pencil, Trash2 } from 'lucide-react'
import { themeColorAreas, withThemeColor } from '../lib/themeColors'

const themes = [
  { id: 'original', label: 'Varsayılan Mavi', color: '#98b9e9', preview: ['#152238', '#28456a'] },
  { id: 'blue', label: 'Lacivert', color: '#6b9bd6', preview: ['#161f2e', '#294061'] },
  { id: 'emerald', label: 'Orman', color: '#77a58a', preview: ['#16241d', '#324e3e'] },
  { id: 'violet', label: 'Mürdüm', color: '#9a8bbd', preview: ['#211d2a', '#453a57'] },
  { id: 'amber', label: 'Bronz', color: '#b79a67', preview: ['#251f16', '#54472f'] },
  { id: 'rose', label: 'Bordo', color: '#b1848d', preview: ['#281c24', '#583c48'] },
]

function RgbInputs({ color, onChange }) {
  const [emptyChannel, setEmptyChannel] = useState(null)
  const channels = [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16))

  function changeChannel(index, input) {
    if (input.value === '') {
      setEmptyChannel(index)
      return
    }
    const value = input.valueAsNumber
    if (!Number.isFinite(value)) return
    setEmptyChannel(null)
    const next = channels.map((channel, position) =>
      (position === index ? Math.max(0, Math.min(255, Math.round(value))) : channel).toString(16).padStart(2, '0')
    )
    onChange(`#${next.join('')}`)
  }

  return (
    <div className="rgb-channels">
      {['R', 'G', 'B'].map((label, index) => (
        <label key={label}>
          {label}
          <input type="number" min="0" max="255" inputMode="numeric" className="workspace-input"
            value={emptyChannel === index ? '' : channels[index]}
            onChange={(event) => changeChannel(index, event.currentTarget)}
            onBlur={() => setEmptyChannel(null)} />
        </label>
      ))}
    </div>
  )
}

export default function HeaderSettingsPanel({
  theme, colorMode, onChange, colors, savedThemes, onSaveTheme, onSelectSaved, onUseRgb, onColorChange, onBack,
  onUpdateTheme, onDeleteTheme, onPreviewTheme,
}) {
  const [customizing, setCustomizing] = useState(colorMode === 'rgb')
  const [areaId, setAreaId] = useState(themeColorAreas[0].id)
  const [themeName, setThemeName] = useState('')
  const [nameError, setNameError] = useState('')
  const [editing, setEditing] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const editorColors = editing?.colors ?? colors
  const area = themeColorAreas.find((item) => item.id === areaId) ?? themeColorAreas[0]
  const selectedTheme = themes.find((item) => item.id === (editing?.base ?? theme))
  const editorName = editing?.name ?? themeName
  const color = editorColors[area.id] || (area.id === 'accent' ? selectedTheme?.color : undefined) || area.defaultColor
  useEffect(() => { onPreviewTheme(editing) }, [editing, onPreviewTheme])
  useEffect(() => () => onPreviewTheme(null), [onPreviewTheme])

  function showThemes() {
    setEditing(null)
    setNameError('')
    setCustomizing(false)
  }

  function editTheme(item) {
    setEditing(item)
    setAreaId(themeColorAreas[0].id)
    setNameError('')
    setDeletingId(null)
    setCustomizing(true)
  }

  function changeColor(value) {
    if (editing) {
      setEditing((draft) => ({ ...draft, colors: withThemeColor(draft.colors, area.id, value) }))
    } else {
      onColorChange(area.id, value)
    }
  }

  function changeName(value) {
    setNameError('')
    if (editing) setEditing((draft) => ({ ...draft, name: value }))
    else setThemeName(value)
  }

  function saveTheme(event) {
    event.preventDefault()
    const error = editing ? onUpdateTheme(editing.id, editorName, editorColors) : onSaveTheme(editorName)
    setNameError(error)
    if (error) return
    if (!editing) setThemeName('')
    showThemes()
  }

  return (
    <section className="header-popover settings-popover" aria-label="Site ayarları">
      <header>
        <div><Palette className="h-4 w-4 workspace-accent" /><strong>{editing ? 'Temayı düzenle' : 'Site ayarları'}</strong></div>
        <button type="button" autoFocus onClick={onBack} aria-label="Hesap menüsüne dön"><ArrowLeft className="h-4 w-4" /></button>
      </header>
      {!editing && <div className="theme-mode">
        <button type="button" className="workspace-button workspace-button-small" aria-pressed={!customizing}
          onClick={showThemes}>Temalar</button>
        <button type="button" className="workspace-button workspace-button-small rgb-toggle" aria-pressed={customizing}
          onClick={() => { setEditing(null); setNameError(''); setCustomizing(true); onUseRgb() }}><span className="rgb-marker" aria-hidden="true" />RGB</button>
      </div>}
      {customizing ? (
        <div className="rgb-settings">
          <label htmlFor="theme-area">Rengi değiştirilecek alan</label>
          <select id="theme-area" className="workspace-input" value={area.id} onChange={(event) => setAreaId(event.target.value)}>
            {themeColorAreas.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
          <label className="rgb-picker">
            <input aria-label="Renk seç" type="color" value={color} onChange={(event) => changeColor(event.target.value)} />
            <span>{color.toUpperCase()}</span>
          </label>
          <RgbInputs key={area.id} color={color} onChange={changeColor} />
          <div className="rgb-footer">
            <span>Renkler bu tarayıcıda saklanır.</span>
            <button type="button" className="workspace-button workspace-button-small" disabled={!editorColors[area.id]}
              onClick={() => changeColor(null)}>Sıfırla</button>
          </div>
          <form className="rgb-save" noValidate onSubmit={saveTheme}>
            <label htmlFor="rgb-theme-name">Tema adı</label>
            <div>
              <input id="rgb-theme-name" className="workspace-input" required maxLength={40} value={editorName}
                onChange={(event) => changeName(event.target.value)} />
              <button className="workspace-button workspace-button-primary workspace-button-small" type="submit">Kaydet</button>
            </div>
            {nameError && <p role="alert">{nameError}</p>}
            {editing && <button type="button" className="workspace-button workspace-button-small rgb-cancel" onClick={showThemes}>Vazgeç</button>}
          </form>
        </div>
      ) : (<>
        <div className="theme-options">
          {themes.map((item) => {
            const active = colorMode === 'preset' && theme === item.id
            return (
              <button type="button" key={item.id} onClick={() => onChange(item.id)} aria-pressed={active}
                className={active ? 'is-selected' : ''}>
                <span className="theme-preview" aria-hidden="true">
                  {[...item.preview, item.color].map((swatch) => <i key={swatch} style={{ backgroundColor: swatch }} />)}
                </span>
                <span>{item.label}</span>
                {active && <Check className="h-4 w-4" />}
              </button>
            )
          })}
        </div>
        {savedThemes.length > 0 && (
          <section className="saved-themes" aria-label="Kayıtlı temalar">
            <h3>Kayıtlı temalar</h3>
            <div className="theme-options">
              {savedThemes.map((item) => {
                const active = colorMode === `saved:${item.id}`
                const base = themes.find((option) => option.id === item.base)
                const swatches = [item.colors.sidebar || base.preview[0], item.colors.cards || base.preview[1], item.colors.accent || base.color]
                return (
                  <div className="saved-theme-row" key={item.id}>
                    <button type="button" aria-pressed={active} className={active ? 'is-selected' : ''}
                      onClick={() => { setDeletingId(null); onSelectSaved(item) }}>
                      <span className="theme-preview" aria-hidden="true">
                        {swatches.map((swatch, index) => <i key={index} style={{ backgroundColor: swatch }} />)}
                      </span>
                      <span>{item.name}</span>
                      {active && <Check className="h-4 w-4" />}
                    </button>
                    <button type="button" className="saved-theme-action" aria-label={`${item.name} temasını düzenle`}
                      title="Düzenle" onClick={() => editTheme(item)}><Pencil aria-hidden="true" /></button>
                    <button type="button" className="saved-theme-action saved-theme-delete" aria-label={`${item.name} temasını sil`}
                      title="Sil" aria-expanded={deletingId === item.id}
                      onClick={() => setDeletingId(deletingId === item.id ? null : item.id)}><Trash2 aria-hidden="true" /></button>
                    {deletingId === item.id && (
                      <div className="saved-theme-confirm" role="group" aria-label="Tema silme onayı">
                        <p>“{item.name}” silinsin?</p>
                        <button type="button" autoFocus onClick={() => setDeletingId(null)}>Vazgeç</button>
                        <button type="button" className="saved-theme-delete"
                          onClick={() => { onDeleteTheme(item.id); setDeletingId(null) }}>Sil</button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )}
      </>)}
    </section>
  )
}
