import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';

// Register service worker for offline functionality with sandbox resilience
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    registerSW({
      immediate: true,
      onNeedRefresh() {
        console.log('AgriPulse AI update available.');
      },
      onOfflineReady() {
        console.log('AgriPulse AI is ready for offline operation.');
      },
      onRegisterError(error) {
        console.debug('Service worker registration note:', error);
      },
    });
  } catch (err) {
    console.debug('Service worker setup note:', err);
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

