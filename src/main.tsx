import { TrackerPluginProvider, hostApi } from '@weavix/sdk-react';
import { createRoot } from 'react-dom/client';
import App from './App';

const root = createRoot(document.getElementById('root')!);

root.render(
  <TrackerPluginProvider
    autoResize={true}
    fallback={<div style={{ padding: 16 }}>Загрузка плагина...</div>}
    errorFallback={(error) => (
      <div style={{ padding: 16, color: 'var(--g-color-text-danger)' }}>
        <h3 style={{ margin: '0 0 8px' }}>Ошибка инициализации</h3>
        <pre style={{ background: '#f5f5f5', padding: 8, borderRadius: 4, fontSize: 12 }}>{error.message}</pre>
        <button
          onClick={() => (hostApi.close as (p?: unknown) => Promise<void>)({})}
          style={{ marginTop: 12, padding: '6px 12px', cursor: 'pointer', background: 'var(--g-color-base-brand)', color: '#fff', border: 'none', borderRadius: 4 }}
        >
          Закрыть
        </button>
      </div>
    )}
  >
    <App />
  </TrackerPluginProvider>
);