import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { firstUse, loadMapLibre } from '../app/maplibre.ts';

const state = async (promise: Promise<void>): Promise<boolean> => {
  let done = false;
  void promise.then(() => (done = true));
  await setImmediate();
  return done;
};

test('firstUse resolves at once for a page already in use', async () => {
  assert.equal(await state(firstUse(new EventTarget(), true)), true);
});

test('firstUse waits for the first sign of use', async () => {
  for (const type of ['pointerdown', 'keydown', 'wheel', 'scroll', 'click']) {
    const target = new EventTarget();
    const used = firstUse(target, false);
    target.dispatchEvent(new Event('mousemove'));
    assert.equal(await state(used), false, `${type}: resolved too early`);
    target.dispatchEvent(new Event(type));
    assert.equal(await state(used), true, type);
  }
});

test('firstUse removes every listener after the first one', async (t) => {
  const target = new EventTarget();
  const added = t.mock.method(target, 'addEventListener');
  const used = firstUse(target, false);
  const signals = added.mock.calls.map((call) => (call.arguments[2] as AddEventListenerOptions).signal);
  assert.equal(signals.length, 5);
  target.dispatchEvent(new Event('wheel'));
  await used;
  assert.ok(signals.every((signal) => signal?.aborted));
});

test('loadMapLibre waits for use unless asked for at once', async (t) => {
  const window = new EventTarget();
  const added = t.mock.method(window, 'addEventListener');
  Object.assign(globalThis, { window });
  t.after(() => Reflect.deleteProperty(globalThis, 'window'));
  // Only the listening matters here, not whether the library loads under Node.
  const asked = loadMapLibre(true).catch(() => {});
  assert.equal(added.mock.callCount(), 0);
  void loadMapLibre();
  assert.equal(added.mock.callCount(), 5);
  await asked;
});
