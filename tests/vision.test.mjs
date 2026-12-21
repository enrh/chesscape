import test from 'node:test';
import assert from 'node:assert/strict';
import {answer, darkSquare, newSession, validSession} from '../web/modes/vision/session.js';

test('perspective is chosen on session start and stays fixed across answers', () => {
  for (const [pref, roll, expected] of [['white',.9,'white'],['black',0,'black'],
    ['random',.49,'white'],['random',.5,'black']]) {
    const start = newSession(pref, false, () => roll);
    assert.equal(start.orientation, expected);
    assert.ok(validSession(start));
    const miss = answer(start, start.target === 'a1' ? 'a2' : 'a1');
    assert.deepEqual(miss, {...start, attempts:1, feedback:'miss'});
    const hit = answer(miss, miss.target, () => roll);
    assert.equal(hit.orientation, expected);
    assert.equal(hit.attempts, 2);
    assert.equal(hit.hits, 1);
    assert.notEqual(hit.target, miss.target);
    assert.ok(validSession(hit));
  }
});

test('all other targets are reachable after each hit, and tile colors alternate', () => {
  for (let i = 0; i < 64; i++) {
    const session = newSession('white', false, () => i / 64);
    assert.equal(darkSquare(session.target), (Math.floor(i / 8) + i % 8) % 2 === 0);
    const targets = new Set(Array.from({length:63}, (_, j) =>
      answer(session, session.target, () => (j + .5) / 63).target));
    assert.equal(targets.size, 63);
    assert.ok(!targets.has(session.target));
  }
});

test('reject malformed scores, feedback, target and orientation', () => {
  for (const change of [{hits:1}, {attempts:-1}, {feedback:'miss'}, {target:'a9'},
    {orientation:'random'}, {coordinates:1}, {attempts:1.5}]) {
    assert.ok(!validSession({...newSession(), ...change}));
  }
});
