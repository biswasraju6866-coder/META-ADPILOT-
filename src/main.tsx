import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {AppErrorBoundary} from './components/AppErrorBoundary.tsx';
import './index.css';

function renderBootFallback(message: string) {
  const rootEl = document.getElementById('root');
  if (!rootEl || rootEl.childElementCount > 0) return;

  const wrapper = document.createElement('div');
  wrapper.style.cssText =
    'min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0B3C96;color:#F8FAFC;font-family:"Plus Jakarta Sans",sans-serif;padding:24px;box-sizing:border-box;';

  const card = document.createElement('div');
  card.style.cssText =
    'max-width:460px;width:100%;background:#0E3B82;border:1px solid rgba(56,189,248,0.4);border-radius:16px;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,0.4);';

  const title = document.createElement('h1');
  title.textContent = 'AdPilot could not finish loading';
  title.style.cssText = 'margin:0;font-size:16px;font-weight:700;color:#fff;';

  const detail = document.createElement('p');
  detail.textContent = message || 'A script failed to load. Please reload the page.';
  detail.style.cssText = 'margin:8px 0 0;font-size:12px;line-height:1.5;color:#DBEAFE;word-break:break-word;';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Reload App';
  btn.style.cssText =
    'margin-top:16px;background:#2473EE;color:#fff;border:none;border-radius:10px;padding:10px 16px;font-size:12px;font-weight:700;cursor:pointer;';
  btn.addEventListener('click', () => window.location.reload());

  card.append(title, detail, btn);
  wrapper.appendChild(card);
  rootEl.replaceChildren(wrapper);
}

window.addEventListener('error', (event) => {
  renderBootFallback(event.error?.message || event.message);
});

window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  renderBootFallback(reason instanceof Error ? reason.message : String(reason || ''));
});

try {
  const rootEl = document.getElementById('root');
  if (!rootEl) {
    throw new Error('Root container element was not found.');
  }
  createRoot(rootEl).render(
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  );
} catch (err) {
  renderBootFallback(err instanceof Error ? err.message : String(err));
}
