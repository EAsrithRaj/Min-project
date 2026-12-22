import './controls.css'

interface Props {
  step: number
  entered: boolean
  onAction: () => void
  onReset: () => void
}

export function SceneControls({ step, entered, onAction, onReset }: Props) {
  const label = step === 1 ? 'Scroll to explore' : step === 2 ? 'Back to opening' : entered ? 'Choose another' : 'Scroll to enter'
  return (
    <>
      <button className="home" aria-label="Return to the opening" onClick={onReset}>
        <img src="/archive.svg" alt="" width="42" height="40" />
      </button>
      <div className="step" aria-label={`Scene ${step} of 3`}>
        <span>0{step}</span>
        <span className="track"><span style={{ transform: `scaleX(${step / 3})` }} /></span>
        <span>03</span>
      </div>
      <button className="advance caption" data-back={step === 2 || entered || undefined} onClick={onAction}>
        {label}
        <svg width="16" height="27" viewBox="0 0 16 27" fill="none" aria-hidden="true">
          <path d="M8 0v26M1.5 19.5 8 26l6.5-6.5" stroke="currentColor" strokeWidth="1.1" />
        </svg>
      </button>
    </>
  )
}
