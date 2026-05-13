import { useEffect } from 'react';
import { Box, Button, Text, ThemeProvider } from '@gravity-ui/uikit';
import { useTrackerPluginContext, hostApi } from '@weavix/sdk-react';

export default function App() {
  const { theme, slot, slotContext } = useTrackerPluginContext<'issue.action'>();

  useEffect(() => {
    // Этот лог должен появиться в консоли браузера сразу после открытия плагина
    console.log('[TEST] Plugin mounted', { slot, contextKeys: slotContext ? Object.keys(slotContext) : 'none' });
  }, [slot, slotContext]);

  return (
    <ThemeProvider theme={theme}>
      <Box style={{ padding: 16 }}>
        <Text variant="header-2">✅ Плагин загружен</Text>
        <Text style={{ marginTop: 8, color: 'var(--g-color-text-secondary)' }}>
          Slot: {slot}<br />
          Context: {slotContext ? 'OK' : 'empty'}
        </Text>
        <Button
          view="action"
          style={{ marginTop: 16 }}
          onClick={() => {
            console.log('[TEST] Button clicked');
            (hostApi.close as (payload?: unknown) => Promise<void>)({});
          }}
        >
          Закрыть
        </Button