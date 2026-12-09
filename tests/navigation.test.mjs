import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
test('shared navigation reveals after 5px up, resists small jitter, stays visible for forms and at page top', () => {
  const window = {};
  vm.runInNewContext(readFileSync(new URL('../public/navigation.js', import.meta.url), 'utf8'), {
    window,
    document: {},
  });
  const decide = window.WinwinNavigation.helpers.scrollDecision;
  let s = {};
  s = decide({ ...s, y: 100, delta: 8 });
  assert.equal(s.hidden, false);
  s = decide({ ...s, y: 106, delta: 6 });
  assert.equal(s.hidden, true);
  s = decide({ ...s, y: 104, delta: -2 });
  assert.equal(s.hidden, true);
  s = decide({ ...s, y: 101, delta: -3 });
  assert.equal(s.hidden, false);
  assert.equal(decide({ y: 200, delta: 25, hidden: true, locked: true }).hidden, false);
  assert.equal(decide({ y: 0, delta: -100, hidden: true }).hidden, false);
  assert.equal(decide({ y: -3, delta: -5, hidden: true }).hidden, false);
});
test('all application shells load the same navigation controller; print documents keep their separate layout', () => {
  for (const file of ['index.html', 'admin.html', 'market-preview.html']) {
    const html = readFileSync(new URL('../public/' + file, import.meta.url), 'utf8');
    assert(html.includes('/navigation.js'), file);
    assert(html.includes('/navigation.css'), file);
  }
  const demo = readFileSync(new URL('../server/demo.mjs', import.meta.url), 'utf8');
  assert(demo.includes('/navigation.js'));
  assert(demo.includes('/navigation.css'));
  const css = readFileSync(new URL('../public/navigation.css', import.meta.url), 'utf8');
  assert(css.includes('prefers-reduced-motion'));
  assert(css.includes('@media print'));
});
