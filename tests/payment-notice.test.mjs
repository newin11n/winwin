import test from 'node:test';
import assert from 'node:assert/strict';
import { paymentNoticeSnapshot, renderPaymentNotice } from '../server/payment-notice.mjs';
test('payment notice escapes user data, reconciles customer total and never becomes a receipt', () => {
  const doc = paymentNoticeSnapshot(
    { id: 'test-booking', customer_id: 'c', worker_id: 'w', amount: 12345 },
    {
      title: '<img src=x onerror=alert(1)>',
      venue: '<script>bad()</script>',
      starts_at: Date.parse('2026-10-28T10:00:00+07:00'),
    },
    [
      { id: 'c', name: 'Customer <private>' },
      { id: 'w', name: 'Partner' },
    ],
    Date.parse('2026-10-28T00:00:00Z'),
  );
  assert.equal(doc.amount, 12345);
  assert.equal(doc.number, 'WN-test-booking');
  assert.equal(doc.qrCode, null);
  assert.equal(doc.dueAt, null);
  assert.equal(doc.paymentUrl, null);
  for (const lang of ['th', 'en', 'zh']) {
    const html = renderPaymentNotice(doc, lang);
    assert(!html.includes('<script>bad()'));
    assert(!html.includes('<img src=x'));
    assert(html.includes('&lt;private&gt;'));
    assert(html.includes('123.45'));
    assert(html.includes('print-notice'));
    assert(!html.includes('undefined'));
    assert(html.includes('/payment-notice.css'));
  }
  assert(
    renderPaymentNotice({ ...doc, bookingStatus: 'cancelled' }, 'en').includes(
      'Booking cancelled · do not pay',
    ),
  );
  assert(
    renderPaymentNotice({ ...doc, bookingStatus: 'disputed' }, 'en').includes(
      'staff review pending',
    ),
  );
  assert(renderPaymentNotice(doc, 'not-a-language').includes('lang="th"'));
});
