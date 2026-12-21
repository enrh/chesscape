import test from 'node:test';
import assert from 'node:assert/strict';
import {createStorage} from '../web/storage.js';

test('records separate application path and mode, validate version, and notify only while subscribed',()=>{
  const data = new Map();
  globalThis.window = new EventTarget();
  globalThis.location = new URL('https://example.test/club/chess/#open');
  globalThis.localStorage = {
    getItem:key=>data.get(key)??null,
    setItem:(key,value)=>data.set(key,value),
    removeItem:key=>data.delete(key)
  };
  const open=createStorage('open'), vision=createStorage('vision');
  open.save({moves:['e2e4']});
  assert.equal(vision.load(),null);
  globalThis.location=new URL('https://example.test/other/');
  const other=createStorage('open');
  assert.equal(other.load(),null);
  assert.deepEqual(open.load(),{moves:['e2e4']});
  let calls=0;
  const unsubscribe=open.subscribe(()=>calls++);
  function notify(key) {
    window.dispatchEvent(Object.assign(new Event('storage'),{key}));
  }
  notify(vision.key);
  notify(other.key);
  assert.equal(calls,0);
  notify(null);
  notify(open.key);
  unsubscribe();
  notify(open.key);
  assert.equal(calls,2);
  for (const invalid of ['','null','{"version":2,"data":{}}','{"version":1,"data":[]}']) {
    data.set(open.key,invalid);
    assert.throws(()=>open.load());
  }
  vision.save({hits:0});
  open.clear();
  assert.equal(open.load(),null);
  assert.deepEqual(vision.load(),{hits:0});
});
