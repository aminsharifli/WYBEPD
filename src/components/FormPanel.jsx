import React, { useRef, useState } from 'react'
import {
  AlignLeft,
  Camera,
  Download,
  Save,
  FileText,
  FilePlus2,
  Hash,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react'
import { TextField, TextArea, SelectField, Label } from './ui/Inputs'
import { DOC_TYPES, STATUS_OPTIONS } from '../constants'
import OfficerMentionTextarea from './OfficerMentionTextarea'

function Card({ icon: Icon, title, children }) {
  return (
    <section className="workspace-card workspace-form-card">
      <header className="mb-4 flex items-center gap-2.5">
        <Icon className="workspace-accent h-[18px] w-[18px]" />
        <h2 className="text-sm font-semibold">{title}</h2>
      </header>
      <div className="space-y-3">{children}</div>
    </section>
  )
}

export default function FormPanel({
  form,
  setField,
  onRegenerateId,
  evidence,
  addFiles,
  updateCaption,
  removeEvidence,
  onDownload,
  onSave,
  onNewFile,
  busy,
  saving,
  clearAfterSave,
  setClearAfterSave,
  isEditing,
  canChangeStatus,
  roster,
  users,
}) {
  const fileRef = useRef(null)
  const [dragOver, setDragOver] = useState(false)
  const personnelDoc = ['Terfi Tenzil', 'Takdir Belgesi / Övgü', 'Personel Değerlendirme', 'Terfi Tavsiye'].includes(form.docType)
  const internalDoc = ['Disiplin Soruşturması', 'Şikayet Raporu / İhbar', 'İç İşleri Soruşturma', 'Soruşturma Süresince Görevden Uzaklaştırma'].includes(form.docType)

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="workspace-card workspace-form-card space-y-3">
        <div className="grid gap-2">
          <button onClick={onNewFile} disabled={busy || saving} className="workspace-button">
            <FilePlus2 className="h-4 w-4" /> Yeni Dosya
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={onDownload} disabled={busy || saving} className="workspace-button">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {busy ? 'Hazırlanıyor…' : 'PNG İndir & Kaydet'}
            </button>
            <button onClick={onSave} disabled={busy || saving} className="workspace-button workspace-button-primary">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? 'Kaydediliyor…' : isEditing ? 'Değişiklikleri Kaydet' : 'Sisteme Kaydet'}
            </button>
          </div>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-400">
          <input type="checkbox" checked={clearAfterSave} onChange={(event) => setClearAfterSave(event.target.checked)} className="workspace-checkbox h-4 w-4 shrink-0" />
          Kaydedince formu temizle ve yeni dosya aç
        </label>
      </div>

      <Card icon={FileText} title="Belge Türü & Durum">
        <SelectField
          label="Belge Türü"
          id="docType"
          value={form.docType}
          onChange={(e) => setField('docType', e.target.value)}
          options={DOC_TYPES}
        />
        {canChangeStatus ? <SelectField
          label="Durum Etiketi"
          id="status"
          value={form.status}
          onChange={(e) => setField('status', e.target.value)}
          options={STATUS_OPTIONS}
        /> : <div><Label htmlFor="status">Durum Etiketi</Label><div id="status" className="flex items-center justify-between rounded-md border border-blue-400/25 bg-blue-400/10 px-3 py-2 text-sm font-semibold text-blue-200"><span>{form.status || 'ONAY BEKLİYOR'}</span>{!isEditing && <span className="text-xs font-medium text-slate-400">Yönetici onayı bekleniyor</span>}</div></div>}
      </Card>

      <Card icon={Hash} title={personnelDoc ? 'Personel İşlem Bilgileri' : internalDoc ? 'İnceleme Bilgileri' : 'Temel Bilgiler'}>
        <div>
          <Label htmlFor="caseId">Dosya No</Label>
          <div className="flex gap-2">
            <input
              id="caseId"
              value={form.caseId}
              onChange={(e) => setField('caseId', e.target.value)}
              className="workspace-input min-w-0 flex-1 px-3 py-2 font-mono text-sm"
            />
            <button
              type="button"
              onClick={onRegenerateId}
              title="Yeni numara üret"
              className="workspace-button workspace-icon-button"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <TextField
            label="Tarih"
            id="date"
            type="date"
            value={form.date}
            onChange={(e) => setField('date', e.target.value)}
          />
          <TextField
            label="Saat"
            id="time"
            type="time"
            value={form.time}
            onChange={(e) => setField('time', e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="workspace-inset min-w-0 px-3 py-2"><span className="block text-xs text-slate-400">Memur</span><span className="mt-1 block break-words text-sm">{form.officerName || '—'}</span></div>
          <div className="workspace-inset min-w-0 px-3 py-2"><span className="block text-xs text-slate-400">Rozet No</span><span className="mt-1 block break-words font-mono text-sm">{form.badgeNumber || '—'}</span></div>
        </div>

        <TextField
          label={personnelDoc ? 'Hakkında İşlem Yapılan Personel' : internalDoc ? 'İlgili Personel / Şahıs' : 'Şüpheli Adı'}
          id="suspects"
          placeholder={personnelDoc || internalDoc ? 'Personel adı ve soyadı' : 'Ad Soyad, Ad Soyad'}
          value={form.suspects}
          onChange={(e) => setField('suspects', e.target.value)}
        />
      </Card>

      <Card icon={AlignLeft} title={personnelDoc ? 'Değerlendirme ve Tavsiye' : internalDoc ? 'Soruşturma Detayları' : 'İçerik ve Detaylar'}>
        <TextField
          label={personnelDoc ? 'İşlem / Tavsiye Başlığı' : internalDoc ? 'İnceleme Başlığı' : 'Bölüm Başlığı'}
          id="sectionTitle"
          placeholder="örn. Silahlı Soygun — Vinewood Bulvarı"
          value={form.sectionTitle}
          onChange={(e) => setField('sectionTitle', e.target.value)}
        />
        <div><Label htmlFor="narrative">{personnelDoc ? 'Değerlendirme Açıklaması' : internalDoc ? 'Soruşturma Açıklaması' : 'Detaylı Açıklama'} · Memur etiketlemek için @ yazın</Label><OfficerMentionTextarea id="narrative" rows={9} placeholder="Açıklamanızı yazın. Memur etiketlemek için @ ile arayın…" value={form.narrative} onChange={(value) => setField('narrative', value)} roster={roster} users={users} className="workspace-input w-full resize-y px-3 py-3 text-sm leading-6" /></div>
        <TextArea
          label={personnelDoc ? 'Karar ve Dayanaklar — her satıra bir madde' : internalDoc ? 'İddialar ve İnceleme Bulguları — her satıra bir madde' : 'Suçlamalar / İhlaller — her satıra bir suçlama'}
          id="charges"
          rows={5}
          placeholder={'Uyuşturucu Ticareti\nYağma (Gasp)\nTehlikeli Sürüş\nRuhsatsız Silah Bulundurma'}
          value={form.charges}
          onChange={(e) => setField('charges', e.target.value)}
        />
      </Card>

      <Card icon={Camera} title="Kanıtlar ve Görseller">
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            addFiles(e.dataTransfer.files)
          }}
          onClick={() => fileRef.current?.click()}
          className={`workspace-dropzone flex cursor-pointer flex-col items-center justify-center gap-2 px-4 py-8 text-center${dragOver ? ' is-dragging' : ''}`}
        >
          <Upload className="h-6 w-6 text-slate-400" />
          <p className="text-sm text-slate-300">
            Görselleri buraya sürükleyin veya <span className="workspace-accent">seçin</span>
          </p>
          <p className="text-[11px] text-slate-500">Sabıka fotoğrafı · olay yeri · kanıt görüntüleri — PNG / JPG</p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </div>

        {evidence.length > 0 && (
          <ul className="space-y-3">
            {evidence.map((ev, i) => (
              <li
                key={ev.id}
                className="workspace-inset flex gap-3 p-2"
              >
                <img
                  src={ev.src}
                  alt=""
                  className="h-16 w-16 shrink-0 rounded object-cover ring-1 ring-slate-700"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Kanıt {String(i + 1).padStart(2, '0')}
                    </span>
                    <button
                      onClick={() => removeEvidence(ev.id)}
                      title="Sil"
                      className="text-slate-500 transition hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <input
                    value={ev.caption}
                    onChange={(e) => updateCaption(ev.id, e.target.value)}
                    placeholder="Açıklama / fotoğraf başlığı…"
                    className="workspace-input w-full px-2 py-1 text-xs"
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <p className="workspace-card flex items-start gap-2 p-3 text-xs leading-relaxed text-slate-400">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
        Bu araç yalnızca FiveM rol yapma amacıyla kullanılmalıdır. Oluşturulan belgeler kurgusaldır ve hiçbir hukuki
        geçerliliği yoktur.
      </p>
    </div>
  )
}

