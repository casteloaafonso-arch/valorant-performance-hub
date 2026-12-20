import { useEffect } from 'react';
import { lisbonInstant } from './calendar';
import type { TrainingSession } from '@/types';
export function usePraccNotifications(sessions: TrainingSession[], enabled: boolean) {
  useEffect(() => {
    if (!enabled || !('Notification' in window) || Notification.permission !== 'granted') return;
    const check = () => {
      for (const session of sessions.filter(s => s.category === 'scrim' && !s.cancelled && !s.completed)) {
        let start: number; try { start = +lisbonInstant(session.date, session.time); } catch { continue; }
        const remaining = start - Date.now(), key = `vphub-reminder:${session.id}:${start}`;
        if (remaining > 0 && remaining <= 15 * 60000 && !sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, '1');
          void navigator.serviceWorker?.ready.then(reg => reg.showNotification('Pracc em breve', { body: `${session.title} · ${session.time} (Lisboa)`, tag: key })).catch(() => {});
        }
      }
    };
    check(); const timer = window.setInterval(check, 30000); return () => window.clearInterval(timer);
  }, [sessions, enabled]);
}
