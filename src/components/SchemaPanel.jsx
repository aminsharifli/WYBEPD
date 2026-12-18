import { useMemo, useState } from 'react'
import { useRecordCards } from '../lib/useRecordCards'
import { defaultRankShade, rankOrder } from '../lib/schemaRanks'
import { BadgeCheck, Building2, Pencil, Plus, RefreshCw, Search, Shield, Trash2, X } from 'lucide-react'
import PersonAvatar from './PersonAvatar'

const inputClass = 'workspace-input w-full py-2.5 pr-3 text-sm'
const normalizeName = (name) => String(name ?? '').trim().normalize('NFC').toLocaleLowerCase('tr-TR')
const BADGE_RULES = {
  'Polis Şefi': { min: 101, max: 101 }, 'Polis Şefi Yardımcısı': { min: 102, max: 102 },
  Binbaşı: { min: 201, max: 299 }, Yüzbaşı: { min: 301, max: 399 },
  'Kıdemli Teğmen': { min: 401, max: 450 }, Teğmen: { min: 451, max: 499 },
  'Kıdemli Çavuş': { min: 501, max: 599 }, Çavuş: { min: 601, max: 699 },
  'Memur Şefi': { min: 701, max: 799 }, 'Kıdemli Memur III': { min: 801, max: 899 },
  'Memur II': { min: 901, max: 999 }, 'Memur I': { min: 1001, max: 1099 }, Cadet: { min: 1101, max: 1199 },
  'Çaylak Dedektif': { min: 10, max: 15 }, Dedektif: { min: 5, max: 10 }, 'Kıdemli Dedektif': { min: 1, max: 5 },
  'Dedektiv I': { min: 10, max: 15 }, 'Dedektiv II': { min: 5, max: 10 }, 'Dedektiv III': { min: 1, max: 5 },
}

function badgeDigits(value) {
  const normalized = String(value || '').trim().replace(/^D\s*[-–]?\s*/i, '')
  return /^\d+$/.test(normalized) ? normalized : ''
}

function getRankTone(rank) {
  if (rank === 'Polis Şefi') return { badge: 'border border-amber-300/20 bg-amber-300/10 text-amber-100', level: 'Üst yönetim' }
  if (rank === 'Polis Şefi Yardımcısı') return { badge: 'border border-violet-300/20 bg-violet-300/10 text-violet-100', level: 'Üst yönetim' }
  if (['Binbaşı', 'Yüzbaşı', 'Kıdemli Teğmen', 'Teğmen'].includes(rank)) return { badge: 'workspace-inset workspace-accent', level: 'Komuta kadrosu' }
  return { badge: 'workspace-inset', level: '' }
}

export default function SchemaPanel({ schema, loading, error, onRefresh, onAdd, onUpdate, onDelete, onOpenProfile, users, currentUser, isAdmin }) {
  const showCards = useRecordCards()
  const [open, setOpen] = useState(false)
  const [editingMember, setEditingMember] = useState(null)
  const [rank, setRank] = useState('')
  const [userName, setUserName] = useState('')
  const [badgeNumber, setBadgeNumber] = useState('')
  const [unit, setUnit] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [deletingId, setDeletingId] = useState(null)
  const [search, setSearch] = useState('')

  const availableUsers = useMemo(() => {
    const assigned = new Set((schema?.roster || []).map((item) => normalizeName(item.user_name)))
    return users.map((item) => ({ ...item, displayName: `${item.firstName || ''} ${item.lastName || ''}`.trim() })).filter((item) => item.displayName && !assigned.has(normalizeName(item.displayName)))
  }, [schema, users])
  const ranks = useMemo(() => schema?.ranks || [], [schema])
  const sortedRoster = useMemo(() => [...(schema?.roster || [])].sort((a, b) => {
    const aIndex = rankOrder.indexOf(a.rank), bIndex = rankOrder.indexOf(b.rank)
    const rankDiff = (aIndex < 0 ? rankOrder.length : aIndex) - (bIndex < 0 ? rankOrder.length : bIndex)
    if (rankDiff) return rankDiff
    return String(a.user_name || '').localeCompare(String(b.user_name || ''), 'tr-TR')
  }), [schema])
  const visibleRoster = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('tr-TR')
    return sortedRoster.filter((member) => !term || [member.rank, member.user_name, member.badge_number, member.unit].some((value) => String(value || '').toLocaleLowerCase('tr-TR').includes(term)))
  }, [sortedRoster, search])
  const badgeRule = BADGE_RULES[rank]
  const isDetective = ['Çaylak Dedektif', 'Dedektif', 'Kıdemli Dedektif', 'Dedektiv I', 'Dedektiv II', 'Dedektiv III'].includes(rank)

  const closeForm = () => { setOpen(false); setEditingMember(null); setRank(''); setUserName(''); setBadgeNumber(''); setUnit(''); setFormError('') }
  const beginEdit = (member) => { setEditingMember(member); setRank(member.rank || ''); setUserName(member.user_name || ''); setBadgeNumber(badgeDigits(member.badge_number)); setUnit(member.unit || ''); setFormError(''); setOpen(true) }

  const submit = async (event) => {
    event.preventDefault(); setFormError('')
    const enteredDigits = badgeDigits(badgeNumber), numericBadge = Number(enteredDigits)
    if (!enteredDigits || !badgeRule || numericBadge < badgeRule.min || numericBadge > badgeRule.max) {
      setFormError(badgeRule ? `Bu rütbe için rozet numarası ${badgeRule.min}${badgeRule.max !== badgeRule.min ? `–${badgeRule.max}` : ''} aralığında olmalıdır.` : 'Önce rütbe seçin.')
      return
    }
    const digits = String(numericBadge)
    const badgeCode = `${isDetective ? 'D-' : ''}${digits}`
    if ((schema?.roster || []).some((item) => String(item.id) !== String(editingMember?.id) && String(item.badge_number || '').replace(/^D\s*[-–]?\s*/i, '') === digits && /^D\s*[-–]?\s*/i.test(String(item.badge_number || '')) === isDetective)) { setFormError('Bu rozet numarası başka bir personel tarafından kullanılıyor.'); return }
    setSaving(true)
    try {
      const changes = { rank, user_name: userName, badge_number: badgeCode, unit: unit || null }
      if (editingMember) await onUpdate(editingMember.id, changes)
      else await onAdd(changes)
      closeForm()
    } catch (cause) { setFormError(cause.message || (editingMember ? 'Personel güncellenemedi.' : 'Personel eklenemedi.')) }
    finally { setSaving(false) }
  }

  const deleteMember = async (member) => {
    if (!window.confirm(`${member.user_name} şemadan kaldırılsın mı?`)) return
    setDeleteError(''); setDeletingId(member.id)
    try { await onDelete(member.id) }
    catch (cause) { setDeleteError(cause.message || 'Personel kaldırılamadı.') }
    finally { setDeletingId(null) }
  }


  const rosterEntries = visibleRoster.map((member) => {
    const displayName = normalizeName(member.user_name)
    const memberUser = displayName && users.find((item) =>
      normalizeName(`${item.firstName || ''} ${item.lastName || ''}`) === displayName
    )
    return {
      member,
      rankShade: defaultRankShade(member.rank),
      avatar: memberUser?.logoUrl,
      userId: memberUser?.id ?? `roster-${member.id}`,
      isCurrentUser: Boolean(memberUser && String(memberUser.id) === String(currentUser?.id)),
    }
  })

  function renderName({ member, userId, isCurrentUser, avatar }) {
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <button type="button" onClick={() => onOpenProfile(userId, member.user_name)}
          className="workspace-member-name workspace-accent inline-flex min-w-0 items-center gap-2 text-left font-semibold hover:underline">
          <PersonAvatar src={avatar} className="h-8 w-8" /><span>{member.user_name}</span>
        </button>
        {isCurrentUser && <span className="workspace-inset workspace-accent px-2 py-0.5 text-[10px] font-semibold">Siz</span>}
      </div>
    )
  }

  function renderRank(member) {
    const tone = getRankTone(member.rank)
    return (
      <div>
        <span className={`inline-flex rounded-md px-2 py-1 text-xs font-bold ${tone.badge}`}>{member.rank || '—'}</span>
        {tone.level && <span className="mt-1 block text-xs text-slate-400">{tone.level}</span>}
      </div>
    )
  }

  function renderActions(member) {
    return (
      <div className="schema-actions">
        <button type="button" onClick={() => beginEdit(member)} aria-label="Personel bilgilerini düzenle" title="Personel bilgilerini düzenle"
          className="rounded-lg p-2 text-slate-400 transition hover:bg-sky-950/60 hover:text-sky-300">
          <Pencil className="h-4 w-4" />{showCards && 'Düzenle'}
        </button>
        <button type="button" onClick={() => deleteMember(member)} disabled={deletingId === member.id}
          aria-label={`${member.user_name} kişisini sil`} title="Personeli sil"
          className="rounded-lg p-2 text-slate-400 transition hover:bg-red-950/60 hover:text-red-300 disabled:opacity-50">
          <Trash2 className="h-4 w-4" />{showCards && 'Sil'}
        </button>
      </div>
    )
  }
  return <main className="workspace-page schema-page">
    <header className="workspace-card workspace-header"><div><h1 className="workspace-title">Şema</h1><p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">LSPD personelinin rütbe, rozet numarası ve birim bilgileri.</p></div><div className="flex flex-wrap gap-2"><button onClick={onRefresh} disabled={loading} className="workspace-button"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Yenile</button>{isAdmin && <button onClick={() => { setEditingMember(null); setRank(''); setUserName(''); setBadgeNumber(''); setUnit(''); setOpen(true); setFormError('') }} className="workspace-button workspace-button-primary"><Plus className="h-4 w-4" /> Personel ekle</button>}</div></header>
    {open && isAdmin && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm() }}><section role="dialog" aria-modal="true" aria-labelledby="add-personnel-title" className="workspace-dialog my-auto w-full max-w-lg p-5 sm:p-6"><div className="mb-5 flex items-start justify-between"><div><h3 id="add-personnel-title" className="text-xl font-bold text-white">{editingMember ? 'Personel bilgilerini düzenle' : 'Şemaya personel ekle'}</h3><p className="mt-1 text-sm text-slate-400">Rütbe, rozet numarası ve birim bilgilerini belirleyin.</p></div><button type="button" onClick={closeForm} aria-label="Pencereyi kapat" className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"><X className="h-5 w-5" /></button></div><form onSubmit={submit} className="space-y-4"><label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-300">Rütbe</span><select required value={rank} onChange={(event) => setRank(event.target.value)} className={inputClass + ' pl-3'}><option value="">Rütbe seçin</option>{ranks.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select></label><label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-300">İsim</span><select required value={userName} onChange={(event) => setUserName(event.target.value)} disabled={Boolean(editingMember)} className={inputClass + ' pl-3'}><option value="">Kullanıcı seçin</option>{editingMember && <option value={editingMember.user_name}>{editingMember.user_name}</option>}{availableUsers.map((item) => <option key={item.id} value={item.displayName}>{item.displayName}</option>)}</select>{!editingMember && !availableUsers.length && <span className="mt-1 block text-xs text-amber-300">Şemaya eklenebilecek yeni kullanıcı yok.</span>}</label><label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-300">Rozet numarası <span className="text-slate-500">({badgeRule ? `${badgeRule.min}${badgeRule.max !== badgeRule.min ? `–${badgeRule.max}` : ''}` : 'önce rütbe seçin'})</span></span><input required inputMode="numeric" value={badgeNumber} onChange={(event) => setBadgeNumber(event.target.value)} placeholder={badgeRule ? `${badgeRule.min}${badgeRule.max !== badgeRule.min ? `–${badgeRule.max}` : ''}` : 'Önce rütbe seçin'} disabled={!badgeRule} className={inputClass + ' pl-3'} /></label><label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-300">Birim</span><select value={unit} onChange={(event) => setUnit(event.target.value)} className={inputClass + ' pl-3'}><option value="">Birim yok</option>{(schema?.units || []).map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select>{isDetective && <span className="mt-1 block text-xs text-sky-300">Rozet numarası D- önekiyle kaydedilecek.</span>}</label>{formError && <p role="alert" className="rounded-lg border border-red-900 bg-red-950/40 p-3 text-sm text-red-300">{formError}</p>}<div className="flex justify-end gap-2 border-t border-slate-800 pt-4"><button type="button" onClick={closeForm} className="workspace-button">İptal</button><button type="submit" disabled={saving || (!editingMember && !availableUsers.length)} className="workspace-button workspace-button-primary">{saving ? (editingMember ? 'Kaydediliyor…' : 'Ekleniyor…') : <><Plus className="h-4 w-4" />{editingMember ? 'Değişiklikleri kaydet' : 'Personel ekle'}</>}</button></div></form></section></div>}
    {schema && <div className="schema-totals mb-4 grid grid-cols-3 gap-2 sm:mb-6 sm:gap-3"><div className="workspace-card p-3 sm:p-4"><p className="text-xs text-slate-400 sm:text-sm">Personel sayısı</p><p className="mt-1 text-2xl font-semibold tabular-nums">{schema.roster.length}</p></div><div className="workspace-card p-3 sm:p-4"><p className="text-xs text-slate-400 sm:text-sm">Rütbeler</p><p className="mt-1 text-2xl font-semibold tabular-nums">{ranks.length}</p></div><div className="workspace-card p-3 sm:p-4"><p className="text-xs text-slate-400 sm:text-sm">Birimler</p><p className="mt-1 text-2xl font-semibold tabular-nums">{schema.units.length}</p></div></div>}
    <div className="workspace-card workspace-toolbar flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><h3 className="text-lg font-bold text-white">Personel listesi</h3><p className="mt-1 text-xs text-slate-500">Rütbeye göre sıralanır · İsimlere tıklayarak profili açın</p></div><label className="relative block w-full sm:max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" /><input aria-label="Personel ara" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Ad, rütbe, rozet veya birim ara…" className={`${inputClass} pl-9`} /></label></div>
    {error && <div className="mb-4 rounded-lg border border-red-900 bg-red-950/40 p-4 text-sm text-red-300">{error}</div>}{deleteError && <div className="mb-4 rounded-lg border border-red-900 bg-red-950/40 p-4 text-sm text-red-300">{deleteError}</div>}
    {loading && !schema ? (
      <div className="workspace-card p-12 text-center text-slate-400">Şema yükleniyor…</div>
    ) : schema && (
      !rosterEntries.length ? (
        <div className="workspace-card px-6 py-12 text-center">
          <Shield className="mx-auto h-8 w-8 text-slate-500" />
          <p className="mt-3 font-semibold text-slate-200">{search ? 'Aramayla eşleşen personel bulunamadı' : 'Şemada henüz personel yok'}</p>
          <p className="mt-1 text-sm text-slate-400">{search ? 'Başka bir ad, rütbe veya birim arayın.' : 'Yönetici personel eklediğinde burada görünecek.'}</p>
        </div>
      ) : showCards ? (
        <ul className="workspace-records" aria-label="Personel şeması">
          {rosterEntries.map((entry) => {
            const { member } = entry
            return (
              <li className="workspace-card workspace-record schema-rank-card" key={member.id} style={{ '--rank-shade': entry.rankShade }}>
                {renderName(entry)}
                <div className="workspace-record-rank">{renderRank(member)}</div>
                <dl className="workspace-record-details">
                  <div><dt>Rozet numarası</dt><dd className="font-mono">{member.badge_number || '—'}</dd></div>
                  <div><dt>Birim</dt><dd>{member.unit || '—'}</dd></div>
                </dl>
                {isAdmin && renderActions(member)}
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="workspace-card workspace-table schema-table-shell">
          <div className="workspace-table-scroll" tabIndex={0} role="region" aria-label="Personel şeması">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="text-xs">
                <tr>
                  {['Rütbe', 'İsim', 'Rozet numarası', 'Birim'].map((label) =>
                    <th key={label} scope="col" className="px-5 py-4">{label}</th>
                  )}
                  {isAdmin && <th scope="col" className="px-5 py-4 text-right">İşlem</th>}
                </tr>
              </thead>
              <tbody>
                {rosterEntries.map((entry, index) => {
                  const { member } = entry
                  return (
                    <tr className="schema-rank-row" key={member.id} style={{ '--rank-shade': entry.rankShade }}>
                      <td className="whitespace-nowrap px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="workspace-inset inline-grid h-6 w-6 shrink-0 place-items-center text-[10px] font-bold text-slate-400">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          {renderRank(member)}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">{renderName(entry)}</td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <span className="workspace-inset workspace-accent inline-flex items-center gap-2 px-2.5 py-1.5 font-mono text-sm font-semibold">
                          <BadgeCheck className="h-4 w-4" />{member.badge_number || '—'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <span className="inline-flex max-w-xs items-center gap-2 text-slate-300">
                          <Building2 className="h-4 w-4 shrink-0 text-slate-400" />
                          <span className="truncate" title={member.unit || ''}>{member.unit || '—'}</span>
                        </span>
                      </td>
                      {isAdmin && <td className="whitespace-nowrap px-5 py-3 text-right">{renderActions(member)}</td>}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )
    )}
  </main>
}
