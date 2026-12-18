import { useEffect, useRef, useState } from 'react'
import { FileText, Search } from 'lucide-react'

const normalize = (value) => String(value || '').normalize('NFC').toLocaleLowerCase('tr-TR')

export default function DashboardSearch({ pages, files, onNavigate, onOpenFile }) {
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const searchInput = useRef(null)
  const term = normalize(query.trim())
  const matches = term ? [
    ...pages.filter(([, , label]) => normalize(label).includes(term))
      .map(([id, icon, label]) => ({ id, icon, label, open: () => onNavigate(id) })),
    ...files.filter((file) => [file.caseId, file.title, file.documentType, file.officerName]
      .some((value) => normalize(value).includes(term)))
      .map((file) => ({
        id: `case-${file.id}`,
        icon: FileText,
        label: [file.caseId, file.title || file.documentType].filter(Boolean).join(' · '),
        open: () => onOpenFile(file),
      })),
  ].slice(0, 7) : []

  useEffect(() => {
    function focusSearch(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInput.current?.focus()
      }
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [])

  function select(result) {
    if (!result) return
    setQuery('')
    setFocused(false)
    result.open()
  }

  return (
    <form className="dashboard-search" role="search" onSubmit={(event) => { event.preventDefault(); select(matches[0]) }}
      onFocus={() => setFocused(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }}
      onKeyDown={(event) => { if (event.key === 'Escape' && focused && term) { event.preventDefault(); setFocused(false); searchInput.current?.focus() } }}>
      <label className="dashboard-search-field">
        <Search aria-hidden="true" />
        <input ref={searchInput} type="search" value={query} onChange={(event) => { setQuery(event.target.value); setFocused(true) }}
          placeholder="Sitede ara…" aria-label="Sitede ara" autoComplete="off" />
        <kbd aria-hidden="true">Ctrl K</kbd>
      </label>
      {focused && term && <div className="dashboard-search-results">
        {matches.length ? matches.map((result) => {
          const Icon = result.icon
          return <button type="button" key={result.id} onClick={() => select(result)}><Icon aria-hidden="true" /><span>{result.label}</span></button>
        }) : <p role="status">Sonuç bulunamadı.</p>}
      </div>}
    </form>
  )
}
