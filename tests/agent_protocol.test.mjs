import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {matchingRoster,readReply} from '../web/modes/agents/protocol.js';

const fixtures = JSON.parse(readFileSync(new URL('./fixtures/streams.json',import.meta.url)));
for (const fixture of fixtures) test(fixture.name,async ()=>{
  const bytes = new TextEncoder().encode(fixture.stream);
  const body = new ReadableStream({start(c) { for (const byte of bytes) c.enqueue(Uint8Array.of(byte)); c.close(); }});
  const result = readReply(new Response(body,{headers:{'Content-Type':'application/x-ndjson'}}),()=>{});
  if (fixture.valid) assert.ok(['result','error'].includes((await result).event));
  else await assert.rejects(result);
});
test('roster matches all public fields in arbitrary order',()=>{
  const profiles = JSON.parse(readFileSync(new URL('../docs/design/assets/agents.json',import.meta.url)));
  const rows = profiles.map(({id,name,about,elo,intro})=>({id,name,about,elo,intro})).reverse();
  assert.ok(matchingRoster(rows,profiles));
  for (const field of Object.keys(rows[0])) assert.ok(!matchingRoster([{...rows[0],[field]:true},...rows.slice(1)],profiles));
  assert.ok(!matchingRoster([rows[1],...rows.slice(1)],profiles));
  assert.ok(!matchingRoster(profiles,profiles));
});

test('reject duplicate event members including escaped equivalent keys',async ()=>{
  for (const duplicate of ['"move"',String.raw`"m\u006fve"`]) {
    const line = `{"event":"result","move":"e7e5",${duplicate}:"c7c5","about":"ok"}\n`;
    const response = new Response(line,{headers:{'Content-Type':'application/x-ndjson'}});
    await assert.rejects(readReply(response,()=>{}));
  }
});

test('preserve escaped quotes, Unicode and JSON punctuation inside commentary',async ()=>{
  const result = {event:'result',move:'e7e5',about:'棋手 says: “check”, {"move":"♞"} \\ ok'};
  const response = new Response(JSON.stringify(result)+'\n',{headers:{'Content-Type':'application/x-ndjson'}});
  assert.deepEqual(await readReply(response,()=>{}),result);
});
