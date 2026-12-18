import { useState } from 'react'
import { UserRound } from 'lucide-react'
import CroppedImage from './CroppedImage'

export default function PersonAvatar({ src, className = '' }) {
  const [failedSrc, setFailedSrc] = useState(null)
  return (
    <span className={`person-avatar ${className}`} aria-hidden="true">
      {src && src !== failedSrc
        ? <CroppedImage key={src} className="person-avatar-media" src={src} onError={() => setFailedSrc(src)} />
        : <UserRound />}
    </span>
  )
}
