import { splitImageCrop } from '../lib/imageCrop'

export default function CroppedImage({ src, className = '', onError, onAnimationEnd, alt = '' }) {
  const image = splitImageCrop(src)
  const crop = image.crop
  if (!crop) return <img className={className} src={image.src} alt={alt} referrerPolicy="no-referrer"
    onError={onError} onAnimationEnd={onAnimationEnd} />

  return <span className={`framed-image ${className}`} onAnimationEnd={onAnimationEnd}>
    <span className="framed-image-window" style={{ '--crop-ratio': crop.outputWidth / crop.outputHeight }}>
      <img src={image.src} alt={alt} referrerPolicy="no-referrer" onError={onError} style={{
        width: `${100 / crop.width}%`, height: `${100 / crop.height}%`,
        left: `${-100 * crop.x / crop.width}%`, top: `${-100 * crop.y / crop.height}%`,
      }} />
    </span>
  </span>
}
