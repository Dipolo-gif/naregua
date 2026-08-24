import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { ToastHost } from './components/ui'
import { basename } from './lib/paths'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <ToastHost>
        <App />
      </ToastHost>
    </BrowserRouter>
  </StrictMode>,
)
