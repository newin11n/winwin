export function paymentNoticeSnapshot(booking, post, participants, issuedAt) {
  return {
    schemaVersion: 1,
    number: 'WN-' + booking.id,
    bookingId: booking.id,
    issuedAt,
    customer: participants.find((p) => p.id === booking.customer_id)?.name || '—',
    partner: participants.find((p) => p.id === booking.worker_id)?.name || '—',
    title: post.title,
    venue: post.venue,
    startsAt: post.starts_at,
    amount: booking.amount,
    currency: 'THB',
    kind: 'payment_notice',
    mode: 'pilot',
    dueAt: null,
    paymentUrl: null,
    qrCode: null,
  };
}
const labels = {
  th: {
    title: 'ใบแจ้งยอดชำระ',
    sample: 'เอกสารรุ่นทดลอง · ยังไม่เปิดรับชำระเงินจริง',
    warning: 'เอกสารนี้ไม่ใช่ใบเสร็จรับเงินหรือใบกำกับภาษี และไม่ยืนยันว่าชำระเงินแล้ว',
    number: 'เลขที่เอกสาร',
    booking: 'เลขการจอง',
    issued: 'วันที่สร้างเอกสาร',
    customer: 'ผู้จ้าง',
    partner: 'ผู้รับงาน',
    venue: 'สถานที่',
    starts: 'วันเวลางาน',
    item: 'รายการ',
    amount: 'จำนวนเงิน',
    service: 'ค่าบริการต่อคิวตามราคาที่ตกลง',
    total: 'ยอดรวมตามข้อตกลง',
    status: 'สถานะเอกสาร',
    open: 'ใบแจ้งยอดตัวอย่าง · ยังไม่มีการรับเงิน',
    cancelled: 'ยกเลิกการจอง · ห้ามใช้ชำระเงิน',
    disputed: 'งานมีข้อพิพาท · รอเจ้าหน้าที่ตรวจสอบ',
    unavailable: 'ยังไม่เปิดรับชำระ จึงไม่มี QR บัญชีรับโอน วันครบกำหนด หรือปุ่มจ่ายเงินจริง',
    print: 'พิมพ์ / บันทึกเป็น PDF',
    printHelp: 'เลือก “บันทึกเป็น PDF” ในหน้าต่างพิมพ์ของเบราว์เซอร์',
    privacy: 'เอกสารส่วนตัวสำหรับคู่สัญญาในงานนี้ โปรดตรวจผู้รับก่อนส่งต่อ',
    notAdded: 'ค่าบริการแพลตฟอร์มที่หักจากผู้รับงานไม่ถูกบวกเพิ่มในยอดลูกค้านี้',
  },
  en: {
    title: 'Payment notice',
    sample: 'Pilot document · real payments are not enabled',
    warning: 'This is not a receipt or tax invoice and does not confirm payment.',
    number: 'Document number',
    booking: 'Booking reference',
    issued: 'Issued on',
    customer: 'Customer',
    partner: 'Partner',
    venue: 'Venue',
    starts: 'Job date and time',
    item: 'Description',
    amount: 'Amount',
    service: 'Queue service at the agreed price',
    total: 'Agreed total',
    status: 'Document status',
    open: 'Sample notice · no payment collected',
    cancelled: 'Booking cancelled · do not pay',
    disputed: 'Booking disputed · staff review pending',
    unavailable:
      'Payments are disabled. No payment QR, bank details, due date or live payment button is provided.',
    print: 'Print / save as PDF',
    printHelp: 'Choose “Save as PDF” in your browser print dialog.',
    privacy: 'Private document for this booking’s participants. Check recipients before sharing.',
    notAdded: 'The platform deduction from partner earnings is not added to this customer total.',
  },
  zh: {
    title: '付款通知单',
    sample: '试用文件 · 尚未启用实际收款',
    warning: '此文件不是收据或税务发票，也不证明已付款。',
    number: '文件编号',
    booking: '预约编号',
    issued: '创建日期',
    customer: '客户',
    partner: '接单者',
    venue: '地点',
    starts: '工作时间',
    item: '项目',
    amount: '金额',
    service: '按约定价格提供排队服务',
    total: '约定总额',
    status: '文件状态',
    open: '示例通知 · 尚未收款',
    cancelled: '预约已取消 · 请勿付款',
    disputed: '预约存在争议 · 等待工作人员审核',
    unavailable: '尚未启用付款，不提供支付二维码、银行账户、到期日或实际支付按钮。',
    print: '打印 / 保存为 PDF',
    printHelp: '在浏览器打印窗口选择“保存为 PDF”。',
    privacy: '仅供本预约双方查看的私人文件，转发前请核对收件人。',
    notAdded: '从接单者收入中扣除的平台费用不另加到客户总额中。',
  },
};
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export function renderPaymentNotice(doc, language = 'th') {
  const lang = Object.hasOwn(labels, language) ? language : 'th',
    t = { ...labels[lang] },
    locale = { th: 'th-TH', en: 'en-GB', zh: 'zh-CN' }[lang];
  const extra = {
    th: {
      title: 'ใบแจ้งยอดเพิ่มจากการต่อเวลา',
      reference: 'อ้างอิงใบแจ้งยอดเดิม',
      service: 'ค่ารอต่อเวลาที่ทั้งสองฝ่ายยืนยัน',
      ends: 'เวลาสิ้นสุดใหม่',
    },
    en: {
      title: 'Extra-time payment notice',
      reference: 'Original notice reference',
      service: 'Mutually accepted extra waiting time',
      ends: 'New agreed end',
    },
    zh: {
      title: '续时费用通知单',
      reference: '原通知单编号',
      service: '双方确认的额外等候服务',
      ends: '新约定结束时间',
    },
  }[lang];
  if (doc.kind === 'extension_notice') {
    t.title = extra.title;
    t.service = extra.service + ' · ' + doc.minutes + ' min';
  }
  const date = (v) =>
    Number.isFinite(v)
      ? new Date(v).toLocaleString(locale, {
          timeZone: 'Asia/Bangkok',
          dateStyle: 'medium',
          timeStyle: 'short',
        })
      : '—';
  const formatMoney = (v) =>
      new Intl.NumberFormat(locale, { style: 'currency', currency: 'THB' }).format(v / 100),
    money = formatMoney(doc.amount),
    customerFee = doc.demoCustomerFee || 0;
  const demoFeeLabel = {
    th: 'ค่าบริการตามข้อตกลงตัวอย่าง',
    en: 'Fee in the demo agreement',
    zh: '示例约定服务费',
  }[lang];
  const status =
    doc.bookingStatus === 'cancelled'
      ? t.cancelled
      : doc.bookingStatus === 'disputed'
        ? t.disputed
        : t.open;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(t.title)} · ${esc(doc.number)}</title><link rel="stylesheet" href="/payment-notice.css"><script src="/payment-notice.js" defer></script></head><body><main class="document"><header><strong class="brand"><span class="brand-art"><img src="/winwin-logo.jpg" alt="Winwin" width="1703" height="487" decoding="async"></span></strong><p class="sample">${t.sample}</p><h1>${t.title}</h1><p class="warning">${t.warning}</p></header><dl>${[
    [t.number, doc.number],
    [t.booking, doc.bookingId],
    [t.issued, date(doc.issuedAt)],
    [t.customer, doc.customer],
    [t.partner, doc.partner],
    [t.venue, doc.venue],
    [t.starts, date(doc.startsAt) + ' · Asia/Bangkok'],
    [t.status, status],
    ...(doc.originalNumber
      ? [
          [extra.reference, doc.originalNumber],
          [extra.ends, date(doc.endsAt) + ' · Asia/Bangkok'],
        ]
      : []),
  ]
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`)
    .join(
      '',
    )}</dl><table><thead><tr><th scope="col">${t.item}</th><th scope="col">${t.amount}</th></tr></thead><tbody><tr><td><strong>${esc(doc.title)}</strong><br>${t.service}</td><td>${esc(formatMoney(doc.amount - customerFee))}</td></tr>${customerFee ? '<tr><td>' + demoFeeLabel + '</td><td>' + esc(formatMoney(customerFee)) + '</td></tr>' : ''}</tbody><tfoot><tr><th scope="row">${t.total}</th><td>${esc(money)}</td></tr></tfoot></table>${customerFee ? '' : '<p>' + t.notAdded + '</p>'}<p class="warning">${t.unavailable}</p><footer><p>${t.privacy}</p><div class="print-controls"><button type="button" id="print-notice">${t.print}</button><p>${t.printHelp}</p></div></footer></main></body></html>`;
}
