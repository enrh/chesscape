const fields = (value, keys) => value !== null && typeof value === 'object' &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value,key));

export function matchingRoster(rows, profiles) {
  const keys = ['about','elo','id','intro','name'];
  return Array.isArray(rows) && rows.length === profiles.length &&
    profiles.every(profile => rows.some(row => fields(row,keys) && keys.every(k => row[k] === profile[k])));
}

export async function readReply(response, onTool, signal, onTransportFailure) {
  const fail = () => { throw Error('Invalid Agent response'); };
  if (response.status !== 200 || response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/x-ndjson' || !response.body) fail();
  const decoder = new TextDecoder('utf-8',{fatal:true});
  const reader = response.body.getReader();
  const cancel = () => { reader.cancel().catch(()=>{}); };
  signal?.addEventListener('abort',cancel,{once:true});
  const counts = {legal_moves:0,stockfish:0};
  let buffer = '', terminal = null;
  function accept(line) {
    if (terminal) fail();
    const item = JSON.parse(line);
    // Events are flat objects. Ignore string contents and count every member,
    // including duplicate or escaped names that JSON.parse merged.
    const structure = line.replace(/"(?:[^"\\]|\\[\s\S])*"/gu,'');
    if (!item || structure.split(':').length - 1 !== Object.keys(item).length) fail();
    if (item?.event === 'tool' && fields(item,['event','tool','status']) && typeof item.tool === 'string' && Object.hasOwn(counts,item.tool)) {
      if (item.status === 'started') counts[item.tool]++;
      else if (item.status === 'complete' && counts[item.tool]) counts[item.tool]--;
      else fail();
      onTool(item);
    } else if (item?.event === 'result' && fields(item,['event','move','about']) &&
      typeof item.move === 'string' && typeof item.about === 'string' && item.about.trim() && !Object.values(counts).some(Boolean)) terminal = item;
    else if (item?.event === 'error' && fields(item,['event','category']) && typeof item.category === 'string') terminal = item;
    else fail();
  }
  try {
    while (true) {
      signal?.throwIfAborted();
      let chunk;
      try { chunk = await reader.read(); }
      catch (error) { if (!signal?.aborted) onTransportFailure?.(); throw error; }
      signal?.throwIfAborted();
      const {done,value} = chunk;
      if (done) break;
      buffer += decoder.decode(value,{stream:true});
      let end;
      while ((end = buffer.indexOf('\n')) !== -1) {
        accept(buffer.slice(0,end));
        buffer = buffer.slice(end+1);
      }
    }
    if (buffer + decoder.decode() || !terminal) fail();
    return terminal;
  } catch (error) {
    await reader.cancel().catch(()=>{});
    throw error;
  } finally { signal?.removeEventListener('abort',cancel); reader.releaseLock(); }
}
