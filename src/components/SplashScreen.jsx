import RiceBadge from './RiceBadge'

export default function SplashScreen({ leaving }) {
  return (
    <div className={`splash-screen ${leaving ? 'splash-screen--leaving' : ''}`} aria-label="Yükleniyor">
      <div className="splash-content">
        <RiceBadge className="h-32 w-32 sm:h-40 sm:w-40" />
        <p className="splash-brand mt-4 text-sm font-semibold">WYBE-LSPD</p>
        <p className="mt-1.5 text-xs text-slate-400">Los Santos Polis Departmanı</p>
      </div>
    </div>
  )
}

