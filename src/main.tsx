import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import App from './App.tsx';
import { AdminProvider } from './context/AdminContext.tsx';
import { LanguageProvider } from './i18n/LanguageContext.tsx';
import { updatePushPipelineStatus } from './utils/sosDiagnostics.ts';
import { installRuntimeErrorCapture } from './utils/runtimeErrors.ts';
import './index.css';

installRuntimeErrorCapture();

createRoot(document.getElementById('root')!).render(
  <LanguageProvider>
    <AdminProvider>
      <App />
    </AdminProvider>
  </LanguageProvider>
);

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        updatePushPipelineStatus({ sw: reg.active ? 'SW_READY' : 'SW_REGISTERING' });
      })
      .catch((err: unknown) => {
        updatePushPipelineStatus({
          sw: 'SW_ERR',
          lastError: `SW register failed: ${err instanceof Error ? err.message : String(err)}`,
        });
      });
  });
}
