import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ArrowRight, Bell, BookOpen, CarFront, CircleAlert, FileText, Info, Pause, Play, Radio, ShieldCheck, TriangleAlert, Users } from 'lucide-react'
import { listSlides } from '../lib/sliderApi'
import { formatTurkeyDateTime } from '../lib/helpers'
import { splitImageCrop } from '../lib/imageCrop'
import CroppedImage from './CroppedImage'
import homeBadge from '../../WYBE-PD.png'

const noticeIcons = { rejected: CircleAlert, issue: TriangleAlert, pending: Info, approved: ShieldCheck }
const dashboardRecordLimit = 12
const motionPreference = '(prefers-reduced-motion: reduce)'

function subscribeToMotion(callback) {
  const media = window.matchMedia(motionPreference)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}

function prefersReducedMotion() {
  return window.matchMedia(motionPreference).matches
}

function fileDate(file) {
  return Number.isFinite(Date.parse(file.createdAt)) ? file.createdAt : file.date
}

function timeAgo(value) {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000)
  if (!value || !Number.isFinite(minutes) || minutes < 1) return 'Yeni'
  if (minutes < 60) return `${minutes} dk önce`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} sa önce`
  return `${Math.floor(minutes / 1440)} gün önce`
}

function fileStatus(file) {
  if (file.rejected) return ['Reddedildi', 'danger']
  if (file.status === 'KAPALI') return ['Kapalı', 'success']
  if (file.status === 'AÇIK') return ['Açık', 'info']
  if (file.status === 'ONAY BEKLİYOR') return ['Onay bekliyor', 'warning']
  return [file.status || 'İşleniyor', 'warning']
}

function useDashboardSlides() {
  const [slides, setSlides] = useState([])
  const [active, setActive] = useState(0)
  const [failedPhotos, setFailedPhotos] = useState([])
  const [layers, setLayers] = useState([])
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const reducedMotion = useSyncExternalStore(subscribeToMotion, prefersReducedMotion)
  const available = slides.filter((slide) => !failedPhotos.includes(slide.photo))
  const slideCount = available.length
  const slideIndex = slideCount ? active % slideCount : 0
  const requestedPhoto = available[slideIndex]?.photo
  const currentPhoto = layers.at(-1)

  useEffect(() => {
    let mounted = true
    listSlides().then((data) => {
      if (mounted && Array.isArray(data)) setSlides(data.filter((item) => typeof item?.photo === 'string' && item.photo.trim()))
    }).catch(() => {})
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    if (!requestedPhoto || requestedPhoto === currentPhoto) return
    let activeRequest = true
    const image = new Image()
    image.onload = async () => {
      try { await image.decode() } catch {}
      if (!activeRequest) return
      setLayers((previous) => reducedMotion ? [requestedPhoto] : [...previous.slice(-1), requestedPhoto])
    }
    image.onerror = () => {
      if (activeRequest) setFailedPhotos((photos) => [...photos, requestedPhoto])
    }
    image.referrerPolicy = 'no-referrer'
    image.src = splitImageCrop(requestedPhoto).src
    return () => {
      activeRequest = false
      image.onload = null
      image.onerror = null
    }
  }, [requestedPhoto, currentPhoto, reducedMotion])

  useEffect(() => {
    if (paused || hovered || reducedMotion || slideCount < 2 || requestedPhoto !== currentPhoto) return
    const timer = window.setTimeout(() => {
      setActive((index) => (index + 1) % slideCount)
    }, 8000)
    return () => window.clearTimeout(timer)
  }, [active, slideCount, paused, hovered, requestedPhoto, currentPhoto, reducedMotion])

  const endFade = (photo) => {
    setLayers((current) => current.length > 1 && current.at(-1) === photo ? [photo] : current)
  }
  return { available, slideIndex, layers: reducedMotion ? layers.slice(-1) : layers, currentPhoto, paused, reducedMotion, setActive, setPaused, setHovered, endFade }
}

function DashboardHero({ onNavigate, slides }) {
  const { available, slideIndex, paused, reducedMotion, setActive, setPaused, setHovered } = slides
  return (
    <section className="dashboard-hero" aria-label="WYBE-LSPD"
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <div className="dashboard-hero-copy">
        <h1>
          <img className="dashboard-hero-badge" src={homeBadge} alt="" />
          <span>WYBE-<em>LSPD</em></span>
        </h1>
        <p className="dashboard-hero-subtitle">Los Santos Polis Departmanı</p>
        <p className="dashboard-hero-description">Los Santos’un güvenliği ve kamu düzeni için 7/24 hizmet.</p>
        <div className="dashboard-hero-actions">
          <button type="button" onClick={() => onNavigate('codes')}><Play />Görev kuralları</button>
          <button type="button" onClick={() => onNavigate('handbook')}><BookOpen />El kitapçığı</button>
        </div>
      </div>
      {available.length > 1 && (
        <div className="dashboard-slide-controls">
          {available.map((item, index) => (
            <button type="button" key={item.id ?? index} aria-label={`${index + 1}. slayt`}
              aria-current={index === slideIndex ? 'true' : undefined} onClick={() => setActive(index)} />
          ))}
          {!reducedMotion && <button type="button" className="dashboard-slide-pause" aria-label={paused ? 'Slaytları oynat' : 'Slaytları duraklat'}
            onClick={() => setPaused((value) => !value)}>{paused ? <Play /> : <Pause />}</button>}
        </div>
      )}
    </section>
  )
}

function PanelLink({ onClick, children = 'Tümünü Gör' }) {
  return <button type="button" className="dashboard-panel-link" onClick={onClick}>{children}<ArrowRight /></button>
}

function DashboardPanelList({ labelledBy, children }) {
  const [scrolling, setScrolling] = useState(false)
  const hideScrollbar = useRef()

  useEffect(() => () => window.clearTimeout(hideScrollbar.current), [])

  function handleScroll() {
    if (!window.matchMedia('(hover: none)').matches) return

    setScrolling(true)
    window.clearTimeout(hideScrollbar.current)
    hideScrollbar.current = window.setTimeout(() => setScrolling(false), 650)
  }

  return (
    <div className={`panel-list${scrolling ? ' is-scrolling' : ''}`} role="region" aria-labelledby={labelledBy}
      tabIndex={0} onScroll={handleScroll}>
      {children}
    </div>
  )
}

export default function HomeScreen({ onNavigate, onOpenCaseFile, onOpenNotification, onShowNotifications, users, archive, schema, notifications }) {
  const slides = useDashboardSlides()
  const roster = schema?.roster ?? []
  const pending = archive.filter((file) => !file.amirApproval && !file.rejected && file.status !== 'KAPALI').length
  const open = archive.filter((file) => !file.rejected && file.status === 'AÇIK').length
  const recentFiles = [...archive].sort((a, b) => (Date.parse(fileDate(b)) || 0) - (Date.parse(fileDate(a)) || 0)).slice(0, dashboardRecordLimit)
  const metrics = [
    [ShieldCheck, pending, 'Bekleyen Dosya'],
    [FileText, open, 'Açık dosya'],
    [Users, schema?.roster?.length ?? users.length, 'Personel'],
    [CarFront, '—', 'Hizmet Araçları'],
  ]

  return (
    <main className="police-dashboard">
      <div className="dashboard-backdrop" aria-hidden="true">
        {slides.layers.map((photo) => (
          <CroppedImage key={photo} src={photo} alt="" className={`dashboard-slide${photo === slides.currentPhoto ? ' is-current' : ''}`}
            onAnimationEnd={() => slides.endFade(photo)} />
        ))}
      </div>
      <DashboardHero onNavigate={onNavigate} slides={slides} />
      <div className="dashboard-body">
        <section className="dashboard-metrics" aria-label="Departman özeti">
          {metrics.map(([Icon, value, label]) => (
            <article className="metric-card" key={label}>
              <span className="metric-icon"><Icon /></span>
              <div><strong>{value}</strong><small>{label}</small></div>
            </article>
          ))}
        </section>

        <div className="dashboard-panels">
          <section className="dashboard-panel">
            <header><h2 id="dashboard-notifications"><Bell />Son Bildirimler</h2><PanelLink onClick={onShowNotifications} /></header>
            <DashboardPanelList labelledBy="dashboard-notifications">
              {notifications.slice(0, dashboardRecordLimit).map((item) => {
                const Icon = noticeIcons[item.type] || Bell
                return (
                  <button type="button" key={item.id} className="dashboard-list-row" data-unread={!item.readAt || undefined}
                    onClick={() => onOpenNotification(item)}>
                    <span className={`row-icon notice-${item.type}`}><Icon /></span>
                    <span className="row-copy"><strong>{item.text}</strong><small>{item.authorName || 'Departman bildirimi'}</small></span>
                    <time>{timeAgo(item.at)}</time>
                  </button>
                )
              })}
              {!notifications.length && <p className="dashboard-empty">Henüz bildirim yok.</p>}
            </DashboardPanelList>
          </section>

          <section className="dashboard-panel">
            <header><h2 id="dashboard-files"><FileText />Son Dosyalar</h2><PanelLink onClick={() => onNavigate('archive')} /></header>
            <DashboardPanelList labelledBy="dashboard-files">
              {recentFiles.map((file) => {
                const [status, tone] = fileStatus(file)
                const date = formatTurkeyDateTime(fileDate(file) || '')
                return (
                  <button type="button" key={file.id} className="dashboard-list-row" onClick={() => onOpenCaseFile(file)}>
                    <span className="row-icon"><FileText /></span>
                    <span className="row-copy">
                      <strong>#{file.caseId || file.id} – {file.documentType || file.title || 'Vaka dosyası'}</strong>
                      <small>{[file.officerName, date].filter(Boolean).join(' · ')}</small>
                    </span>
                    <span className={`status-pill ${tone}`}>{status}</span>
                  </button>
                )
              })}
              {!recentFiles.length && <p className="dashboard-empty">Henüz dosya yok.</p>}
            </DashboardPanelList>
          </section>

          <section className="dashboard-panel roster-panel">
            <header><h2 id="dashboard-roster"><Radio />Personel</h2><PanelLink onClick={() => onNavigate('schema')}>Şema</PanelLink></header>
            <DashboardPanelList labelledBy="dashboard-roster">
              {roster.slice(0, dashboardRecordLimit).map((member) => (
                <div className="dashboard-roster-row" key={member.id}>
                  <strong title={member.user_name}>{member.user_name}</strong>
                  <small title={member.unit || member.rank}>{member.unit || member.rank || '—'}</small>
                </div>
              ))}
              {!roster.length && <p className="dashboard-empty">Personel kaydı bulunamadı.</p>}
            </DashboardPanelList>
          </section>
        </div>
      </div>
    </main>
  )
}
