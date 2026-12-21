import test from 'node:test';
import assert from 'node:assert/strict';
import {readReply} from '../web/modes/agents/protocol.js';

const result = {event:'result',move:'e7e5',about:'Un peón ♟'};
const bytes = new TextEncoder().encode(JSON.stringify(result)+'\n');
const response = body => new Response(body,{headers:{'Content-Type':'application/x-ndjson'}});

test('UTF-8 split inside a character and a line, including invalid sequences',async ()=>{
  for (const bad of [false,true]) {
    const stream = new ReadableStream({start(c) {
      for (const byte of bytes) c.enqueue(Uint8Array.of(bad && byte===0xc3 ? 0xff : byte));
      c.close();
    }});
    const promise = readReply(response(stream),()=>{});
    if (bad) await assert.rejects(promise);
    else assert.deepEqual(await promise,result);
  }
});

test('aborting after result discards it and cancels its reader',async ()=>{
  let cancelled = false;
  const stream = new ReadableStream({start(c){c.enqueue(bytes)},cancel(){cancelled=true}});
  const controller = new AbortController();
  const promise = readReply(response(stream),()=>{},controller.signal);
  await Promise.resolve();
  controller.abort();
  await assert.rejects(promise);
  assert.equal(cancelled,true);
});
