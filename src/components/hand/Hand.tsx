import adam from '../../assets/hands/adam.webp'
import god from '../../assets/hands/god.webp'

const crops = {
  adam: { src: adam, width: 1650 },
  god: { src: god, width: 1662 },
}

export function Hand({ subject }: { subject: keyof typeof crops }) {
  return <img {...crops[subject]} className={`hand hand--${subject}`} height={1020} alt="" draggable={false} />
}
