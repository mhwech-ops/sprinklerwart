import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App';
import { ensureAnlage } from './lib/db';

import { Capacitor } from '@capacitor/core';

// In der Android-App liegen alle Dateien schon im Paket; Service Worker nur im Browser
if (!Capacitor.isNativePlatform()) registerSW({ immediate: true });

void ensureAnlage();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
