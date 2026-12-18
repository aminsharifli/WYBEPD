import { useEffect, useId, useRef, useState } from 'react'
import { Check, ImagePlus, Pencil, X } from 'lucide-react'
import { checkProfileImageUrl, maxProfileImageUrlLength, normalizeProfileImageUrl } from '../lib/profileImage'
import { cropFromSelection, croppedImageLink, initialCrop, splitImageCrop } from '../lib/imageCrop'
import ImageCropPreview from './ImageCropPreview'
import PersonAvatar from './PersonAvatar'

export default function ProfilePhotoEditor({ src = '', onChangePhoto, kind = 'avatar' }) {
  const dialogRef = useRef(null)
  const confirmRef = useRef(null)
  const requestRef = useRef(null)
  const titleId = useId()
  const inputId = useId()
  const avatar = kind === 'avatar'
  const slide = kind === 'slide'
  const title = avatar ? 'Profil fotoğrafını değiştir' : slide ? 'Slayt görseli ekle' : 'Profil bannerını değiştir'
  const output = avatar ? { width: 512, height: 512 } : slide ? { width: 1600, height: 900 } : { width: 1500, height: 450 }
  const [urlInput, setUrlInput] = useState('')
  const [source, setSource] = useState(null)
  const [selection, setSelection] = useState(null)
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const [saving, setSaving] = useState(false)
  const previewing = Boolean(source) || removing

  useEffect(() => () => requestRef.current?.abort(), [])
  useEffect(() => {
    if (previewing) (dialogRef.current?.querySelector('.crop-move') ?? confirmRef.current)?.focus()
  }, [previewing])

  function openEditor() {
    setUrlInput(normalizeProfileImageUrl(splitImageCrop(src).src) ?? '')
    setSource(null)
    setRemoving(false)
    setError('')
    dialogRef.current.showModal()
  }

  function closeEditor() {
    requestRef.current?.abort()
    requestRef.current = null
    setSource(null)
    setRemoving(false)
    setChecking(false)
    setError('')
    dialogRef.current?.close()
  }

  async function openPreview(event) {
    event.preventDefault()
    if (requestRef.current) return
    const url = normalizeProfileImageUrl(urlInput)
    if (!url) { setError('Geçerli bir HTTP veya HTTPS görsel bağlantısı girin.'); return }

    const controller = new AbortController()
    requestRef.current = controller
    setChecking(true)
    setError('')
    try {
      const dimensions = await checkProfileImageUrl(url, controller.signal)
      if (controller.signal.aborted) return
      const original = splitImageCrop(src)
      const stored = original.src === url ? original.crop : null
      setSelection(initialCrop(dimensions, output, stored))
      setSource({ src: url, ...dimensions })
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause.message || 'Görsel yüklenemedi.')
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null
        setChecking(false)
      }
    }
  }

  async function confirmPhoto(event) {
    event.preventDefault()
    if (!previewing || saving) return
    setSaving(true)
    setError('')
    try {
      const candidate = removing ? '' : croppedImageLink(source.src, cropFromSelection(source, selection, output))
      await onChangePhoto(candidate)
      closeEditor()
    } catch (cause) {
      setError(cause.message || 'Görsel kaydedilemedi.')
    } finally {
      setSaving(false)
    }
  }

  return <>
    <button type="button" className={avatar ? 'profile-photo-trigger' : slide ? 'workspace-button workspace-button-primary' : 'profile-banner-edit'}
      onClick={openEditor} aria-label={title} aria-haspopup="dialog">
      {avatar ? <>
        <PersonAvatar src={src} className="profile-hero-avatar" />
        <span className="profile-photo-overlay" aria-hidden="true"><Pencil /></span>
      </> : <>{slide ? <ImagePlus /> : <Pencil />}<span>{slide ? title : 'Bannerı değiştir'}</span></>}
    </button>
    <dialog ref={dialogRef} className="workspace-dialog profile-photo-dialog media-editor-dialog" aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); if (!saving) closeEditor() }}>
      <header>
        <h2 id={titleId}>{previewing ? (removing ? 'Görseli kaldır' : 'Görseli kırp') : title}</h2>
        <button className="workspace-button workspace-icon-button" type="button" aria-label="Pencereyi kapat" disabled={saving} onClick={closeEditor}><X /></button>
      </header>
      {previewing ? <form className="profile-photo-form" onSubmit={confirmPhoto} aria-busy={saving}>
        {removing ? <p>Mevcut görsel kaldırılacak ve varsayılan görünüm kullanılacak.</p> :
          <fieldset disabled={saving}><ImageCropPreview source={source} selection={selection} output={output} onChange={setSelection} square={avatar} /></fieldset>}
        {error && <p role="alert" className="text-rose-200">{error}</p>}
        <div className="profile-photo-dialog-actions">
          <button type="button" className="workspace-button" disabled={saving} onClick={closeEditor}>Reddet</button>
          <button ref={confirmRef} type="submit" className="workspace-button workspace-button-primary" disabled={saving}><Check />{saving ? 'Kaydediliyor…' : 'Onayla'}</button>
        </div>
      </form> : <form className="profile-photo-form" onSubmit={openPreview} noValidate aria-busy={checking}>
        <label htmlFor={inputId}>Görsel bağlantısı</label>
        <input id={inputId} autoFocus className="workspace-input" type="url" required maxLength={maxProfileImageUrlLength}
          placeholder="https://…" value={urlInput} disabled={checking} aria-invalid={Boolean(error)}
          onChange={(event) => { setUrlInput(event.target.value); setError('') }} />
        {error && <p role="alert" className="text-rose-200">{error}</p>}
        <div className="profile-photo-dialog-actions">
          {src && !slide && <button type="button" className="workspace-button profile-photo-remove" disabled={checking}
            onClick={() => { setError(''); setRemoving(true) }}>Görseli kaldır</button>}
          <button type="submit" className="workspace-button workspace-button-primary" disabled={checking || !urlInput.trim()}>
            {checking ? 'Görsel kontrol ediliyor…' : 'Önizle'}
          </button>
        </div>
      </form>}
    </dialog>
  </>
}
