export function createStorage(mode) {
  const key = 'chesscape:'+new URL('.',location.href).pathname+':'+mode;
  return {
    key,
    load() {
      const value = localStorage.getItem(key);
      if (value === null) return null;
      const record = JSON.parse(value);
      if (record?.version !== 1 || !record.data || typeof record.data !== 'object' || Array.isArray(record.data)) throw Error('Invalid saved activity');
      return record.data;
    },
    save(data) { localStorage.setItem(key,JSON.stringify({version:1,data})); },
    clear() { localStorage.removeItem(key); },
    subscribe(fn) {
      const refresh = event=>{ if (event.key === key || event.key === null) fn(); };
      window.addEventListener('storage',refresh);
      return ()=>window.removeEventListener('storage',refresh);
    }
  };
}
