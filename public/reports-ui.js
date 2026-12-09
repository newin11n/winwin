(() => {
  const demo = location.pathname.startsWith('/demo/'),
    base = demo ? '/api/demo/reports' : '/api/reports',
    form = document.querySelector('#filters'),
    result = document.querySelector('#result'),
    error = document.querySelector('#error'),
    local = new Date(Date.now() + 7 * 3600000),
    now = local.getUTCFullYear();
  let serial = 0;
  document.querySelector('#back').href = demo ? '/demo' : '/market';
  for (let y = now; y >= 2020; y--) {
    const o = document.createElement('option');
    o.value = y;
    o.textContent = y + 543;
    document.querySelector('#year').append(o);
  }
  const monday = new Date(
    Date.UTC(now, local.getUTCMonth(), local.getUTCDate() - ((local.getUTCDay() + 6) % 7)),
  );
  form.elements.week.value = monday.toISOString().slice(0, 10);
  form.elements.month.value = local.getUTCMonth() + 1;
  const date = (v) => new Date(v).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  const money = (v) =>
    v === null
      ? 'ยังไม่มีข้อมูลยืนยัน'
      : (v / 100).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function sync() {
    const kind = form.elements.period.value;
    for (const [field, enabled] of [
      ['week', kind === 'week'],
      ['year', kind !== 'week'],
      ['month', kind === 'month'],
    ]) {
      form.elements[field].disabled = !enabled;
      document.querySelector('#' + field + '-field').hidden = !enabled;
    }
  }
  async function load(e) {
    e?.preventDefault();
    const turn = ++serial;
    error.textContent = '';
    result.replaceChildren();
    const q = new URLSearchParams(new FormData(form));
    q.delete('period');
    try {
      const r = await fetch(base + '?' + q);
      const d = await r.json();
      if (turn !== serial) return;
      if (!r.ok) throw d;
      const income = d.period.role === 'worker',
        h = document.createElement('h2');
      h.textContent =
        (income ? 'รายได้รวม' : 'รายจ่ายรวม') +
        { week: 'ประจำสัปดาห์', month: 'ประจำเดือน', year: 'ประจำปี' }[d.period.kind] +
        ' · ' +
        d.period.label;
      result.append(h);
      const p = document.createElement('p');
      p.textContent = d.name + ' · ' + d.projected.count + ' งาน' + (income ? 'ที่เข้ารอบตามแผน' : '');
      result.append(p);
      const totals = document.createElement('div');
      totals.className = 'totals summary-cards';
      for (const [label, value, primary] of income
        ? [
            ['คงเหลือรวมก่อนพิจารณาภาษี · ประมาณการ', d.projected.net, true],
            ['รายได้รวมก่อนหัก · ประมาณการ', d.projected.gross, false],
            ['ค่าบริการแพลตฟอร์มตามแผน', d.projected.fee, false],
          ]
        : [['ยอดตามข้อตกลงรวม', d.projected.gross, true]]) {
        const card = document.createElement('p');
        if (primary) card.className = 'primary-total';
        card.append(document.createTextNode(label));
        const strong = document.createElement('strong');
        strong.textContent = money(value) + ' บาท';
        card.append(strong);
        totals.append(card);
      }
      result.append(totals);
      const actual = document.createElement('p');
      actual.className = 'warning';
      actual.textContent =
        'ยอด' + (income ? 'โอนเข้าบัญชีจริง' : 'ชำระจริง') + ': ยังไม่มีข้อมูลยืนยัน · ระบบยังไม่เปิดรับ–จ่ายเงินจริง';
      result.append(actual);
      const note = document.createElement('p');
      note.textContent = income
        ? 'รวมเฉพาะงานจบแล้ว จัดเข้าช่วงตามวันจ่ายเบื้องต้น (พุธ) หลังผ่านตรวจสอบ 48 ชั่วโมงและตัดยอดวันอาทิตย์ งานรอจบ/ข้อพิพาทยังไม่เข้ารอบ วันหยุดอาจเลื่อนแผนจ่าย'
        : 'จัดตามวันเริ่มงาน ไม่รวมงานยกเลิกในยอดรวม';
      result.append(note);
      if (income) {
        const rounds = document.createElement('section');
        const title = document.createElement('h3');
        title.textContent = 'รายละเอียดรอบจ่าย';
        rounds.append(title);
        const bank = document.createElement('p');
        bank.textContent = d.payout.bank
          ? 'บัญชีรับเงิน: ' +
            d.payout.bank.code +
            ' · •••• ' +
            d.payout.bank.lastDigits +
            (demo ? ' · ตัวอย่าง' : ' · สถานะ ' + d.payout.bank.status)
          : 'ยังไม่ตั้งค่าบัญชีรับเงิน';
        rounds.append(bank);
        for (const r of d.payout.rounds) {
          const detail = document.createElement('details');
          detail.className = 'round-card';
          const summary = document.createElement('summary');
          summary.textContent =
            'แผนจ่าย ' +
            date(r.plannedPayoutAt) +
            ' · ' +
            r.count +
            ' งาน · ' +
            money(r.net) +
            ' บาท';
          detail.append(summary);
          const cutoff = document.createElement('p');
          cutoff.textContent = 'ตัดยอด ' + date(r.cutoffAt) + ' · ยังไม่มีคำสั่งโอนจริง';
          detail.append(cutoff);
          const list = document.createElement('ul');
          for (const j of r.jobs) {
            const li = document.createElement('li');
            li.textContent =
              j.title + ' · ' + j.id + (j.eligibleAt ? ' · ครบตรวจสอบ ' + date(j.eligibleAt) : '');
            list.append(li);
          }
          detail.append(list);
          rounds.append(detail);
        }
        const held = document.createElement('details');
        const hs = document.createElement('summary');
        hs.textContent = 'งานที่ยังไม่เข้ารอบ ณ ตอนนี้ (' + d.payout.held.length + ')';
        held.append(hs);
        for (const j of d.payout.held) {
          const row = document.createElement('p');
          row.textContent =
            j.title +
            ' · ' +
            j.id +
            ' · ' +
            (j.reason === 'disputed' ? 'พักตรวจข้อพิพาท' : 'งานยังไม่เสร็จ');
          held.append(row);
        }
        rounds.append(held);
        result.append(rounds);
      }
      const controls = document.createElement('div');
      controls.className = 'controls';
      for (const [format, label] of [
        ['html', 'เปิดใบสรุป / บันทึก PDF'],
        ['csv', 'ดาวน์โหลด CSV'],
      ]) {
        const a = document.createElement('a');
        a.className = 'button';
        a.href = base + '?' + q + '&format=' + format;
        a.textContent = label;
        if (format === 'html') {
          a.target = '_blank';
          a.rel = 'noopener';
        } else a.download = '';
        controls.append(a);
      }
      result.append(controls);
      const saveBox = document.createElement('section');
      saveBox.className = 'round-card';
      const sh = document.createElement('h3');
      sh.textContent = 'เก็บใบสรุปฉบับคงที่';
      saveBox.append(sh);
      const description = document.createElement('p');
      description.textContent =
        'ฉบับที่เก็บแล้วตัวเลขจะไม่เปลี่ยน หากแก้ไขข้อมูลต้องเก็บฉบับใหม่พร้อมเหตุผล · งวดที่ยังไม่สิ้นสุดจะระบุว่าระหว่างงวด';
      saveBox.append(description);
      const label = document.createElement('label');
      label.textContent = 'เหตุผลการเก็บ / แก้ไขฉบับ (หากข้อมูลเปลี่ยน ต้องอย่างน้อย 10 ตัวอักษร)';
      const reason = document.createElement('textarea');
      reason.maxLength = 500;
      label.append(reason);
      saveBox.append(label);
      const save = document.createElement('button');
      save.type = 'button';
      save.textContent = 'เก็บใบสรุปฉบับนี้';
      saveBox.append(save);
      const status = document.createElement('p');
      status.setAttribute('role', 'status');
      saveBox.append(status);
      result.append(saveBox);
      async function archive() {
        save.disabled = true;
        try {
          const r = await fetch(base + '/archive', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'X-Winwin-Request': '1' },
              body: JSON.stringify({ query: Object.fromEntries(q), reason: reason.value }),
            }),
            stored = await r.json();
          if (!r.ok) throw stored;
          status.textContent =
            'เก็บแล้ว: ' +
            stored.number +
            ' · ' +
            (stored.archive.stage === 'interim_projection' ? 'ฉบับระหว่างงวด' : 'ฉบับสิ้นงวดตามแผน');
          await history();
        } catch (e) {
          status.textContent =
            e.error === 'REPORT_REVISION_REASON_REQUIRED'
              ? 'ข้อมูลต่างจากฉบับที่เก็บไว้ กรุณาระบุเหตุผลอย่างน้อย 10 ตัวอักษรก่อนเก็บฉบับใหม่'
              : 'ยังเก็บเอกสารไม่ได้ กรุณาลองใหม่';
        } finally {
          save.disabled = false;
        }
      }
      save.addEventListener('click', archive);
      if (d.period.end <= Date.now()) await archive();
      else await history();
    } catch (e) {
      if (turn !== serial) return;
      result.replaceChildren();
      error.textContent =
        e.error === 'REPORT_INVALID'
          ? 'กรุณาเลือกวันที่เริ่มสัปดาห์เป็นวันจันทร์ และตรวจสอบปีที่เลือก'
          : 'ยังเปิดรายงานไม่ได้ กรุณาตรวจสอบการเข้าสู่ระบบและช่วงเวลาที่เลือก';
    }
  }
  async function history() {
    const host = document.querySelector('#archives');
    try {
      const r = await fetch(base + '/archive'),
        data = await r.json();
      if (!r.ok) throw data;
      host.replaceChildren();
      for (const a of data.archives) {
        const row = document.createElement('section');
        row.className = 'round-card';
        const h = document.createElement('h3');
        h.textContent =
          a.period.label +
          ' · R' +
          a.revision +
          ' · ' +
          (a.stage === 'interim_projection' ? 'ระหว่างงวด' : 'สิ้นงวดตามแผน');
        row.append(h);
        const p = document.createElement('p');
        p.textContent = a.number + ' · เก็บ ' + date(a.createdAt) + ' · ' + a.reason;
        row.append(p);
        for (const [format, label] of [
          ['html', 'เปิดฉบับที่เก็บ / PDF'],
          ['csv', 'ดาวน์โหลด CSV'],
        ]) {
          const link = document.createElement('a');
          link.href = base + '/archive/' + a.id + '?format=' + format;
          link.textContent = label;
          link.className = 'archive-link';
          if (format === 'html') {
            link.target = '_blank';
            link.rel = 'noopener';
          } else link.download = '';
          row.append(link);
        }
        host.append(row);
      }
      if (!data.archives.length) host.textContent = 'ยังไม่มีใบสรุปที่เก็บไว้';
    } catch {
      host.textContent = 'ยังโหลดประวัติเอกสารไม่ได้';
    }
  }
  document.querySelector('#mode').textContent = demo
    ? 'โหมดตัวอย่าง · ชื่อ งาน และยอดเงินเป็นข้อมูลสมมติ ไม่ใช่เอกสารภาษีจริง'
    : 'รายงานส่วนบุคคล · แยกยอดตามแผนกับยอดโอนเงินจริง';
  form.addEventListener('submit', load);
  form.elements.period.addEventListener('change', () => {
    sync();
    load();
  });
  sync();
  load();
})();
