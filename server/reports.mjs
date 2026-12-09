import { AuthError } from './auth.mjs';
import { createHash } from 'node:crypto';
import { weeklyPayoutProjection } from './payout-schedule.mjs';
export function reportPeriod(query, now = Date.now()) {
  const current = new Date(now + 7 * 3600000).getUTCFullYear(),
    year = Number(query.year || current),
    month = query.month ? Number(query.month) : null,
    role = query.role || 'worker';
  if (
    !Number.isInteger(year) ||
    year < 2020 ||
    year > current ||
    (month !== null && (!Number.isInteger(month) || month < 1 || month > 12)) ||
    !['worker', 'customer'].includes(role)
  )
    throw new AuthError(400, 'REPORT_INVALID');
  if (query.week) {
    if (query.month || !/^\d{4}-\d{2}-\d{2}$/.test(query.week))
      throw new AuthError(400, 'REPORT_INVALID');
    const start = Date.parse(query.week + 'T00:00:00+07:00'),
      local = new Date(start + 7 * 3600000);
    if (
      !Number.isFinite(start) ||
      local.toISOString().slice(0, 10) !== query.week ||
      local.getUTCDay() !== 1 ||
      local.getUTCFullYear() < 2020 ||
      local.getUTCFullYear() > current
    )
      throw new AuthError(400, 'REPORT_INVALID');
    const end = start + 7 * 86400000,
      fmt = (n) => new Date(n).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok' });
    return {
      year: local.getUTCFullYear(),
      month: null,
      week: query.week,
      kind: 'week',
      role,
      start,
      end,
      label: fmt(start) + ' – ' + fmt(end - 1),
    };
  }
  const start = Date.UTC(year, month ? month - 1 : 0, 1) - 7 * 3600000,
    end =
      Date.UTC(
        month === 12 ? year + 1 : month ? year : year + 1,
        month && month !== 12 ? month : 0,
        1,
      ) -
      7 * 3600000;
  return {
    year,
    month,
    kind: month ? 'month' : 'year',
    role,
    start,
    end,
    label: month ? `${String(month).padStart(2, '0')}/${year + 543}` : String(year + 543),
  };
}
export class ReportService {
  constructor(a, m) {
    this.a = a;
    this.m = m;
  }
  build(raw, query) {
    const user = this.a.session(raw).user_id,
      p = reportPeriod(query, this.a.clock()),
      account = this.a.get('SELECT name FROM users WHERE id=?', user),
      column = p.role === 'worker' ? 'worker_id' : 'customer_id';
    // Worker reports reconcile by proposed payout date; never treat completion as actual receipt.
    const bookings = this.a.db
      .prepare(
        `SELECT b.*,p.title,p.starts_at FROM market_bookings b JOIN market_posts p ON p.id=b.post_id WHERE b.${column}=? ${p.role === 'worker' ? "AND b.status='completed'" : 'AND p.starts_at>=? AND p.starts_at<?'} ORDER BY p.starts_at,b.id`,
      )
      .all(...(p.role === 'worker' ? [user] : [user, p.start, p.end]));
    const rows = bookings
      .map((b) => {
        const round = p.role === 'worker' ? weeklyPayoutProjection(b.updated_at) : {},
          plannedPayoutAt = round.plannedPayoutAt ?? null;
        const q = this.m.time.aggregateFees(b.id);
        return {
          id: b.id,
          title: b.title,
          date: plannedPayoutAt ?? b.starts_at,
          jobStartsAt: b.starts_at,
          ...round,
          plannedPayoutAt,
          status: b.status,
          gross: q?.gross ?? b.amount,
          fee: q?.feeGross ?? null,
          projectedNet: q?.workerBeforeWithholding ?? null,
        };
      })
      .filter((r) => r.date >= p.start && r.date < p.end);
    const doc = reportSnapshot(p, account.name, user, rows, this.a.clock());
    if (p.role === 'worker') {
      const bank = this.a.get(
        'SELECT bank_code,last_digits,status FROM worker_banks WHERE user_id=?',
        user,
      );
      doc.payout.bank = bank
        ? { code: bank.bank_code, lastDigits: bank.last_digits, status: bank.status }
        : null;
      doc.payout.held = this.a.db
        .prepare(
          "SELECT b.id,b.status,p.title FROM market_bookings b JOIN market_posts p ON p.id=b.post_id WHERE b.worker_id=? AND b.status NOT IN ('completed','cancelled') ORDER BY b.created_at DESC",
        )
        .all(user)
        .map((b) => ({
          id: b.id,
          title: b.title,
          reason: b.status === 'disputed' ? 'disputed' : 'unfinished',
        }));
    }
    return doc;
  }
}
export function reportSnapshot(period, name, user, rows, now, demo = false) {
  const projected = { gross: 0, fee: 0, net: 0, count: 0 };
  for (const r of rows)
    if (r.status !== 'cancelled') {
      projected.gross += r.gross;
      projected.fee = projected.fee === null || r.fee === null ? null : projected.fee + r.fee;
      projected.net =
        projected.net === null || r.projectedNet === null ? null : projected.net + r.projectedNet;
      projected.count++;
    }
  return {
    version: 1,
    number: `${demo ? 'DEMO-' : ''}WS-${createHash('sha256').update(user).digest('hex').slice(0, 10)}-${period.role}-${period.year}${period.week ? '-W-' + period.week : period.month ? '-' + String(period.month).padStart(2, '0') : ''}`,
    period,
    name,
    generatedAt: now,
    demo,
    mode: 'agreement_only',
    paymentsEnabled: false,
    actual: { status: 'unavailable', gross: null, fee: null, withholding: null, net: null },
    certificate50Tawi: {
      available: false,
      reason: 'No verified payment/withholding records or authorized issuer configured',
    },
    projected,
    rows,
    payout: {
      bank: null,
      held: [],
      status: 'not_enabled',
      rounds:
        period.role === 'worker'
          ? [
              ...new Set(
                rows
                  .filter((r) => r.status === 'completed')
                  .map((r) => r.plannedPayoutAt ?? r.date),
              ),
            ]
              .sort((a, b) => a - b)
              .map((at) => {
                const items = rows.filter(
                  (r) => (r.plannedPayoutAt ?? r.date) === at && r.status === 'completed',
                );
                return {
                  plannedPayoutAt: at,
                  cutoffAt: at - 2 * 86400000 - 1,
                  count: items.length,
                  net: items.some((r) => r.projectedNet === null)
                    ? null
                    : items.reduce((n, r) => n + r.projectedNet, 0),
                  jobs: items.map((r) => ({
                    id: r.id,
                    title: r.title,
                    eligibleAt: r.payoutEligibleAt ?? null,
                  })),
                };
              })
          : [],
    },
  };
}
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const money = (n) =>
  n === null
    ? 'ยังไม่มีข้อมูลยืนยัน'
    : (n / 100).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const date = (n) => new Date(n).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
export function renderReport(d) {
  const income = d.period.role === 'worker',
    title =
      (income ? 'สรุปรายรับ' : 'สรุปรายจ่าย') +
      (d.period.week ? 'ประจำสัปดาห์' : d.period.month ? 'ประจำเดือน' : 'ประจำปี'),
    states = {
      completed: 'งานเสร็จแล้ว',
      cancelled: 'ยกเลิก',
      disputed: 'ข้อพิพาท',
      accepted: 'ตอบรับแล้ว',
      waiting: 'ต่อคิว',
      near: 'ใกล้ถึงคิว',
      handoff: 'รอยืนยัน',
    };
  return `<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} ${esc(d.period.label)} · Winwin</title><link rel="stylesheet" href="/reports.css"><script src="/payment-notice.js" defer></script></head><body><main class="report"><header><img class="logo" src="/winwin-logo.jpg" alt="Winwin"><p class="badge">${d.demo ? 'ข้อมูลสมมติสำหรับทดลอง · ' : ''}รายงานตามข้อตกลง · ยังไม่มีข้อมูลรับ–จ่ายเงินจริง</p><h1>${title} ${esc(d.period.label)}</h1><p>เลขที่รายงาน ${esc(d.number)} · ฉบับข้อมูล ณ ${date(d.generatedAt)}</p></header>${d.archive ? '<section class="badge">ฉบับเก็บถาวร R' + d.archive.revision + ' · ' + (d.archive.stage === 'interim_projection' ? 'ระหว่างงวด' : 'สิ้นงวดตามแผน') + '<br>เหตุผล: ' + esc(d.archive.reason) + '<br>SHA-256: ' + esc(d.archive.hash) + '</section>' : ''}<dl><dt>เจ้าของรายงาน</dt><dd>${esc(d.name)}</dd><dt>บทบาท</dt><dd>${income ? 'ผู้รับงาน' : 'ผู้จ้าง'}</dd><dt>ช่วงรายการ (เวลาไทย)</dt><dd>${date(d.period.start)} – ${date(d.period.end - 1)}</dd><dt>ผู้จัดทำข้อมูล</dt><dd>Winwin · ระบบแพลตฟอร์ม (ยังไม่ตั้งค่าผู้ออกเอกสารภาษี)</dd></dl><section class="warning"><strong>สถานะเอกสาร</strong><p>ใช้ตรวจสอบรายการในแพลตฟอร์มเท่านั้น ยังไม่ใช่หลักฐานรับเงินจริง ใบเสร็จ ใบกำกับภาษี หนังสือรับรองการหักภาษี ณ ที่จ่าย (50 ทวิ) หรือแบบยื่นภาษี ห้ามนำยอดประมาณการด้านล่างไปกรอกเป็นเงินได้ที่ได้รับจริง</p></section><h2>${income ? 'เงินที่ได้รับจริง' : 'เงินที่ชำระจริง'}ในช่วงรายงาน</h2><p>ยังไม่มีข้อมูลยืนยันจากระบบรับ–จ่ายเงินจริง ไม่แสดงเป็นศูนย์หรือเป็นยอดประมาณการ</p>${income ? '<p>รายได้ก่อนหักค่าบริการ / ค่าบริการที่หักจริง / ภาษีหัก ณ ที่จ่าย / เงินสุทธิที่รับจริง: <strong>ยังไม่มีข้อมูลยืนยัน</strong></p>' : ''}${income ? renderRounds(d) : ''}<h2>ภาคผนวก: ยอดตามข้อตกลง</h2><p>${income ? 'จัดตามวันจ่ายเบื้องต้นของรอบสัปดาห์ เฉพาะงานจบแล้วและผ่านช่วงตรวจสอบ 48 ชั่วโมงก่อนตัดยอดอาทิตย์ 23:59 น. วางแผนจ่ายพุธถัดไป งานรอจบ/ข้อพิพาทยังไม่เข้ารอบ ไม่ใช่วันที่ได้รับเงินจริง' : 'จัดตามวันเริ่มงาน ไม่ใช่วันที่ชำระเงินจริง ไม่รวมงานยกเลิกในยอดรวม'} รวมค่าต่อเวลาที่ตอบรับแล้ว วันหยุดหรือผลตรวจสอบอาจเลื่อนแผนจ่าย</p><div class="totals"><p>ค่าจ้างรวม <strong>${money(d.projected.gross)} บาท</strong></p>${income ? `<p>ค่าบริการตามแผน <strong>${money(d.projected.fee)} บาท</strong></p><p>คงเหลือตามแผนก่อนพิจารณาภาษี <strong>${money(d.projected.net)} บาท</strong></p>` : ''}</div><div class="table-wrap"><table><thead><tr><th>${income ? 'วันจ่ายเบื้องต้น' : 'วันเริ่มงาน'} / อ้างอิง</th><th>รายการ / สถานะ</th><th>ค่าจ้างรวม</th>${income ? '<th>ค่าบริการตามแผน</th><th>คงเหลือตามแผนก่อนภาษี</th>' : ''}</tr></thead><tbody>${d.rows.map((r) => `<tr><td>${date(r.date)}<br>${esc(r.id)}</td><td>${esc(r.title)}<br>${esc(states[r.status] || r.status)}</td><td>${money(r.gross)}</td>${income ? `<td>${money(r.fee)}</td><td>${money(r.projectedNet)}</td>` : ''}</tr>`).join('') || `<tr><td colspan="${income ? 5 : 3}">ไม่มีรายการตามข้อตกลงในช่วงนี้</td></tr>`}</tbody></table></div><section><h2>เอกสารสำหรับการยื่นภาษี</h2><p>ปีภาษีบุคคลธรรมดาครอบคลุม 1 มกราคม–31 ธันวาคม โดยพิจารณาเงินได้ที่ได้รับจริง ต้องตรวจประเภทเงินได้ ค่าใช้จ่าย และภาษีหัก ณ ที่จ่ายตามข้อเท็จจริง รายงานนี้ไม่กำหนดอัตราหักภาษีหรือประเภทเงินได้ให้โดยอัตโนมัติ</p><p>ใบ 50 ทวิยังไม่พร้อมออก ต้องมีผู้มีหน้าที่ออกเอกสาร ข้อมูลผู้จ่าย/ผู้รับ เลขประจำตัวผู้เสียภาษี รายการจ่ายและภาษีที่หักจริง และการอนุมัติออกเอกสารตามกฎหมายก่อน</p><p>อ้างอิง: <a href="https://www.rd.go.th/550.html">หลักเงินได้บุคคลธรรมดา</a> · <a href="https://www.rd.go.th/7064.html">แบบภาษีหัก ณ ที่จ่าย กรมสรรพากร</a></p></section><footer><p>ข้อมูลส่วนบุคคล · เก็บเอกสารไว้ในที่ปลอดภัย รายงานครอบคลุมเฉพาะรายการใน Winwin และยังไม่รวมรายได้จากแหล่งอื่น</p><div class="controls"><button id="print-notice">พิมพ์ / บันทึก PDF</button><a href="${d.demo ? '/demo/reports' : '/reports'}">กลับไปเลือกรายงาน</a></div></footer></main></body></html>`;
}
export function reportCSV(d) {
  const safe = (v) =>
      '"' +
      String(v ?? '')
        .replace(/^[=+@\-\t\r]/, "'$&")
        .replace(/"/g, '""') +
      '"',
    rows = [
      ['Winwin', d.number, d.period.label, d.name],
      ['สถานะ', 'ข้อมูลสมมติ: ' + d.demo, 'ยอดตามข้อตกลงเท่านั้น ไม่ใช่เงินรับจริง ไม่ใช่เอกสารยื่นภาษี'],
      [
        d.period.role === 'worker' ? 'วันจ่ายเบื้องต้น (Asia/Bangkok)' : 'วันเริ่มงาน (Asia/Bangkok)',
        'อ้างอิง',
        'รายการ',
        'สถานะ',
        'ค่าจ้างรวม THB',
        'ค่าบริการตามแผน THB',
        'คงเหลือตามแผนก่อนภาษี THB',
      ],
      ...d.rows.map((r) => [
        date(r.date),
        r.id,
        r.title,
        r.status,
        (r.gross / 100).toFixed(2),
        r.fee === null ? '' : (r.fee / 100).toFixed(2),
        r.projectedNet === null ? '' : (r.projectedNet / 100).toFixed(2),
      ]),
    ];
  rows.push([
    'รวมตามแผน (ไม่รวมยกเลิก)',
    '',
    '',
    '',
    (d.projected.gross / 100).toFixed(2),
    d.projected.fee === null ? '' : (d.projected.fee / 100).toFixed(2),
    d.projected.net === null ? '' : (d.projected.net / 100).toFixed(2),
  ]);
  if (d.period.role === 'customer')
    for (let i = 2; i < rows.length; i++) rows[i] = rows[i].slice(0, 5);
  return '\ufeff' + rows.map((r) => r.map(safe).join(',')).join('\r\n');
}

function renderRounds(d) {
  const bank = d.payout?.bank;
  return (
    '<h2>รายละเอียดรอบจ่ายตามแผน</h2><p>บัญชีรับเงิน: ' +
    (bank
      ? esc(bank.code) +
        ' · •••• ' +
        esc(bank.lastDigits) +
        ' · ' +
        (bank.status === 'verified' ? 'สถานะบัญชีในระบบผ่านตรวจ' : 'ยังไม่ผ่านตรวจบัญชี')
      : 'ยังไม่ตั้งค่าบัญชีรับเงิน') +
    '</p><p>ยังโอนไม่ได้: ระบบรับ–จ่ายเงินจริงยังไม่เปิด และยังไม่มีผลยืนยันภาษี/การรับเงิน รายการนี้ไม่ใช่คำสั่งโอน</p>' +
    ((d.payout?.rounds || [])
      .map(
        (r) =>
          '<section class="round-card"><h3>แผนจ่าย ' +
          date(r.plannedPayoutAt) +
          '</h3><p>ตัดยอด ' +
          date(r.cutoffAt) +
          ' · ' +
          r.count +
          ' งาน · คงเหลือตามแผน ' +
          money(r.net) +
          ' บาท</p><ul>' +
          r.jobs
            .map(
              (j) =>
                '<li>' +
                esc(j.title) +
                ' · ' +
                esc(j.id) +
                (j.eligibleAt ? ' · ครบช่วงตรวจสอบ ' + date(j.eligibleAt) : '') +
                '</li>',
            )
            .join('') +
          '</ul></section>',
      )
      .join('') || '<p>ยังไม่มีงานเข้ารอบจ่ายในช่วงนี้</p>') +
    '<h3>งานที่ยังไม่เข้ารอบ ณ วันที่จัดทำ</h3>' +
    ((d.payout?.held || [])
      .map(
        (j) =>
          '<p>' +
          esc(j.title) +
          ' · ' +
          esc(j.id) +
          ' · ' +
          (j.reason === 'disputed' ? 'พักตรวจข้อพิพาท' : 'งานยังไม่เสร็จ') +
          '</p>',
      )
      .join('') || '<p>ไม่มีรายการรอจบงานหรือข้อพิพาท</p>')
  );
}
