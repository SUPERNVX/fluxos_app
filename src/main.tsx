import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Local Material Icons fonts (work offline)
import 'material-icons/iconfont/round.css'
import '@material-symbols/font-400/outlined.css'
import './index.css'
import './i18n'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
