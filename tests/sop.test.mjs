import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { renderSop } from '../server/sop.mjs';
test('SOP reader has working section anchors, complete procedures and escaped document content', async () => {
  const source = await readFile(new URL('../docs/WINWIN-SOP.md', import.meta.url), 'utf8'),
    html = renderSop(source);
  for (let i = 1; i <= 17; i++) {
    assert(html.includes('href="#section-' + i + '"'));
    assert(html.includes('id="section-' + i + '"'));
  }
  for (const tag of ['ol', 'ul', 'table'])
    assert.equal(
      (html.match(new RegExp('<' + tag + '>', 'g')) || []).length,
      (html.match(new RegExp('</' + tag + '>', 'g')) || []).length,
    );
  assert(renderSop('## 1. <script>\n1. Do step\nParagraph').includes('&lt;script&gt;'));
  assert(!renderSop('## 1. <script>').includes('<script>'));
});
