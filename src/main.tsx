import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Entrance } from './Entrance'
import './styles/base.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Entrance />
  </StrictMode>,
)
