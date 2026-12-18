import { useEffect, useState } from 'react'
import { Loader2, RefreshCw, Trash2, UserPlus } from 'lucide-react'
import { addSlide, deleteSlide, listSlides } from '../lib/sliderApi'
import { splitImageCrop } from '../lib/imageCrop'
import CroppedImage from './CroppedImage'
import ProfilePhotoEditor from './ProfilePhotoEditor'

const inputClass = 'workspace-input w-full px-3 py-2.5 text-sm'

export default function AdminPanel({ users, onCreateUser, onDeleteUser, onUsersRefresh, currentUserId }) {
  const [slides, setSlides] = useState([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [userForm, setUserForm] = useState({ firstName: '', lastName: '', password: '' })
  const [creatingUser, setCreatingUser] = useState(false)
  const [removingUserId, setRemovingUserId] = useState(null)

  async function refreshSlides() {
    setLoading(true); setError('')
    try { setSlides(await listSlides()) } catch (cause) { setError(`Slider yüklenemedi: ${cause.message}`) }
    finally { setLoading(false) }
  }
  useEffect(() => { refreshSlides() }, [])

  async function submitSlide(photo) {
    const created = await addSlide(photo)
    setSlides((items) => [...items, created])
    setError('')
    setNotice('Görsel ana sayfa slider’ına eklendi.')
  }
  async function removeSlide(slide) {
    setDeletingId(slide.id); setError(''); setNotice('')
    try { await deleteSlide(slide.id); setSlides((items) => items.filter((item) => String(item.id) !== String(slide.id))) }
    catch (cause) { setError(`Görsel silinemedi: ${cause.message}`) }
    finally { setDeletingId(null) }
  }
  async function submitUser(event) {
    event.preventDefault(); setError(''); setNotice(''); setCreatingUser(true)
    try { await onCreateUser(userForm); setUserForm({ firstName: '', lastName: '', password: '' }); setNotice('Kullanıcı hesabı oluşturuldu.') }
    catch (cause) { setError(`Hesap oluşturulamadı: ${cause.message}`) }
    finally { setCreatingUser(false) }
  }
  async function removeUser(person) {
    if (String(person.id) === String(currentUserId)) { setError('Kendi hesabınızı bu bölümden silemezsiniz.'); return }
    if (!window.confirm(`${person.firstName} ${person.lastName} hesabı kalıcı olarak silinsin mi?`)) return
    setError(''); setNotice(''); setRemovingUserId(person.id)
    try { await onDeleteUser(person); setNotice('Kullanıcı hesabı silindi.') }
    catch (cause) { setError(`Hesap silinemedi: ${cause.message}`) }
    finally { setRemovingUserId(null) }
  }

  return <main className="workspace-page">
    <header className="workspace-card workspace-header"><div><p className="workspace-accent text-xs font-medium">WYBE-LSPD · YÖNETİM</p><h1 className="workspace-title">Yönetim Merkezi</h1><p className="mt-2 text-sm text-slate-300">Ana sayfa görsellerini ve kullanıcı hesaplarını yönetin.</p></div></header>
    {error && <p role="alert" className="rounded-lg border border-red-900 bg-red-950/40 p-4 text-sm text-red-300">{error}</p>}{notice && <p role="status" className="rounded-lg border border-emerald-900 bg-emerald-950/30 p-4 text-sm text-emerald-300">{notice}</p>}
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <section className="workspace-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-5">
          <h3 className="font-bold text-white">Ana sayfa slider’ı</h3>
          <button type="button" onClick={refreshSlides} disabled={loading} aria-label="Slider görsellerini yenile" className="workspace-button workspace-icon-button">
            <RefreshCw className={loading ? "animate-spin" : ""} />
          </button>
        </div>
        <div className="border-b border-slate-800 p-5"><ProfilePhotoEditor kind="slide" onChangePhoto={submitSlide} /></div>
        <div className="space-y-3 p-5">
          {loading ? <p className="py-5 text-center text-sm text-slate-400">Görseller yükleniyor…</p> :
            !slides.length ? <p className="py-5 text-center text-sm text-slate-500">Henüz slider görseli eklenmedi.</p> : slides.map((slide) => {
              const { src } = splitImageCrop(slide.photo)
              return <article key={slide.id} className="workspace-inset flex items-center gap-3 p-2">
                <CroppedImage src={slide.photo} alt="Ana sayfa slider görseli" className="h-16 w-24 shrink-0 rounded-lg object-cover" />
                <p className="min-w-0 flex-1 truncate text-xs text-slate-400" title={src}>{src.startsWith("data:image/") ? "Gömülü görsel" : src}</p>
                <button type="button" onClick={() => removeSlide(slide)} disabled={deletingId === slide.id} aria-label="Görseli sil" className="rounded-lg p-2 text-slate-500 hover:bg-red-950/60 hover:text-red-300 disabled:opacity-50">
                  {deletingId === slide.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                </button>
              </article>
            })}
        </div>
      </section>
      <section className="workspace-card overflow-hidden"><div className="border-b border-slate-800 p-5"><h3 className="font-bold text-white">Kullanıcı hesabı oluştur</h3><p className="mt-1 text-xs text-slate-500">Hesapları yalnızca yöneticiler oluşturabilir.</p></div><form onSubmit={submitUser} className="space-y-4 border-b border-slate-800 p-5"><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-300">Ad<input required value={userForm.firstName} onChange={(event) => setUserForm({ ...userForm, firstName: event.target.value })} className={`${inputClass} mt-1.5`} /></label><label className="text-xs font-semibold text-slate-300">Soyad<input required value={userForm.lastName} onChange={(event) => setUserForm({ ...userForm, lastName: event.target.value })} className={`${inputClass} mt-1.5`} /></label></div><label className="block text-xs font-semibold text-slate-300">Şifre<input required minLength={6} type="password" value={userForm.password} onChange={(event) => setUserForm({ ...userForm, password: event.target.value })} className={`${inputClass} mt-1.5`} /></label><button disabled={creatingUser} className="workspace-button workspace-button-primary">{creatingUser ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Hesap oluştur</button></form><div className="flex items-center justify-between border-b border-slate-800 px-5 py-4"><div><h4 className="text-sm font-semibold text-white">Kayıtlı kullanıcılar</h4><p className="text-xs text-slate-500">{users.length} hesap</p></div><button onClick={onUsersRefresh} title="Kullanıcıları yenile" className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-800"><RefreshCw className="h-4 w-4" /></button></div><div className="max-h-80 divide-y divide-slate-800 overflow-auto">{users.map((person) => <div key={person.id} className="flex items-center justify-between gap-3 px-5 py-3"><span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-200">{person.firstName} {person.lastName}</span><span className="rounded-full border border-slate-700 px-2.5 py-1 text-[10px] font-bold uppercase text-slate-400">{person.role === 'admin' ? 'Yönetici' : 'Kullanıcı'}</span><button onClick={() => removeUser(person)} disabled={removingUserId === person.id || String(person.id) === String(currentUserId)} title={String(person.id) === String(currentUserId) ? 'Kendi hesabınız silinemez' : 'Hesabı sil'} aria-label={`${person.firstName} ${person.lastName} hesabını sil`} className="rounded-lg p-2 text-slate-500 hover:bg-red-950/60 hover:text-red-300 disabled:opacity-30">{removingUserId === person.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}</button></div>)}</div></section>
    </div>
  </main>
}
