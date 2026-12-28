import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { keepScreenAwake } from '../src/wake-lock.js';

function fakeTarget() {
 const listeners = new Map();
 return {
  addEventListener(type, fn) {
   if (!listeners.has(type)) listeners.set(type, new Set());
   listeners.get(type).add(fn);
  },
  removeEventListener(type, fn) {
   listeners.get(type)?.delete(fn);
  },
  emit(type) {
   for (const fn of [...(listeners.get(type) || [])]) fn();
  },
  count(type) {
   return listeners.get(type)?.size || 0;
  },
 };
}

function fakeLock() {
 const target = fakeTarget();
 return {
  released: false,
  releaseCalls: 0,
  addEventListener: target.addEventListener,
  async release() {
   this.releaseCalls++;
   if (!this.released) {
    this.released = true;
    target.emit('release');
   }
  },
  systemRelease() {
   this.released = true;
   target.emit('release');
  },
 };
}

const flush = () => new Promise(resolve => setImmediate(resolve));

test('acquires screen wake lock when visible and releases on cleanup', async () => {
 const doc = { ...fakeTarget(), hidden: false };
 const win = fakeTarget();
 const locks = [];
 const nav = {
  wakeLock: {
   async request(type) {
    assert.equal(type, 'screen');
    const lock = fakeLock();
    locks.push(lock);
    return lock;
   },
  },
 };

 const stop = keepScreenAwake(nav, doc, win);
 await flush();
 assert.equal(locks.length, 1);
 assert.equal(locks[0].released, false);

 stop();
 await flush();
 assert.equal(locks[0].released, true);
 assert.equal(doc.count('visibilitychange'), 0);
 assert.equal(win.count('pointerdown'), 0);
 assert.equal(win.count('keydown'), 0);
});

test('releases wake lock when hidden and reacquires when visible again', async () => {
 const doc = { ...fakeTarget(), hidden: false };
 const win = fakeTarget();
 const locks = [];
 const nav = {
  wakeLock: {
   async request() {
    const lock = fakeLock();
    locks.push(lock);
    return lock;
   },
  },
 };

 const stop = keepScreenAwake(nav, doc, win);
 await flush();
 assert.equal(locks.length, 1);

 doc.hidden = true;
 doc.emit('visibilitychange');
 await flush();
 assert.equal(locks[0].released, true);

 doc.hidden = false;
 doc.emit('visibilitychange');
 await flush();
 assert.equal(locks.length, 2);
 assert.equal(locks[1].released, false);

 // System-initiated release (e.g. battery saver) allows later re-acquisition on gesture.
 locks[1].systemRelease();
 win.emit('pointerdown');
 await flush();
 assert.equal(locks.length, 3);
 assert.equal(locks[2].released, false);

 stop();
});

test('retries wake lock on user gesture if initial automatic request is rejected', async () => {
 const doc = { ...fakeTarget(), hidden: false };
 const win = fakeTarget();
 let attempts = 0;
 const locks = [];
 const nav = {
  wakeLock: {
   async request() {
    attempts++;
    if (attempts === 1) throw new Error('NotAllowedError');
    const lock = fakeLock();
    locks.push(lock);
    return lock;
   },
  },
 };

 const stop = keepScreenAwake(nav, doc, win);
 await flush();
 assert.equal(attempts, 1);
 assert.equal(locks.length, 0);

 win.emit('pointerdown');
 await flush();
 assert.equal(attempts, 2);
 assert.equal(locks.length, 1);
 assert.equal(locks[0].released, false);

 // Further gestures do not create duplicate locks while active.
 win.emit('pointerdown');
 await flush();
 assert.equal(attempts, 2);

 stop();
});

test('cancels in-flight wake lock request if disposed or hidden before resolution', async () => {
 const doc = { ...fakeTarget(), hidden: false };
 const win = fakeTarget();
 let resolveLock;
 const lock = fakeLock();
 const nav = {
  wakeLock: {
   request() {
    return new Promise(resolve => {
     resolveLock = () => resolve(lock);
    });
   },
  },
 };

 const stop = keepScreenAwake(nav, doc, win);
 stop();
 resolveLock();
 await flush();
 assert.equal(lock.released, true);
});

test('degrades silently when Wake Lock API is unavailable', () => {
 const doc = { ...fakeTarget(), hidden: false };
 const win = fakeTarget();
 const stop = keepScreenAwake({}, doc, win);
 assert.equal(typeof stop, 'function');
 stop();
 assert.equal(doc.count('visibilitychange'), 0);
});

test('Android MainActivity enables FLAG_KEEP_SCREEN_ON without extra permissions', async () => {
 const activity = await readFile('android/app/src/main/java/fr/calons/app/MainActivity.java', 'utf8');
 assert.match(activity, /FLAG_KEEP_SCREEN_ON/);
 const manifest = await readFile('android/app/src/main/AndroidManifest.xml', 'utf8');
 assert.doesNotMatch(manifest, /WAKE_LOCK/);
});
