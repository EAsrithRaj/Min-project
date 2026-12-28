import './controls.css'

interface Props {
  step: number
  entered: boolean
  onAction: () => void
  onArtwork: () => void
  onReturn: () => void
}

export function SceneControls({ step, entered, onAction, onArtwork, onReturn }: Props) {
  const isOpening = step === 1
  const label = isOpening ? 'Scroll to explore' : step === 2 ? 'Back to opening' : entered ? 'Explore portfolio' : 'Scroll to enter'
  const returnLabel = entered ? 'Choose another' : 'Back to developers'
  return (
    <>
      <div role="img" className="step" aria-label={`Scene ${step} of 3`}
        data-hidden={isOpening || undefined} aria-hidden={isOpening || undefined}>
        <span>0{step}</span>
        <span className="track"><span style={{ transform: `scaleX(${step / 3})` }} /></span>
        <span>03</span>
      </div>
      <button className="advance caption" data-back={step === 2 || undefined} onClick={onAction}>
        {label}
        <svg width="16" height="27" viewBox="0 0 16 27" fill="none" aria-hidden="true">
          <path d="M8 0v26M1.5 19.5 8 26l6.5-6.5" stroke="currentColor" strokeWidth="1.1" />
        </svg>
      </button>
      {step === 3 ? (
        <button className="corner" onClick={onReturn} aria-label={returnLabel}>
          <span>{returnLabel}</span>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M7 3 2 8l5 5M2 8h10a5 5 0 0 1 0 10H8" stroke="currentColor" strokeWidth="1.35"/>
          </svg>
        </button>
      ) : (
        <button className="corner" onClick={onArtwork} aria-label="Artwork info" aria-haspopup="dialog"
          data-hidden={isOpening || undefined} inert={isOpening}>
          <span>Artwork info</span>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <circle cx="10" cy="10" r="8.8" stroke="currentColor"/>
            <path d="M10 9v5M10 5.5v1.6" stroke="currentColor" strokeWidth="1.45"/>
          </svg>
        </button>
      )}
    </>
  )
}
