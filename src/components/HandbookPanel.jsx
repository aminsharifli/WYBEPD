import { ExternalLink, BookOpen } from 'lucide-react'

const HANDBOOK_PREVIEW_URL = 'https://docs.google.com/document/d/1BNjdQCU3MJscgjVyJdPRF4NgsGA6OI7tHR4zgt4vXVI/preview'
const HANDBOOK_SOURCE_URL = 'https://docs.google.com/document/d/1BNjdQCU3MJscgjVyJdPRF4NgsGA6OI7tHR4zgt4vXVI/edit?tab=t.0'

export default function HandbookPanel() {
  return <main className="workspace-page">
    <header className="workspace-card workspace-header">
      <div className="flex items-center gap-4"><div className="workspace-inset workspace-accent grid h-11 w-11 shrink-0 place-items-center"><BookOpen className="h-6 w-6" /></div><div><h1 className="workspace-title">El Kitapçığı</h1><p className="mt-1 text-sm text-slate-400">Los Santos Polis Departmanı El Kitapçığı</p></div></div>
      <a href={HANDBOOK_SOURCE_URL} target="_blank" rel="noreferrer" className="workspace-button"><ExternalLink className="h-4 w-4" /> Ayrı sekmede aç</a>
    </header>
    <section className="workspace-card overflow-hidden"><iframe title="Los Santos Polis Departmanı El Kitapçığı" src={HANDBOOK_PREVIEW_URL} className="block h-[calc(100vh-190px)] min-h-[720px] w-full border-0 bg-white" loading="lazy" allow="fullscreen" /></section>
  </main>
}
