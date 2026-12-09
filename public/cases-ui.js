(() => {
  const demo = location.pathname.startsWith('/demo/'),
    q = new URLSearchParams(location.search),
    id = q.get('booking') || 'DEMO-J001',
    staff = q.get('staff') === '1',
    role = q.get('role') || 'customer',
    base =
      (demo ? '/api/demo/cases/' : staff ? '/api/admin/cases/' : '/api/cases/') +
      encodeURIComponent(id) +
      (demo ? '?role=' + encodeURIComponent(role) : ''),
    host = document.querySelector('#case'),
    err = document.querySelector('#error'),
    money = (n) => (n / 100).toLocaleString('th-TH', { minimumFractionDigits: 2 }),
    states = {
      proposed: 'รอทั้งสองฝ่ายตรวจข้อเสนอ',
      contested: 'มีผู้ไม่เห็นด้วย รอทบทวนใหม่',
      agreed_pending_verification: 'ทั้งสองฝ่ายเห็นด้วย · ยังไม่คืนเงินจริง',
    };
  document.querySelector('#support').href = demo ? '/demo/support' : '/support';
  document.querySelector('#back').href = demo ? '/demo' : staff ? '/admin' : '/market';
  if (demo) {
    document.querySelector('#demo').textContent = 'โหมดข้อมูลสมมติ · สลับบทบาททดสอบ: ';
    for (const [r, t] of [
      ['customer', 'ผู้จ้าง'],
      ['worker', 'ผู้รับงาน'],
      ['super', 'ซุปเปอร์แอดมิน'],
    ]) {
      const a = document.createElement('a');
      a.href = '/demo/cases?booking=DEMO-J001&role=' + r;
      a.textContent = t + ' · ';
      document.querySelector('#demo').append(a);
    }
  }
  const text = (parent, tag, value) => {
    const e = document.createElement(tag);
    e.textContent = value;
    parent.append(e);
    return e;
  };
  async function request(body) {
    const r = await fetch(
        base,
        body
          ? {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'X-Winwin-Request': '1' },
              body: JSON.stringify(body),
            }
          : {},
      ),
      d = await r.json();
    if (!r.ok) throw d;
    return d;
  }
  function render(d) {
    host.replaceChildren();
    text(host, 'h2', 'งาน ' + d.bookingId);
    text(
      host,
      'p',
      'ค่าจ้างตามข้อตกลง ' +
        money(d.gross) +
        ' บาท · บทบาท ' +
        { customer: 'ผู้จ้าง', worker: 'ผู้รับงาน', super: 'ซุปเปอร์แอดมิน' }[d.role],
    );
    const current = d.current;
    if (current) {
      text(host, 'h2', states[current.status]);
      for (const [label, n] of [
        ['ยอดเสนอคืนให้ผู้จ้าง', current.refund],
        ['ส่วนค่าบริการที่ลดลง (รวมในยอดคืนแล้ว)', current.feeCredit],
        ['ค่าบริการที่เหลือตามแผน', current.remainingFee],
        ['ส่วนผู้รับงานก่อนพิจารณาภาษี', current.workerBeforeWithholding],
      ])
        text(host, 'p', label + ': ' + money(n) + ' บาท');
      text(
        host,
        'p',
        'ยอดคืนให้ผู้จ้าง + ส่วนผู้รับงาน + ค่าบริการที่เหลือ = ยอดข้อตกลงเดิม ไม่คิดค่าบริการซ้ำเพิ่มบนยอดคืน',
      );
      text(
        host,
        'p',
        'ผู้จ้าง: ' +
          (current.customerAccepted ? 'เห็นด้วย' : 'ยังไม่ยืนยัน') +
          ' · ผู้รับงาน: ' +
          (current.workerAccepted ? 'เห็นด้วย' : 'ยังไม่ยืนยัน'),
      );
      text(host, 'p', 'เหตุผลล่าสุด: ' + current.reason);
    } else text(host, 'p', 'ยังไม่มีข้อเสนอคืนเงิน รอซุปเปอร์แอดมินตรวจหลักฐานและเสนอจำนวนเงิน');
    if (
      d.role === 'super' ||
      (current &&
        current.status === 'proposed' &&
        !current[d.role === 'customer' ? 'customerAccepted' : 'workerAccepted'])
    ) {
      const f = document.createElement('form');
      let amount;
      if (d.role === 'super') {
        const l = text(f, 'label', 'จำนวนเงินเสนอคืน (บาท)');
        amount = document.createElement('input');
        amount.type = 'number';
        amount.min = 0;
        amount.max = d.gross / 100;
        amount.step = '0.01';
        amount.required = true;
        l.append(amount);
      }
      const l = text(f, 'label', 'เหตุผล / ผลตรวจหลักฐาน (อย่างน้อย 10 ตัวอักษร)');
      const note = document.createElement('textarea');
      note.required = true;
      note.minLength = 10;
      note.maxLength = 1000;
      l.append(note);
      let choice;
      if (d.role !== 'super') {
        const l = text(f, 'label', 'ความเห็นต่อข้อเสนอ');
        choice = document.createElement('select');
        for (const [v, t] of [
          ['yes', 'เห็นด้วยกับข้อเสนอนี้'],
          ['no', 'ไม่เห็นด้วย ขอให้ตรวจทบทวน'],
        ]) {
          const o = document.createElement('option');
          o.value = v;
          o.textContent = t;
          choice.append(o);
        }
        l.append(choice);
      }
      text(f, 'button', d.role === 'super' ? 'บันทึกข้อเสนอให้ทั้งสองฝ่ายตรวจ' : 'ส่งความเห็นต่อข้อเสนอ');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        err.textContent = '';
        try {
          const refund = amount ? Math.round(Number(amount.value) * 100) : undefined;
          render(
            await request({
              action: d.role === 'super' ? 'propose' : 'respond',
              version: current?.revision || 0,
              reason: note.value,
              refund,
              accept: choice?.value === 'yes',
            }),
          );
        } catch (e) {
          err.textContent =
            e.error === 'REFUND_CHANGED'
              ? 'ข้อมูลเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่ตรวจข้อเสนอล่าสุด'
              : 'ทำรายการไม่ได้ ตรวจสิทธิ์และกรอกเหตุผลให้ครบ';
        }
      });
      host.append(f);
    }
    text(host, 'h2', 'ประวัติข้อเสนอและความเห็น');
    for (const h of [...d.history].reverse())
      text(
        host,
        'p',
        'ฉบับ ' +
          h.revision +
          ' · ' +
          states[h.status] +
          ' · ' +
          h.actorRole +
          ' · ' +
          new Date(h.createdAt).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' }) +
          ' · ' +
          h.reason,
      );
  }
  request()
    .then(render)
    .catch(() => (err.textContent = 'ยังเปิดเรื่องนี้ไม่ได้ กรุณาเข้าสู่ระบบด้วยบัญชีคู่สัญญา หรือซุปเปอร์แอดมิน'));
})();
