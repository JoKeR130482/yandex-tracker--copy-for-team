import { TrackerPluginProvider, hostApi } from '@weavix/sdk-react';
import { createRoot } from 'react-dom/client';
import App from './App';

const root = createRoot(document.getElementById('root')!);

root.render(
  <TrackerPluginProvider
    autoResize={true}
    fallback={<div style={{ padding: 16 }}>Загрузка...</div>}
    errorFallback={(error) => (
      <div style={{ padding: 16, color: 'var(--g-color-text-danger)', fontFamily: 'sans-serif' }}>
        <h3 style={{ margin: '0 0 8px' }}>Ошибка инициализации плагина</h3>
        <pre style={{
          background: '#f5f5f5',
          padding: 8,
          borderRadius: 4,
          fontSize: 12,
          whiteSpace: 'pre-wrap',
          maxHeight: 200,
          overflow: 'auto'
        }}>
          {error.message}
        </pre>
        <button
          onClick={() => {
            // TS не знает контекст слота в main.tsx, поэтому явно приводим тип
            (hostApi.close as (payload?: unknown) => Promise<void>)({});
          }}
          style={{
            marginTop: 12,
            padding: '6px 12px',
            cursor: 'pointer',
            background: 'var(--g-color-base-brand)',
            color: '#fff',
            border: 'none',
            borderRadius: 4
          }}
        >
          Закрыть
        </button>
      </div>
    )}
  >
    <App />
  </TrackerPluginProvider>
);