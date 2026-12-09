import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const source = readFileSync(new URL('../public/quick-replies.js', import.meta.url), 'utf8');
function replies() {
  const window = {};
  vm.runInNewContext(source, { window });
  return window.WinwinQuickReplies;
}
test('quick replies are localized, role/stage specific, and unavailable on closed jobs', () => {
  const q = replies();
  for (const lang of ['th', 'en', 'zh'])
    for (const role of ['client', 'worker'])
      for (const stage of ['planning', 'accepted', 'waiting', 'near', 'handoff', 'disputed']) {
        const items = q.get(role, stage, lang);
        assert(items.length >= 4);
        assert.equal(new Set(items.map((x) => x.id)).size, items.length);
        for (const x of items) {
          assert(x.label && x.text && x.icon);
          assert(x.text.length < 500);
          if (lang !== 'th') assert(!/[\u0E00-\u0E7F]/.test(x.text + x.label));
        }
        for (const text of Object.values(q.labels(lang))) assert(!text.includes('undefined'));
      }
  assert(q.get('worker', 'near').some((x) => x.id === 'workerNear'));
  assert(!q.get('client', 'near').some((x) => x.id === 'workerNear'));
  assert(q.get('client', 'near').some((x) => x.id === 'clientTravel'));
  assert(q.get('worker', 'disputed').some((x) => x.id === 'disputed'));
  for (const status of ['done', 'completed', 'cancelled'])
    assert.equal(q.get('client', status).length, 0);
});
test('adding a reply preserves an existing draft, avoids duplicates and never truncates it', () => {
  const q = replies(),
    text = q.get('client', 'waiting', 'en')[0].text,
    old = 'Please meet at Gate A.';
  const r = q.addToDraft(old, text);
  assert.equal(r.value, old + '\n' + text);
  assert.equal(q.addToDraft(r.value, text).value, r.value);
  const long = 'x'.repeat(1995),
    limited = q.addToDraft(long, text);
  assert.equal(limited.error, 'QUICK_DRAFT_FULL');
  assert.equal(limited.value, long);
});
test('selecting a live quick reply only fills the editable draft; sending still requires explicit submit', async () => {
  const listeners = {},
    elements = new Map(),
    host = {
      isConnected: true,
      dataset: {},
      innerHTML: '',
      querySelector(k) {
        if (!elements.has(k))
          elements.set(k, {
            innerHTML: '',
            textContent: '',
            hidden: false,
            disabled: false,
            value: '',
            focus() {},
          });
        return elements.get(k);
      },
      addEventListener: (k, v) => (listeners[k] = v),
    };
  const window = { addEventListener() {} },
    document = { hidden: false, addEventListener() {} },
    ctx = {
      window,
      document,
      navigator: {},
      Intl,
      Date,
      crypto: { randomUUID: () => 'quick-reply-explicit-send' },
      setInterval: () => 1,
      clearInterval() {},
      fetch: () => Promise.resolve(),
    };
  vm.runInNewContext(source, ctx);
  vm.runInNewContext(
    readFileSync(new URL('../public/booking-live.js', import.meta.url), 'utf8'),
    ctx,
  );
  const booking = { booking: { id: 'job', status: 'waiting', role: 'client' } },
    calls = [],
    api = async (path, body) => {
      calls.push({ path, body });
      if (path.endsWith('/messages')) return { messages: [], unread: 0 };
      if (path.endsWith('/evidence')) return { evidence: [] };
      if (path.startsWith('market/')) return booking;
      return { sharing: false };
    };
  await window.WinwinLive.mount({ el: host, api, data: booking, userId: 'customer', lang: 'en' });
  const writes = () => calls.filter((c) => c.body !== undefined);
  assert.equal(writes().length, 0);
  listeners.click({
    target: {
      closest: (selector) =>
        selector === '[data-live-quick]' ? { dataset: { liveQuick: 'clientUpdate' } } : null,
    },
  });
  const draft = elements.get('[name="liveText"]').value;
  assert(draft.includes('queue position'));
  assert.equal(writes().length, 0);
  const form = { dataset: { liveForm: 'message' } };
  listeners.submit({ target: form, preventDefault() {}, stopPropagation() {} });
  for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r));
  assert.equal(writes().length, 1);
  assert.equal(writes()[0].body.text, draft);
  assert(writes()[0].path.endsWith('/messages'));
  await window.WinwinLive.unmount();
});
test('realistic quick replies match job categories and do not claim stock issues before work starts', () => {
  const q = replies();
  for (const lang of ['th', 'en', 'zh'])
    for (const role of ['client', 'worker'])
      for (const category of [
        'concert',
        'football',
        'sports',
        'fanmeet',
        'limited',
        'restaurant',
        'food',
        'exhibition',
        'popup',
        'ticket',
        'other',
      ])
        for (const stage of ['planning', 'accepted', 'waiting', 'near', 'handoff', 'disputed']) {
          const items = q.get(role, stage, lang, category);
          assert.equal(new Set(items.map((x) => x.id)).size, items.length);
          for (const item of items) {
            assert(item.text.length < 500);
            if (lang !== 'th') assert(!/[\u0E00-\u0E7F]/.test(item.text + item.label));
          }
        }
  assert(q.get('client', 'waiting', 'th', 'food').some((x) => x.id === 'clientMenu'));
  assert(q.get('worker', 'waiting', 'th', 'limited').some((x) => x.id === 'workerStock'));
  assert(!q.get('worker', 'accepted', 'th', 'limited').some((x) => x.id === 'workerStock'));
  assert(q.get('worker', 'accepted', 'th', 'restaurant').some((x) => x.id === 'workerPeople'));
  assert(q.get('client', 'near', 'th', 'concert').some((x) => x.id === 'clientZone'));
  assert.equal(q.get('worker', 'completed', 'th', 'food').length, 0);
});
