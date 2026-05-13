import { useCallback, useEffect, useState } from 'react';

import '@gravity-ui/uikit/styles/fonts.css';
import '@gravity-ui/uikit/styles/styles.css';
import { Box, Button, Checkbox, Select, TextInput, TextArea, Text, ThemeProvider } from '@gravity-ui/uikit';

import { hostApi, trackerApi, uiApi, useTrackerPluginContext } from '@weavix/sdk-react';

interface UserOption { value: string; label: string; }
interface TaskContext {
  key: string; summary: string; description?: string;
  queue?: string | { key?: string }; type?: string | { key?: string }; priority?: string | { key?: string };
  tags?: any[]; components?: any[]; followers?: any[]; values?: Record<string, any>;
  deadline?: string; estimate?: string; sprint?: string | { key?: string };
}

export default function App() {
  const { theme, slot, slotContext } = useTrackerPluginContext<'issue.action'>();
  const [issue, setIssue] = useState<TaskContext | null>(null);
  const [queueKey, setQueueKey] = useState('');
  const [initialized, setInitialized] = useState(false);

  const [queueUsers, setQueueUsers] = useState<UserOption[]>([]);
  const [searchResults, setSearchResults] = useState<UserOption[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);

  const [manualInput, setManualInput] = useState('');
  const [selectedLogins, setSelectedLogins] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  // 1. Инициализация контекста задачи
  useEffect(() => {
    console.log('[Plugin] init', { slot, contextKeys: slotContext ? Object.keys(slotContext) : null });
    if (slot === 'issue.action' && slotContext) {
      const ctx = slotContext as unknown as TaskContext;
      setIssue(ctx);
      const qKey = typeof ctx.queue === 'string' ? ctx.queue : ctx.queue?.key || '';
      setQueueKey(qKey);
      console.log('[Plugin] issue loaded:', ctx.key, 'queue:', qKey);
      setInitialized(true);
      uiApi.toaster.add({ title: 'Плагин готов', theme: 'success', content: `Задача: ${ctx.key}` });
    }
  }, [slot, slotContext]);

  // 2. Загрузка команды очереди
  useEffect(() => {
    if (!initialized || !queueKey) return;
    setLoadingQueue(true);
    console.log('[Plugin] loading team for queue:', queueKey);
    trackerApi.v3.get['/queues/{id}/teamUsers']({ pathParams: { id: queueKey } })
      .then((res: unknown) => {
        const list = Array.isArray(res) ? res : [];
        const mapped = list.map((u: any) => ({
          value: u.login,
          label: `${u.firstName || ''} ${u.lastName || ''} (${u.login})`.trim() || u.login,
        }));
        setQueueUsers(mapped);
        setSearchResults(mapped);
        console.log('[Plugin] team loaded:', mapped.length);
      })
      .catch((e) => {
        console.error('[Plugin] team error:', e);
        uiApi.toaster.add({ title: 'Ошибка загрузки команды', theme: 'warning' });
      })
      .finally(() => setLoadingQueue(false));
  }, [queueKey, initialized]);

  // 3. Debounce-поиск пользователей (≥2 символа, 300мс)
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (searchQuery.length >= 2) {
        setLoadingSearch(true);
        console.log('[Plugin] searching users:', searchQuery);
        try {
          const res = await trackerApi.v3.get['/users']({ queryParams: { query: searchQuery, perPage: 20 } } as any);
          const list = Array.isArray(res) ? res : [];
          setSearchResults(list.map((u: any) => ({
            value: u.login,
            label: `${u.firstName || ''} ${u.lastName || ''} (${u.login})`.trim() || u.login,
          })));
          console.log('[Plugin] search results:', list.length);
        } catch (e) {
          console.error('[Plugin] search error:', e);
          setSearchResults([]);
        } finally { setLoadingSearch(false); }
      } else if (!searchQuery) {
        setSearchResults(queueUsers);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, queueUsers]);

  // 4. Парсинг ручного ввода
  const parseManual = useCallback(() => {
    const parsed = manualInput.split(/[,\n\s;]+/).map(l => l.trim().replace(/^@/, '')).filter(Boolean);
    if (!parsed.length) return;
    console.log('[Plugin] parsed manual input:', parsed);
    setSelectedLogins(prev => [...new Set([...prev, ...parsed])]);
    setManualInput('');
  }, [manualInput]);

  // 5. Управление выбором
  const removeLogin = useCallback((l: string) => setSelectedLogins(prev => prev.filter(x => x !== l)), []);
  const toggleUser = useCallback((l: string) => setSelectedLogins(prev => prev.includes(l) ? prev.filter(x => x !== l) : [...prev, l]), []);

  // 6. Создание задач
  const handleCopy = useCallback(async () => {
    if (!issue || !selectedLogins.length) {
      uiApi.toaster.add({ title: 'Ошибка', theme: 'danger', content: 'Выберите исполнителей' });
      return;
    }
    setLoading(true); setErrors([]);
    let success = 0; const errs: string[] = [];

    const base: Record<string, any> = {
      queue: queueKey, summary: issue.summary, description: issue.description || '',
      type: typeof issue.type === 'string' ? issue.type : issue.type?.key,
      priority: typeof issue.priority === 'string' ? issue.priority : issue.priority?.key,
      tags: issue.tags?.map((t: any) => typeof t === 'string' ? t : t.key || t.name).filter(Boolean),
      components: issue.components?.map((c: any) => c.key || c.id || c).filter(Boolean),
      followers: issue.followers?.map((f: any) => f.login || f.key || f).filter(Boolean),
      customFields: issue.values ? Object.fromEntries(Object.entries(issue.values).map(([k, v]) => [k, (v as any).value ?? v])) : undefined,
      deadline: issue.deadline, estimate: issue.estimate,
      sprint: typeof issue.sprint === 'string' ? issue.sprint : issue.sprint?.key,
    };

    for (const login of selectedLogins) {
      try {
        console.log('[Plugin] creating issue for:', login);
        await trackerApi.v3.post['/issues']({ bodyParams: { ...base, assignee: login } } as any);
        success++;
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error(`[Plugin] error for ${login}:`, msg);
        errs.push(`${login}: ${msg}`);
      }
    }

    if (errs.length) setErrors(errs);
    setLoading(false);

    uiApi.toaster.add({
      title: success > 0 ? (success === selectedLogins.length ? 'Успех' : 'Частичный успех') : 'Не создано',
      theme: success === selectedLogins.length ? 'success' : 'warning',
      content: `Создано: ${success} из ${selectedLogins.length}`
    });
    if (errs.length) uiApi.toaster.add({ title: 'Ошибки', theme: 'danger', content: errs.join('\n') });

    if (success === selectedLogins.length && !errs.length) {
      console.log('[Plugin] closing popup');
      (hostApi.close as (p?: unknown) => Promise<void>)({});
    }
  }, [selectedLogins, issue, queueKey]);

  // Заглушка до инициализации
  if (!initialized || !issue) {
    return <ThemeProvider theme={theme}><Box style={{padding:16}}><Text color="secondary">Инициализация...</Text></Box></ThemeProvider>;
  }

  return (
    <ThemeProvider theme={theme}>
      <Box style={{ padding: 16, maxWidth: 500, minWidth: 340 }}>
        <Text variant="header-2" style={{marginTop:0, marginBottom:8}}>Копировать задачу</Text>
        <Text style={{marginBottom:16}}><strong>{issue.summary || issue.key}</strong> ({issue.key})</Text>

        <Text variant="subheader-2" style={{display:'block', marginBottom:6}}>Поиск исполнителей</Text>
        <Box style={{marginBottom:8, width:'100%'}}>
          <TextInput placeholder="Имя, фамилия или логин (≥2 символа)" value={searchQuery} onChange={(e)=>setSearchQuery(e.target.value)} disabled={loading} style={{width:'100%'}}/>
        </Box>
        <Box style={{marginBottom:12, width:'100%'}}>
          <Select multiple filterable={false} value={selectedLogins} onUpdate={(v:string[])=>setSelectedLogins(v)} options={searchResults} loading={loadingSearch} placeholder={loadingSearch?'Поиск...':'Выберите...'} disabled={loading} width="max"/>
        </Box>

        <Text variant="subheader-2" style={{display:'block', marginBottom:8}}>Команда очереди</Text>
        <Box style={{marginBottom:16, maxHeight:100, overflowY:'auto', border:'1px solid var(--g-color-line-generic)', borderRadius:8, padding:8}}>
          {loadingQueue ? <Text color="secondary">Загрузка...</Text> : queueUsers.length===0 ? <Text color="secondary">Пусто</Text> : queueUsers.slice(0,10).map(u=>(
            <Checkbox key={u.value} content={u.label} checked={selectedLogins.includes(u.value)} onChange={()=>toggleUser(u.value)} style={{display:'block',marginBottom:4}}/>
          ))}
        </Box>

        <Text variant="subheader-2" style={{display:'block', marginBottom:6}}>Ручной ввод</Text>
        <Box style={{marginBottom:8, width:'100%'}}>
          <TextArea placeholder="user1, user2\n@user3" value={manualInput} onChange={(e:React.ChangeEvent<HTMLTextAreaElement>)=>setManualInput(e.target.value)} rows={2} disabled={loading}/>
        </Box>
        <Box style={{display:'flex', gap:8, marginBottom:16}}>
          <Button size="s" onClick={parseManual} disabled={!manualInput.trim()||loading}>Добавить</Button>
          {selectedLogins.length>0 && <Button size="s" view="flat" onClick={()=>setSelectedLogins([])} disabled={loading}>Очистить</Button>}
        </Box>

        {selectedLogins.length>0 && (
          <Box style={{ marginBottom: 16 }}>
            <Text variant="subheader-2" style={{ display: 'block', marginBottom: 6 }}>Выбранные ({selectedLogins.length})</Text>
            <Box style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {selectedLogins.map(l => (
                <Box key={l} style={{ display:'inline-flex', alignItems:'center', gap:6, padding:'4px 8px', backgroundColor:'var(--g-color-base-selection)', borderRadius:6, fontSize:13 }}>
                  <span>{l}</span>
                  <button type="button" onClick={()=>removeLogin(l)} style={{background:'none',border:'none',cursor:'pointer',color:'var(--g-color-text-secondary)',fontSize:16,padding:0}}>×</button>
                </Box>
              ))}
            </Box>
          </Box>
        )}

        {errors.length>0 && (
          <Box style={{marginBottom:12, padding:10, backgroundColor:'var(--g-color-base-danger-light)', borderRadius:8, color:'var(--g-color-text-danger)', whiteSpace:'pre-line', fontSize:13}}>
            {errors.join('\n')}
          </Box>
        )}

        <Button view="action" size="m" loading={loading} onClick={handleCopy} disabled={!selectedLogins.length||loading} width="max">
          Создать полные копии
        </Button>
      </Box>
    </ThemeProvider>
  );
}