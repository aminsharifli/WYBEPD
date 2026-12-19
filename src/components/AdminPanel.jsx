import { useEffect, useRef, useState } from 'react'
import { Image, Loader2, Plus, RefreshCw, Settings, Trash2, Users, X } from 'lucide-react'
import { addSlide, deleteSlide, listSlides } from '../lib/sliderApi'
import CroppedImage from './CroppedImage'
import ProfilePhotoEditor from './ProfilePhotoEditor'

const inputClass = 'workspace-input w-full px-3 py-2.5 text-sm'
const emptyUserForm = { firstName: '', lastName: '', password: '' }

function AdminHeading({ icon: Icon, title, description, main = false }) {
  const Heading = main ? 'h1' : 'h2'
  return <div className="admin-heading">
    <span className="admin-heading-icon"><Icon aria-hidden="true" /></span>
    <div><Heading>{title}</Heading><p>{description}</p></div>
  </div>
}

export default function AdminPanel({ users, onCreateUser, onDeleteUser, onUsersRefresh, currentUserId }) {
  const [slides, setSlides] = useState([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const createDialog = useRef(null)
  const [userForm, setUserForm] = useState(emptyUserForm)
  const [createError, setCreateError] = useState('')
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
    event.preventDefault()
    if (creatingUser) return
    setCreateError(''); setNotice(''); setCreatingUser(true)
    try {
      await onCreateUser(userForm)
      createDialog.current?.close()
      setNotice('Kullanıcı hesabı oluşturuldu.')
    }
    catch (cause) { setCreateError(`Hesap oluşturulamadı: ${cause.message}`) }
    finally { setCreatingUser(false) }
  }
  function openCreateUser() {
    setUserForm(emptyUserForm)
    setCreateError('')
    createDialog.current.showModal()
  }
  async function removeUser(person) {
    if (String(person.id) === String(currentUserId)) { setError('Kendi hesabınızı bu bölümden silemezsiniz.'); return }
    if (!window.confirm(`${person.firstName} ${person.lastName} hesabı kalıcı olarak silinsin mi?`)) return
    setError(''); setNotice(''); setRemovingUserId(person.id)
    try { await onDeleteUser(person); setNotice('Kullanıcı hesabı silindi.') }
    catch (cause) { setError(`Hesap silinemedi: ${cause.message}`) }
    finally { setRemovingUserId(null) }
  }

  return <main className="workspace-page admin-page">
    <header className="workspace-card admin-banner">
      <AdminHeading icon={Settings} title="Yönetim Merkezi" description="Site içeriklerini ve kullanıcı hesaplarını yönetin." main />
    </header>
    {error && <p role="alert" className="rounded-lg border border-red-900 bg-red-950/40 p-4 text-sm text-red-300">{error}</p>}{notice && <p role="status" className="rounded-lg border border-emerald-900 bg-emerald-950/30 p-4 text-sm text-emerald-300">{notice}</p>}
    <section className="workspace-card admin-section">
      <header className="admin-section-header">
        <AdminHeading icon={Image} title="Slider Yönetimi" description="Ana sayfadaki slider görsellerini yönetin." />
        <div className="admin-section-actions">
          <button type="button" onClick={refreshSlides} disabled={loading} aria-label="Slider görsellerini yenile" className="workspace-button workspace-icon-button">
            <RefreshCw className={loading ? "animate-spin" : ""} />
          </button>
          <ProfilePhotoEditor kind="slide" onChangePhoto={submitSlide} />
        </div>
      </header>
      <div className="admin-section-body" aria-busy={loading}>
        {loading ? <p className="admin-message">Görseller yükleniyor…</p> :
          !slides.length ? <p className="admin-message">Henüz slider görseli eklenmedi.</p> :
          <div className="admin-slide-grid">{slides.map((slide, index) => <article key={slide.id} className="admin-slide">
            <CroppedImage src={slide.photo} alt={`${index + 1}. ana sayfa görseli`} className="admin-slide-image" />
            <button type="button" onClick={() => removeSlide(slide)} disabled={deletingId !== null} aria-label={`${index + 1}. görseli sil`} className="admin-delete">
              {deletingId === slide.id ? <Loader2 className="animate-spin" /> : <Trash2 />}
            </button>
          </article>)}</div>}
      </div>
    </section>
    <section className="workspace-card admin-section">
      <header className="admin-section-header">
        <AdminHeading icon={Users} title="Kullanıcı Yönetimi" description="Sisteme erişecek kullanıcı hesaplarını oluşturun ve yönetin." />
        <div className="admin-section-actions">
          <button type="button" onClick={onUsersRefresh} aria-label="Kullanıcıları yenile" className="workspace-button workspace-icon-button"><RefreshCw /></button>
          <button type="button" onClick={openCreateUser} aria-haspopup="dialog" className="workspace-button workspace-button-primary"><Plus />Yeni Kullanıcı Oluştur</button>
        </div>
      </header>
      <div className="admin-section-body">
        {!users.length ? <p className="admin-message">Kayıtlı kullanıcı bulunamadı.</p> :
          <div className="admin-user-table-wrap"><table className="admin-user-table">
            <caption className="sr-only">Kayıtlı kullanıcılar</caption>
            <thead><tr><th scope="col">#</th><th scope="col">Ad</th><th scope="col">Soyad</th><th scope="col">Rol</th><th scope="col">İşlemler</th></tr></thead>
            <tbody>{users.map((person, index) => {
              const self = String(person.id) === String(currentUserId)
              return <tr key={person.id}>
                <td>{index + 1}</td><td>{person.firstName}</td><td>{person.lastName}</td>
                <td>{person.role === 'admin' ? 'Yönetici' : 'Kullanıcı'}</td>
                <td><button type="button" onClick={() => removeUser(person)} disabled={removingUserId !== null || self}
                  title={self ? 'Kendi hesabınız silinemez' : undefined} aria-label={`${person.firstName} ${person.lastName} hesabını sil`} className="admin-delete">
                  {removingUserId === person.id ? <Loader2 className="animate-spin" /> : <Trash2 />}
                </button></td>
              </tr>
            })}</tbody>
          </table></div>}
      </div>
    </section>
    <dialog ref={createDialog} className="workspace-dialog profile-photo-dialog" aria-labelledby="admin-create-title"
      onCancel={(event) => { if (creatingUser) event.preventDefault() }} onClose={() => setUserForm(emptyUserForm)}>
      <header><h2 id="admin-create-title">Yeni Kullanıcı Oluştur</h2>
        <button type="button" disabled={creatingUser} onClick={() => createDialog.current.close()} aria-label="Pencereyi kapat" className="workspace-button workspace-icon-button"><X /></button>
      </header>
      <form className="profile-photo-form" onSubmit={submitUser} aria-busy={creatingUser}>
        <label>Ad<input required autoComplete="off" value={userForm.firstName} onChange={(event) => setUserForm({ ...userForm, firstName: event.target.value })} className={inputClass} /></label>
        <label>Soyad<input required autoComplete="off" value={userForm.lastName} onChange={(event) => setUserForm({ ...userForm, lastName: event.target.value })} className={inputClass} /></label>
        <label>Şifre<input required minLength={6} type="password" autoComplete="new-password" value={userForm.password} onChange={(event) => setUserForm({ ...userForm, password: event.target.value })} className={inputClass} /></label>
        {createError && <p role="alert" className="text-rose-200">{createError}</p>}
        <button type="submit" disabled={creatingUser} className="workspace-button workspace-button-primary">
          {creatingUser ? <Loader2 className="animate-spin" /> : <Plus />} Hesap oluştur
        </button>
      </form>
    </dialog>
  </main>
}
