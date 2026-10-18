import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { bootDatabase } from './data/demo'
import { isNative, loadNative } from './platform'
import './styles/index.css'

// Open the real or demo database before anything reads from it.
void bootDatabase().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  // The Android app: back button, icon shortcuts, notification taps, status bar.
  if (isNative) void loadNative().then((n) => n.startNative())
})
