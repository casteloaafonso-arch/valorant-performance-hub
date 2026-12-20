import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './index.css';
import { toast } from 'sonner';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    if (!import.meta.env.PROD) return;
    navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js', { scope: import.meta.env.BASE_URL }).then(reg => {
      const offer = () => { if (reg.waiting) toast('Nova versão disponível', { duration: Infinity, action: { label: 'Atualizar', onClick: () => reg.waiting?.postMessage('SKIP_WAITING') } }); };
      offer(); reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', offer));
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (!refreshing && navigator.serviceWorker.controller) { refreshing = true; if (reg.active) window.location.reload(); } });
    }).catch(() => {});
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
