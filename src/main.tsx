import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { initNativeShell } from './lib/native'
import { initTheme } from './lib/theme'
import { isSupabaseConfigured } from './lib/supabaseClient'
import {
  cleanAuthParamsFromUrl,
  hasAuthCallbackInUrl,
  initSupabaseAuth,
} from './lib/supabaseAuth'
import { loadCatalog } from './data/catalogStore'
import './index.css'

initTheme()
initNativeShell()

function ensureHashRoute() {
  // GitHub Pages + HashRouter need a hash. A hash-only location.replace often
  // does not reload the document, so never return before React mounts.
  if (
    import.meta.env.PROD &&
    import.meta.env.BASE_URL !== '/' &&
    !window.location.hash &&
    !hasAuthCallbackInUrl()
  ) {
    window.history.replaceState(null, '', `${import.meta.env.BASE_URL}#/`)
  }
}

function mountApp() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
}

function bootstrap() {
  ensureHashRoute()
  mountApp()
  void loadCatalog()

  if (hasAuthCallbackInUrl() && isSupabaseConfigured()) {
    void initSupabaseAuth()
      .catch(() => undefined)
      .finally(() => cleanAuthParamsFromUrl())
  }
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const registerSw = () => {
    const swUrl = `${import.meta.env.BASE_URL}sw.js`
    void navigator.serviceWorker.register(swUrl).catch(() => undefined)
  }

  // Register after first paint — never compete with initial JS download/execute.
  window.setTimeout(registerSw, 3_000)
}

try {
  bootstrap()
} catch {
  mountApp()
}
