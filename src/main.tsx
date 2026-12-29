import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { LocaleProvider } from './i18n'
import { AppModalProvider } from './components/AppModalProvider'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LocaleProvider>
      <AppModalProvider>
        <App />
      </AppModalProvider>
    </LocaleProvider>
  </React.StrictMode>,
)
