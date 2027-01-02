import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

registerSW({immediate: true});

createRoot(document.getElementById('root')!).render(<App />);

const splash = document.getElementById('app-splash');
if (splash) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.requestAnimationFrame(() => {
    splash.classList.add('is-done');
    window.setTimeout(() => splash.remove(), reduce ? 0 : 220);
  });
}
