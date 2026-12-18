import { useRef } from 'react'
import { cropFromSelection, croppedImageLink, moveCrop, resizeCrop } from '../lib/imageCrop'
import CroppedImage from './CroppedImage'

const corners = [
  ['nw', 'Sol üst köşe'], ['ne', 'Sağ üst köşe'],
  ['sw', 'Sol alt köşe'], ['se', 'Sağ alt köşe'],
]

export default function ImageCropPreview({ source, selection, output, onChange, square }) {
  const stage = useRef(null)
  const drag = useRef(null)
  const cropped = cropFromSelection(source, selection, output)
  const previewSrc = croppedImageLink(source.src, cropped)

  function startDrag(event, corner) {
    if (event.button !== 0) return
    event.stopPropagation()
    const bounds = stage.current.getBoundingClientRect()
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { corner, bounds, start: selection, x: event.clientX, y: event.clientY }
  }

  function updateDrag(event) {
    const active = drag.current
    if (!active) return
    const dx = (event.clientX - active.x) * source.width / active.bounds.width
    const dy = (event.clientY - active.y) * source.height / active.bounds.height
    onChange(active.corner ? resizeCrop(source, active.start, active.corner, dx, dy) : moveCrop(source, active.start, dx, dy))
  }

  function moveWithKeys(event, corner) {
    const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    const direction = moves[event.key]
    if (!direction) return
    event.preventDefault()
    event.stopPropagation()
    const step = source.width / stage.current.getBoundingClientRect().width * (event.shiftKey ? 10 : 1)
    const [dx, dy] = direction.map((value) => value * step)
    onChange(corner ? resizeCrop(source, selection, corner, dx, dy) : moveCrop(source, selection, dx, dy))
  }

  return <div className="crop-workspace">
    <div className={`crop-previews${square ? ' is-avatar' : ''}`} style={{ '--output-ratio': output.width / output.height }} aria-label="Kırpma önizlemesi">
      {(square ? [96, 48, 32] : [null]).map((size) => <figure key={size || 'wide'} style={size ? { '--sample-size': `${size}px` } : undefined}>
        <CroppedImage className="crop-thumbnail" src={previewSrc} alt="" />
        {size && <figcaption>{size} px</figcaption>}
      </figure>)}
    </div>
    <p className="crop-instruction">Alanı taşıyın veya köşelerinden sürükleyin.</p>
    <div ref={stage} className="crop-stage" style={{ '--source-ratio': source.width / source.height }}
      onPointerMove={updateDrag} onLostPointerCapture={() => { drag.current = null }}>
      <img src={source.src} alt="" draggable={false} referrerPolicy="no-referrer" />
      <div className="crop-selection" style={{
        left: `${cropped.x * 100}%`, top: `${cropped.y * 100}%`,
        width: `${cropped.width * 100}%`, height: `${cropped.height * 100}%`,
      }}>
        <button className="crop-move" type="button" aria-label="Kırpma alanını taşı" onPointerDown={startDrag}
          onKeyDown={moveWithKeys} />
        {corners.map(([corner, label]) => <button key={corner} type="button" className={`crop-handle crop-handle-${corner}`}
          aria-label={label} onPointerDown={(event) => startDrag(event, corner)}
          onKeyDown={(event) => moveWithKeys(event, corner)} />)}
      </div>
    </div>
    <p className="crop-instruction">Seçili alan {Math.round(selection.width)} × {Math.round(selection.height)} px</p>
  </div>
}
