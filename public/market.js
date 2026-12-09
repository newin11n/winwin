(() => {
  const words = {
    manage: ['ยกเลิกหรือแจ้งปัญหา', 'Cancellation or issues', '取消或报告问题'],
    title: ['งานและการจอง', 'Jobs & bookings', '工作与预约'],
    sub: [
      'ฝากคนรอแทน ตั้งแต่หาคนจนถึงส่งต่อคิว',
      'Find a queue partner, agree the job and hand over your place.',
      '寻找代排伙伴，确认工作并交接排位。',
    ],
    previewPilot: [
      'ตัวอย่างหน้าจอ · ไม่มีการบันทึกงานจริง',
      'Screen preview · no real jobs are saved',
      '界面预览 · 不保存真实工作',
    ],
    pilot: [
      'ระบบบันทึกงานจริง · ยังไม่มีการเรียกเก็บเงินหรือจ่ายเงิน',
      'Database pilot · no charges or payouts',
      '数据库试用 · 不收费、不付款',
    ],
    intro: [
      'โพสต์งาน → รับข้อเสนอ → เลือกผู้รับงาน → อัปเดตคิว → ส่งต่อและจบงาน',
      'Post → receive offers → select a partner → queue updates → handover & completion',
      '发布 → 接收报价 → 选择伙伴 → 更新排队 → 交接与完成',
    ],
    login: ['เข้าสู่ระบบเพื่อใช้งาน', 'Log in to continue', '登录后使用'],
    browse: ['หางาน', 'Find jobs', '找工作'],
    mine: ['งานของฉัน', 'My jobs', '我的工作'],
    new: ['โพสต์หาผู้รับงาน', 'Post a request', '发布需求'],
    notices: ['การแจ้งเตือน', 'Notifications', '通知'],
    refresh: ['รีเฟรช', 'Refresh', '刷新'],
    back: ['ย้อนกลับ', 'Back', '返回'],
    empty: ['ยังไม่มีงานในรายการนี้', 'No jobs here yet.', '暂无工作。'],
    emptyHint: [
      'เริ่มโพสต์งานแรก หรือเปลี่ยนคำค้นหาและหมวดหมู่',
      'Post your first request or change the search and category.',
      '发布第一个需求，或更改搜索与分类。',
    ],
    search: ['ค้นหาชื่องานหรือสถานที่', 'Search title or venue', '搜索工作或地点'],
    all: ['ทุกหมวดหมู่', 'All categories', '全部分类'],
    concert: ['คอนเสิร์ต', 'Concert', '演唱会'],
    football: ['ฟุตบอล', 'Football', '足球'],
    limited: ['สินค้าลิมิเต็ด', 'Limited editions', '限量商品'],
    restaurant: ['ร้านอาหาร / จองโต๊ะ', 'Restaurant / table', '餐厅 / 订位'],
    other: ['งานอื่น ๆ', 'Other', '其他'],
    jobTitle: ['ชื่องาน', 'Job title', '工作名称'],
    category: ['ประเภทงาน', 'Category', '分类'],
    venue: ['ชื่องาน / สถานที่ / จุดนัดพบ', 'Event / venue / meeting point', '活动 / 场地 / 集合点'],
    city: ['จังหวัดหรือพื้นที่', 'City or area', '城市或地区'],
    details: [
      'รายละเอียดและเงื่อนไขที่ผู้รับงานต้องทราบ',
      'Details and partner requirements',
      '详情及接单要求',
    ],
    starts: ['เริ่มต่อคิว', 'Queue starts', '开始排队'],
    ends: ['สิ้นสุดเวลาที่ตกลง', 'Agreed end time', '约定结束时间'],
    min: ['งบขั้นต่ำ (บาท)', 'Minimum budget (THB)', '最低预算（泰铢）'],
    max: ['งบสูงสุด (บาท)', 'Maximum budget (THB)', '最高预算（泰铢）'],
    allowed: [
      'ตรวจสอบแล้วว่าสถานที่อนุญาตให้ต่อคิวแทนและส่งต่อคิวได้',
      'I checked that this venue allows queue partners and handovers.',
      '我已确认此场地允许代排和交接。',
    ],
    save: ['บันทึกโพสต์', 'Save request', '保存需求'],
    offers: ['ข้อเสนอ', 'Offers', '报价'],
    offerCount: ['ข้อเสนอ', 'offers', '份报价'],
    by: ['ผู้โพสต์', 'Posted by', '发布者'],
    amount: ['ราคารวมที่เสนอ (บาท)', 'Total quote (THB)', '报价总额（泰铢）'],
    note: [
      'แนะนำตัว ประสบการณ์ และรายละเอียดการรับงาน',
      'Experience and service details',
      '经验及服务详情',
    ],
    send: ['ส่งข้อเสนอ', 'Send offer', '提交报价'],
    accept: ['เลือกข้อเสนอนี้', 'Select this offer', '选择此报价'],
    review: ['ตรวจข้อเสนอก่อนยืนยัน', 'Review selected offer', '确认所选报价'],
    confirm: ['ยืนยันผู้รับงานและราคานี้', 'Confirm partner and price', '确认接单者与价格'],
    immutable: [
      'เมื่อยืนยันแล้ว ระบบจะล็อกราคานี้และจองช่วงเวลาของผู้รับงาน ยังไม่มีการเรียกเก็บเงิน',
      'Confirmation locks this quote and reserves the partner’s time. No payment is collected.',
      '确认后锁定报价及接单时间，目前不收款。',
    ],
    close: ['ปิดโพสต์นี้', 'Close request', '关闭需求'],
    closed: ['โพสต์นี้ปิดรับข้อเสนอแล้ว', 'This request is closed.', '此需求已关闭报价。'],
    booking: ['รายละเอียดการจอง', 'Booking details', '预约详情'],
    openBooking: ['เปิดการจอง', 'Open booking', '查看预约'],
    agreed: ['ราคาที่ตกลง', 'Agreed price', '约定价格'],
    unpaid: [
      'ยังไม่ได้รับชำระเงิน · ไม่มีการพักยอดหรือโอนเงินในขั้นตอนนี้',
      'Unpaid · no escrow or money transfer in this flow',
      '未收款 · 此流程不托管或转账',
    ],
    partner: ['ผู้รับงาน', 'Partner', '接单者'],
    customer: ['ลูกค้า', 'Customer', '客户'],
    accepted: ['ตอบรับงานแล้ว', 'Accepted', '已接单'],
    waiting: ['ถึงหน้างาน / เริ่มต่อคิว', 'Arrived / queuing', '已到场 / 排队中'],
    near: ['ใกล้ถึงคิว', 'Queue nearly ready', '即将轮到'],
    handoff: [
      'ส่งต่อคิวแล้ว รอลูกค้ายืนยัน',
      'Handed over · awaiting customer confirmation',
      '已交接 · 等待客户确认',
    ],
    completed: ['งานเสร็จแล้ว', 'Completed', '已完成'],
    cancelled: ['ยกเลิกแล้ว', 'Cancelled', '已取消'],
    disputed: ['แจ้งปัญหา รอตรวจสอบ', 'Issue reported · review pending', '已报告问题 · 等待审核'],
    pending: ['รอลูกค้าเลือก', 'Awaiting selection', '等待选择'],
    declined: ['ไม่ได้รับเลือก / ปิดงาน', 'Not selected / closed', '未选中 / 已关闭'],
    open: ['เปิดรับข้อเสนอ', 'Open for offers', '接受报价'],
    assigned: ['เลือกผู้รับงานแล้ว', 'Partner selected', '已选择接单者'],
    update: ['บันทึกอัปเดตคิว', 'Save queue update', '保存排队更新'],
    evidence: [
      'รายละเอียดสถานะ / จุดนัดพบ / เหตุผล',
      'Status / meeting point / reason',
      '状态 / 集合点 / 原因',
    ],
    arrive: ['แจ้งถึงหน้างานและเริ่มต่อคิว', 'Report arrival & start queuing', '报到并开始排队'],
    nearly: ['แจ้งใกล้ถึงคิว', 'Notify queue nearly ready', '通知即将轮到'],
    issue: ['แจ้งปัญหา', 'Report an issue', '报告问题'],
    cancel: ['ยกเลิกการจอง', 'Cancel booking', '取消预约'],
    finish: ['ยืนยันรับคิวและจบงาน', 'Confirm handover & finish', '确认交接并完成'],
    code: ['รหัสส่งต่อคิว 6 หลัก', '6-digit handover code', '6 位交接码'],
    makeCode: ['สร้างรหัสส่งต่อคิว', 'Generate handover code', '生成交接码'],
    codeHelp: [
      'แจ้งรหัสให้ผู้รับงานเมื่อพบกันและพร้อมรับคิวเท่านั้น รหัสใช้ได้ 15 นาที',
      'Share this code only when you meet and are ready to take the queue. Valid for 15 minutes.',
      '见面且准备接手排位时再告知验证码，15 分钟内有效。',
    ],
    submitCode: ['ยืนยันรหัสส่งต่อคิว', 'Confirm handover code', '验证交接码'],
    timeline: ['ประวัติสถานะ', 'Activity', '状态记录'],
    gps: [
      'การรับงานไม่เปิด GPS อัตโนมัติ การแชร์ตำแหน่งต้องเลือกอนุญาตแยกต่างหาก',
      'Accepting a job does not enable GPS. Location sharing needs separate consent.',
      '接单不会自动开启 GPS；共享位置需另行同意。',
    ],
    noOffers: [
      'ยังไม่มีข้อเสนอ ผู้รับงานที่ผ่านการยืนยันสามารถส่งข้อเสนอได้',
      'No offers yet. Verified partners can submit a quote.',
      '暂无报价，通过核验的接单者可提交报价。',
    ],
    setup: ['ตั้งค่าผู้รับงาน', 'Complete partner setup', '完善接单资料'],
    account: ['บัญชีของฉัน', 'My account', '我的账户'],
    noNotices: ['ยังไม่มีการแจ้งเตือน', 'No notifications yet.', '暂无通知。'],
    read: ['อ่านแล้ว', 'Read', '已读'],
    noPayout: [
      'การจบงานบันทึกผลการส่งต่อคิวเท่านั้น ยังไม่ใช่การอนุมัติจ่ายเงิน',
      'Completion records the queue handover only; it does not authorize a payout.',
      '完成仅记录排位交接，不代表批准付款。',
    ],
  };
  Object.assign(words, {
    feeTitle: ['รายละเอียดการแบ่งเงิน (ประมาณการ)', 'Projected fee breakdown', '预计费用明细'],
    feeTotal: [
      'ค่าบริการแพลตฟอร์มรวม VAT เมื่อจดทะเบียนแล้ว',
      'Platform fee, inclusive of VAT when registered',
      '平台费用，注册后含增值税',
    ],
    feeRevenue: [
      'รายได้บริษัทก่อนต้นทุน ไม่รวม VAT',
      'Company revenue before costs, excluding VAT',
      '公司收入，未扣成本、不含增值税',
    ],
    feeVat: ['VAT ในค่าบริการบริษัท', 'VAT within company fee', '公司费用中的增值税'],
    workerNet: [
      'ผู้รับงานคงเหลือ ก่อนภาษีหัก ณ ที่จ่าย',
      'Partner amount before withholding tax',
      '接单者金额（预扣税前）',
    ],
    taxPending: [
      'รอตรวจสถานะ VAT ของบริษัท ยังไม่ออกใบกำกับภาษี',
      'Company VAT status pending; no tax invoice is issued.',
      '公司增值税状态待确认，不开具税票。',
    ],
    whtPending: [
      'ภาษีหัก ณ ที่จ่ายรอตรวจตามผู้จ่าย ผู้รับ และสัญญา ยอดนี้ยังไม่ใช่ยอดโอนจริง',
      'Withholding tax depends on payer, recipient and contract review. This is not a payout.',
      '预扣税须依付款方、收款方及合同审核；此金额并非实际付款。',
    ],
    confirmOffer: [
      'ยืนยันส่งข้อเสนอและค่าบริการนี้',
      'Confirm quote and platform fee',
      '确认报价与平台费用',
    ],
    feePreview: [
      'ตรวจยอดคงเหลือก่อนส่งข้อเสนอ',
      'Review partner amount before sending',
      '提交前检查接单金额',
    ],
    feeBaseHint: [
      'กรอกราคาเฉพาะบริการต่อคิว ไม่รวมเงินซื้อสินค้าแทนและทิป',
      'Quote the queue service only; exclude purchase reimbursements and tips.',
      '仅填写排队服务价格，不含代购物款及小费。',
    ],
  });
  Object.assign(words, {
    weeklyTitle: [
      'รับเงินรายสัปดาห์ · รอบหลัก',
      'Weekly payouts · default schedule',
      '每周收款 · 默认结算',
    ],
    weeklyHelp: [
      'ตัดยอดอาทิตย์ 23:59 น. วางแผนจ่ายพุธถัดไป (เวลาไทย) งานต้องจบและผ่านช่วงตรวจสอบ 48 ชั่วโมงก่อนตัดยอด งานที่ไม่ทันเข้ารอบถัดไป',
      'Sunday 23:59 cutoff; planned payout the following Wednesday (Bangkok time). Jobs must complete and clear 48 hours before cutoff; later jobs enter the next round.',
      '曼谷时间周日 23:59 截止，计划下周三付款。工作须在截止前完成并经过 48 小时审核，否则转入下一结算周期。',
    ],
    weeklyConditions: [
      'ต้องรับเงินแล้ว ตรวจภาษีและบัญชีผ่าน และไม่มีข้อพิพาท วันหยุดเลื่อนตามวันทำการของผู้ให้บริการ ขณะนี้ยังไม่โอนเงินจริง',
      'Requires settled payment, tax/bank approval and no dispute. Holidays follow provider business days. Real payouts are currently disabled.',
      '须已收款、税务与银行审核通过且无争议。节假日按服务商工作日顺延，目前不实际转账。',
    ],
    plannedPayout: [
      'วันจ่ายตามแผนเบื้องต้น (ยังไม่อนุมัติโอน)',
      'Proposed payout date (transfer not approved)',
      '预计付款日期（尚未批准转账）',
    ],
  });
  Object.assign(words, {
    payment_notice: [
      'ใบแจ้งยอดสร้างอัตโนมัติแล้ว',
      'Payment notice created automatically',
      '付款通知单已自动创建',
    ],
    openPaymentNotice: [
      'ดูใบแจ้งยอด / บันทึก PDF',
      'View payment notice / save PDF',
      '查看付款通知单 / 保存 PDF',
    ],
    noticeHelp: [
      'สร้างจากราคาที่ตกลงโดยอัตโนมัติ เอกสารรุ่นทดลอง ไม่ใช่หลักฐานรับชำระ',
      'Automatically generated from the agreed price. Pilot document, not proof of payment.',
      '根据约定价格自动创建；试用文件，不是付款凭证。',
    ],
  });
  Object.assign(words, {
    availability: ['ผู้รับงานเปิดรับ', 'Partner availability', '接单者接单'],
    people: ['คนโปรด / ติดตาม', 'Favorites / following', '收藏 / 关注'],
    earnings: ['รายรับรายสัปดาห์', 'Weekly earnings', '每周收入'],
    supportCase: ['เรื่องที่แจ้ง', 'Support requests', '客服工单'],
    writeReview: ['รีวิวงานนี้', 'Review this job', '评价此工作'],
    profile: ['ดูโปรไฟล์', 'View profile', '查看资料'],
    job_reminder: ['ใกล้ถึงเวลางาน', 'Upcoming booking', '工作即将开始'],
    review_received: ['ได้รับรีวิวใหม่', 'New review received', '收到新评价'],
    case_updated: ['อัปเดตผลตรวจสอบงาน', 'Booking review updated', '工作审核已更新'],
    venue_updated: ['ร้านค้าอัปเดตการจอง', 'Venue reservation updated', '商家预约已更新'],
    refund_review_updated: ['อัปเดตข้อเสนอคืนเงิน', 'Refund proposal updated', '退款方案已更新'],
    support_reply: ['มีคำตอบจากทีมช่วยเหลือ', 'Support team replied', '客服已回复'],
    support_updated: ['เจ้าหน้าที่อัปเดตเรื่องติดต่อ', 'Support request updated', '客服工单已更新'],
    chat_message: ['มีข้อความใหม่ในงาน', 'New booking message', '预约有新消息'],
    direct_request: ['มีคำขอจ้างถึงคุณ', 'A private job request for you', '收到私人工作需求'],
    heroWorker: [
      'เวลาว่างของคุณ เปลี่ยนเป็นโอกาส',
      'Your free time. New possibilities.',
      '你的空闲时间，更多机会',
    ],
    heroClient: [
      'คิวที่ต้องรอ ฝากเราไปแทน',
      'A queue to wait in? Leave it to us.',
      '需要排队？交给我们吧',
    ],
    heroSub: [
      'ค้นหางาน คนที่เหมาะ และจัดการทุกนัดในบัญชีเดียว',
      'Find jobs, meet partners and manage bookings in one account.',
      '在一个账户中找工作、找伙伴并管理预约。',
    ],
  });
  const errors = {
    MARKET_INVALID: [
      'กรุณาตรวจข้อมูล วันเวลา ราคา และเงื่อนไขให้ครบ',
      'Check the fields, schedule, price and venue permission.',
      '请检查资料、时间、价格及场地许可。',
    ],
    MARKET_NOT_FOUND: [
      'ไม่พบงานหรือคุณไม่มีสิทธิ์เข้าถึง',
      'Job not found or access denied.',
      '未找到工作或无权访问。',
    ],
    MARKET_CHANGED: [
      'ข้อมูลเปลี่ยนแล้ว กดรีเฟรชและตรวจราคาอีกครั้ง',
      'Details changed. Refresh and review the quote again.',
      '资料已变更，请刷新并重新确认报价。',
    ],
    MARKET_CLOSED: ['งานนี้ปิดรับแล้ว', 'This request is closed.', '此需求已关闭。'],
    MARKET_SELF_OFFER: [
      'ส่งข้อเสนอให้โพสต์ของตัวเองไม่ได้',
      'You cannot quote on your own request.',
      '不能为自己的需求报价。',
    ],
    MARKET_WORKER_UNAVAILABLE: [
      'ผู้รับงานยังไม่ผ่านเงื่อนไขครบ กรุณาเลือกใหม่',
      'The partner is no longer eligible. Choose another.',
      '此接单者目前未符合条件，请重新选择。',
    ],
    MARKET_SCHEDULE_CONFLICT: [
      'ผู้รับงานมีการจองซ้อนในช่วงนี้',
      'The partner already has an overlapping booking.',
      '接单者在此时段已有预约。',
    ],
    MARKET_INVALID_TRANSITION: [
      'ทำรายการนี้ไม่ได้ในสถานะปัจจุบัน กรุณารีเฟรช',
      'This action is unavailable in the current status. Refresh.',
      '当前状态不能执行此操作，请刷新。',
    ],
    MARKET_TOO_EARLY: [
      'ยังไม่ถึงเวลาเริ่มงาน เริ่มได้ก่อนเวลานัดไม่เกิน 2 ชั่วโมง',
      'Work can start up to 2 hours before the agreed time.',
      '最早可在约定时间前 2 小时开始。',
    ],
    MARKET_HANDOVER_INVALID: [
      'รหัสไม่ถูกต้อง หมดอายุ หรือใช้ไปแล้ว ให้ลูกค้าสร้างรหัสใหม่',
      'Code invalid, expired or used. Ask the customer for a new code.',
      '验证码错误、过期或已使用，请让客户重新生成。',
    ],
    MARKET_PILOT_ONLY: [
      'ระบบงานยังอยู่ระหว่างทดสอบและยังไม่เปิดใช้บนระบบจริง',
      'This workflow is a pilot and is not enabled in production.',
      '此流程仍在试用，尚未在生产环境启用。',
    ],
  };
  Object.assign(errors, {
    FEE_POLICY_CHANGED: [
      'นโยบายค่าบริการเปลี่ยน กรุณาตรวจยอดใหม่',
      'Fee policy changed. Review a new quote.',
      '费用政策已变更，请重新检查报价。',
    ],
    FEE_REQUOTE_REQUIRED: [
      'กรุณาให้ผู้รับงานส่งข้อเสนอใหม่เพื่อยืนยันค่าบริการ',
      'Ask the partner for a new quote confirming the fee.',
      '请让接单者重新提交确认费用的报价。',
    ],
    FEE_INVALID: ['ข้อมูลค่าบริการไม่ถูกต้อง', 'Invalid fee information.', '费用资料无效。'],
  });
  Object.assign(errors, window.WinwinCommunity?.errors || {});
  const esc = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const state = {
    view: 'feed',
    data: null,
    selected: null,
    code: null,
    q: '',
    category: '',
    offerDraft: null,
    offerPreview: null,
    targetWorkerId: null,
    unreadCount: 0,
  };
  let lang = 'th';
  const t = (k) => (words[k] || [k, k, k])[{ th: 0, en: 1, zh: 2 }[lang] ?? 0];
  const btn = (label, action, cls = 'secondary') =>
    `<button type="button" class="${cls}" data-action="market:${esc(action)}">${t(label)}${label === 'notices' && state.unreadCount ? ' (' + state.unreadCount + ')' : ''}</button>`;
  const currency = (v) =>
    new Intl.NumberFormat(lang === 'th' ? 'th-TH' : lang === 'zh' ? 'zh-CN' : 'en-GB', {
      style: 'currency',
      currency: 'THB',
    }).format(v / 100);
  const date = (v) =>
    new Date(v).toLocaleString(lang === 'th' ? 'th-TH' : lang === 'zh' ? 'zh-CN' : 'en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  const input = (name, label, type = 'text', extra = '', value = '') =>
    `<label class="field"><span>${t(label)}</span><input name="${name}" type="${type}" ${extra} value="${esc(value)}" required></label>`;
  const area = (name, label, min = 10) =>
    `<label class="field"><span>${t(label)}</span><textarea name="${name}" required minlength="${min}" maxlength="1000"></textarea></label>`;
  const submitButton = (label) => `<button type="submit" class="primary">${t(label)}</button>`;
  const form = (action, body) => `<form data-form="market:${action}">${body}</form>`;
  const status = (v) => `<span class="badge">${esc(t(v))}</span>`;
  const postCard = (p) =>
    `<article class="market-card request-card"><div class="market-cover" aria-hidden="true">${t(p.category)}</div><div class="row">${status(p.status)}<small>${esc(t(p.category))}</small></div><h3>${esc(p.title)}</h3><p>${esc(p.venue)} · ${esc(p.city)}</p><small>${esc(date(p.starts_at))}</small><div class="row"><strong>${currency(p.budget_min)}–${currency(p.budget_max)}</strong>${btn('offers', 'post:' + p.id, 'link')}</div></article>`;
  const feePanel = (q) =>
    q
      ? `<section class="market-card fee-panel"><h3>${t('feeTitle')}</h3><div class="row"><span>${t('feeTotal')} (${q.mixedPolicy ? window.WinwinTimeUI.t('mixedRates', lang) : q.feeBps / 100 + '%'})</span><strong>${currency(q.feeGross)}</strong></div>${q.companyRevenue === null ? '<p class="notice">' + t('taxPending') + '</p>' : '<div class="row"><span>' + t('feeRevenue') + '</span><strong>' + currency(q.companyRevenue) + '</strong></div><div class="row"><span>' + t('feeVat') + '</span><strong>' + currency(q.feeVat) + '</strong></div>'}<div class="row fee-net"><strong>${t('workerNet')}</strong><strong>${currency(q.workerBeforeWithholding)}</strong></div><p class="footnote">${t('whtPending')}</p><h4>${t('weeklyTitle')}</h4><p>${t('weeklyHelp')}</p>${q.plannedPayoutAt ? '<p><strong>' + t('plannedPayout') + '</strong> ' + esc(new Date(q.plannedPayoutAt).toLocaleDateString(lang === 'th' ? 'th-TH' : lang === 'zh' ? 'zh-CN' : 'en-GB', { timeZone: 'Asia/Bangkok', dateStyle: 'medium' })) + '</p>' : ''}<p class="footnote">${t('weeklyConditions')}</p></section>`
      : '';
  if (window.WinwinOperationsUI) {
    Object.assign(words, window.WinwinOperationsUI.labels);
    Object.assign(
      errors,
      Object.fromEntries(
        ['OPERATIONS_INVALID', 'NO_SHOW_TOO_EARLY', 'USER_BLOCKED'].map((k) => [
          k,
          window.WinwinOperationsUI.labels[k],
        ]),
      ),
    );
  }
  for (const c of window.WinwinJobCategories || []) words[c.id] = [c.name.th, c.name.en, c.name.zh];
  if (window.WinwinTimeUI) {
    for (const key of [
      'starts',
      'ends',
      'time_ending',
      'time_expired',
      'extension_proposed',
      'extension_accepted',
      'extension_declined',
      'extension_withdrawn',
      'courtesy_granted',
      'customer_arrived',
    ])
      words[key] = window.WinwinTimeUI.words[key];
    Object.assign(
      errors,
      Object.fromEntries(
        [
          'TIME_ENDED',
          'TIME_PENDING',
          'TIME_CHANGED',
          'TIME_OTHER_PARTY',
          'TIME_SCHEDULE_CONFLICT',
          'TIME_INVALID',
          'TIME_NOT_ENDED',
          'ARRIVAL_INVALID',
          'CUSTOMER_REQUIRED',
        ].map((k) => [k, window.WinwinTimeUI.words[k]]),
      ),
    );
  }
  const dockIcons = {
    feed: '<path d="m3 10 9-7 9 7M5 9v12h5v-7h4v7h5V9"/>',
    mine: '<rect x="5" y="4" width="14" height="18" rx="3"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="M9 11h6M9 16h6"/>',
    notices: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
    account: '<circle cx="12" cy="8" r="4"/><path d="M4 22v-2a8 8 0 0 1 16 0v2"/>',
  };
  function dock() {
    const current = [
      'mine',
      'booking',
      'write-review',
      'earnings',
      'availability-mine',
      'availability-edit',
    ].includes(state.view)
      ? 'mine'
      : state.view === 'notices'
        ? 'notices'
        : state.view === 'support-case'
          ? 'account'
          : 'feed';
    return (
      '<nav class="ww-market-dock" aria-label="' +
      t('title') +
      '">' +
      [
        ['browse', 'feed'],
        ['mine', 'mine'],
        ['notices', 'notices'],
        ['account', 'account'],
      ]
        .map(
          ([label, action]) =>
            '<button type="button" class="dock-item" ' +
            (current === action ? 'aria-current="page" ' : '') +
            'data-action="' +
            (action === 'account' ? 'account' : 'market:' + action) +
            '"><span class="dock-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            dockIcons[action] +
            '</svg>' +
            (action === 'notices' && state.unreadCount
              ? '<span class="dock-unread">' + Math.min(state.unreadCount, 99) + '</span>'
              : '') +
            '</span><span class="dock-label">' +
            t(label) +
            '</span></button>',
        )
        .join('') +
      '</nav>'
    );
  }
  async function load(api, view = 'feed', id) {
    state.code = null;
    state.selected = null;
    state.offerDraft = null;
    state.offerPreview = null;
    state.view = view;
    if (window.WinwinCommunity?.supports(view)) {
      state.data = null;
      return window.WinwinCommunity.load(api, view, id);
    }
    if (view === 'feed') {
      state.data = await api(
        'market/posts?' + new URLSearchParams({ q: state.q, category: state.category }),
      );
      state.data.announcements = (await api('announcements')).announcements || [];
      state.unreadCount = ((await api('market/notices')).notices || []).filter(
        (n) => !n.read_at,
      ).length;
    }
    if (view === 'mine') state.data = await api('market/mine');
    if (view === 'post') state.data = await api('market/posts/' + id);
    if (view === 'booking') state.data = await api('market/bookings/' + id);
    if (view === 'notices') {
      state.data = await api('market/notices');
      state.unreadCount = (state.data.notices || []).filter((n) => !n.read_at).length;
    }
    if (view === 'create') state.data = null;
  }
  function render(account) {
    lang = account.lang;
    const d = state.data || {},
      v = state.view;
    let html = `<h1>${t('title')}</h1><p class="sub">${t('sub')}</p><p class="notice">${t(account.preview ? 'previewPilot' : 'pilot')}</p>`;
    if (!account.user)
      return (
        html +
        `<div class="market-card"><h2>${t('intro')}</h2><p>${t('immutable')}</p><button class="primary" data-action="login">${t('login')}</button></div>`
      );
    html += `<nav class="market-tabs" aria-label="${t('title')}">${btn('browse', 'feed')}${btn('mine', 'mine')}${btn('new', 'create')}${btn('notices', 'notices')}</nav>`;
    html += `<nav class="market-tabs community-tabs">${btn('availability', 'availability')}${btn('people', 'people')}${btn('earnings', 'earnings')}${btn('supportCase', 'support-case')}</nav>`;
    if (window.WinwinCommunity?.supports(v))
      return (
        '<div class="market">' + html + window.WinwinCommunity.render(account) + dock() + '</div>'
      );
    if (v === 'feed') {
      html += `<section class="market-discovery-hero"><small>WINWIN · YOUR TIME</small><h2>${t(account.worker?.mode === 'worker' ? 'heroWorker' : 'heroClient')}</h2><p>${t('heroSub')}</p><div class="market-grid">${btn('new', 'create', 'primary')}${btn('availability', 'availability', 'secondary')}</div><span class="market-pass" aria-hidden="true">YOUR<br>TIME.<small>WINWIN PASS</small></span></section>`;
      html += (d.announcements || [])
        .map(
          (a) =>
            `<aside class="notice"><strong>${esc(a.title)}</strong><p>${esc(a.body)}</p></aside>`,
        )
        .join('');
      html += form(
        'search',
        input('q', 'search', 'search', 'maxlength="80"', state.q).replace(' required', '') +
          `<label class="field"><span>${t('category')}</span><select name="category"><option value="">${t('all')}</option>${(window.WinwinJobCategories?.map((c) => c.id) || ['concert', 'football', 'limited', 'restaurant', 'other']).map((c) => `<option value="${c}" ${c === state.category ? 'selected' : ''}>${t(c)}</option>`).join('')}</select></label>` +
          submitButton('browse'),
      );
      html +=
        '<div class="market-discovery-grid">' +
        [
          ...(d.posts || []).map((p) => ({ at: p.created_at || p.starts_at, html: postCard(p) })),
          ...(d.availability || []).map((p) => ({
            at: p.created_at || p.starts_at,
            html: `<article class="market-card availability-card"><div class="market-cover" aria-hidden="true">${t(p.category)}</div><span class="badge">${t('availability')}</span><h3>${esc(p.title)}</h3><p>${esc(p.venue)} · ${esc(p.city)}</p><small>${esc(date(p.starts_at))}</small><strong>${currency(p.amount)}</strong>${btn('offers', 'availability-detail:' + p.id, 'link')}</article>`,
          })),
        ]
          .sort((a, b) => b.at - a.at)
          .map((p) => p.html)
          .join('') +
        '</div>';
      if (!d.posts?.length && !d.availability?.length)
        html += `<div class="market-card"><h2>${t('empty')}</h2><p>${t('emptyHint')}</p>${btn('new', 'create', 'primary')}</div>`;
    }
    if (v === 'create')
      html += form(
        'create',
        (state.targetWorkerId
          ? '<input type="hidden" name="targetWorkerId" value="' + esc(state.targetWorkerId) + '">'
          : '') +
          input('title', 'jobTitle', 'text', 'minlength="5" maxlength="120"') +
          `<label class="field"><span>${t('category')}</span><select name="category">${(window.WinwinJobCategories?.map((c) => c.id) || ['concert', 'football', 'limited', 'restaurant', 'other']).map((c) => `<option value="${c}">${t(c)}</option>`).join('')}</select></label>` +
          input('venue', 'venue', 'text', 'minlength="3" maxlength="200"') +
          input('city', 'city', 'text', 'minlength="2" maxlength="80"') +
          area('details', 'details', 15) +
          input('startsAt', 'starts', 'datetime-local') +
          input('endsAt', 'ends', 'datetime-local') +
          `<div class="market-grid">${input('budgetMin', 'min', 'number', 'min="1" max="100000" step="0.01"')}${input('budgetMax', 'max', 'number', 'min="1" max="100000" step="0.01"')}</div><label class="check"><input type="checkbox" name="queueAllowed" required><span>${t('allowed')}</span></label>` +
          submitButton('save'),
      );
    if (v === 'post' && d.post) {
      const p = d.post;
      html += `<article class="market-card">${status(p.status)}<h2>${esc(p.title)}</h2><p>${esc(p.venue)} · ${esc(p.city)}</p><p>${esc(date(p.starts_at))} → ${esc(date(p.ends_at))}</p><strong>${currency(p.budget_min)}–${currency(p.budget_max)}</strong><p class="market-pre">${esc(p.details)}</p><small>${t('by')}: ${esc(p.customer_name)}</small></article>`;
      html += window.WinwinTimeUI?.terms(p.starts_at, p.ends_at, lang) || '';
      if (d.bookingId) html += btn('openBooking', 'booking:' + d.bookingId, 'primary');
      html +=
        `<h2>${t('offers')}</h2>` +
        (d.offers || [])
          .map(
            (o) =>
              `<article class="market-card"><div class="row"><strong>${esc(o.worker_name)}</strong>${status(o.status)}</div><h3>${currency(o.amount)}</h3>${feePanel(o.fees)}<p class="market-pre">${esc(o.note)}</p>${p.mine && p.status === 'open' && o.status === 'pending' ? btn('accept', 'review:' + o.id) : ''}</article>`,
          )
          .join('');
      if (!d.offers?.length) html += `<p class="notice">${t('noOffers')}</p>`;
      if (state.selected) {
        const o = d.offers.find((o) => o.id === state.selected);
        if (o)
          html += `<section class="market-card market-confirm"><h2>${t('review')}</h2><strong>${esc(o.worker_name)} · ${currency(o.amount)}</strong><p>${t('immutable')}</p>${feePanel(o.fees)}${window.WinwinTimeUI ? '<label class="time-check"><input type="checkbox" data-time-base-consent>' + window.WinwinTimeUI.t('baseConsent', lang) + '</label>' : ''}${btn('confirm', 'accept:' + o.id, 'primary').replace('<button ', '<button ' + (window.WinwinTimeUI ? 'disabled ' : ''))}</section>`;
      }
      if (state.offerPreview)
        html +=
          feePanel(state.offerPreview) +
          `<p class="market-pre">${esc(state.offerDraft?.note)}</p>` +
          btn('confirmOffer', 'offer-confirm', 'primary');
      if (p.status === 'open' && !p.mine) {
        if (account.worker?.workEligible) {
          const own = d.offers?.[0];
          html += form(
            'offer',
            input(
              'amount',
              'amount',
              'number',
              'min="1" max="100000" step="0.01"',
              own ? own.amount / 100 : '',
            ) +
              area('note', 'note') +
              '<p class="footnote">' +
              t('feeBaseHint') +
              '</p>' +
              submitButton('feePreview'),
          );
        } else
          html += `<p class="notice">${t('setup')}</p><button class="secondary" data-action="worker-onboarding">${t('setup')}</button>`;
      }
      if (p.mine && p.status === 'open') html += btn('close', 'close:' + p.id);
    }
    if (v === 'mine') {
      html +=
        `<h2>${t('mine')}</h2>` +
        (d.bookings || [])
          .map(
            (b) =>
              `<article class="market-card">${status(b.status)}<h3>${esc(b.title)}</h3><p>${esc(b.venue)}</p><strong>${currency(b.agreedTotal ?? b.amount)}</strong>${b.extensionAmount ? '<small>' + currency(b.baseAmount) + ' + ' + currency(b.extensionAmount) + '</small>' : ''}${btn('openBooking', 'booking:' + b.id)}</article>`,
          )
          .join('');
      html +=
        `<h2>${t('offers')}</h2>` +
        (d.offers || [])
          .map(
            (o) =>
              `<article class="market-card">${status(o.status)}<h3>${esc(o.title)}</h3><strong>${currency(o.amount)}</strong>${btn('offers', 'post:' + o.post_id)}</article>`,
          )
          .join('');
      html += (d.posts || []).map(postCard).join('');
      if (!d.bookings?.length && !d.offers?.length && !d.posts?.length)
        html += `<p class="notice">${t('empty')}</p>`;
    }
    if (v === 'booking' && d.booking) {
      const b = d.booking,
        partner = b.role === 'worker';
      if (['disputed', 'cancelled'].includes(b.status))
        html +=
          '<a class="primary" href="' +
          (account.preview
            ? '/demo/cases?booking=DEMO-J001'
            : '/cases?booking=' + encodeURIComponent(b.id)) +
          '">' +
          { th: 'ดูข้อเสนอคืนเงิน / ผลพิจารณา', en: 'Refund review / proposal', zh: '退款审核 / 方案' }[
            lang
          ] +
          '</a>';
      html += `<article class="market-card">${status(b.status)}<h2>${esc(d.post.title)}</h2><p>${esc(d.post.venue)} · ${esc(d.post.city)}</p><p>${esc(date(d.post.starts_at))} → ${esc(date(d.post.ends_at))}</p><p>${t('agreed')}: <strong>${currency(d.timing?.agreedTotal ?? b.amount)}</strong></p><p class="notice">${t('unpaid')}</p>${(d.participants || []).map((p) => `<p>${t(p.id === b.worker_id ? 'partner' : 'customer')}: ${esc(p.name)}</p>${btn('profile', 'profile:' + p.id, 'link')}`).join('')}</article>${window.WinwinTimeUI?.panel(d, lang) || ''}<div id="booking-live"></div>${feePanel(d.fees)}<section class="market-card"><h3>${t('payment_notice')}</h3><p>${t('noticeHelp')}</p><a class="primary" href="${account.preview ? '/api/demo/payment-notice-preview?lang=' + lang : '/api/market/bookings/' + encodeURIComponent(b.id) + '/payment-notice?format=html&amp;lang=' + lang}" target="_blank" rel="noopener noreferrer">${t('openPaymentNotice')}</a></section><p class="footnote">${t('gps')}</p>`;
      if (['accepted', 'waiting', 'near', 'handoff'].includes(b.status)) {
        let options = (
          partner && b.status === 'accepted'
            ? ['waiting']
            : partner && b.status === 'waiting'
              ? ['near']
              : !partner && b.status === 'handoff'
                ? ['completed']
                : []
        ).concat(['disputed']);
        const changeForm = form(
          'change',
          `<label class="field"><span>${t('update')}</span><select name="action">${options.map((x) => `<option value="${x}">${t({ waiting: 'arrive', near: 'nearly', completed: 'finish', cancelled: 'cancel', disputed: 'issue' }[x])}</option>`).join('')}</select></label>` +
            area('note', 'evidence', 5) +
            submitButton('update'),
        );
        html += options.every((x) => ['cancelled', 'disputed'].includes(x))
          ? `<details class="market-issue"><summary>${t('manage')}</summary>${changeForm}</details>`
          : changeForm;
      }
      if (b.status === 'near') {
        if (!partner)
          html += `<section class="market-card"><p>${t('codeHelp')}</p>${state.code ? `<strong class="market-code">${esc(state.code.code)}</strong><small>${esc(date(state.code.expiresAt))}</small>` : ''}${btn('makeCode', 'code', 'primary')}</section>`;
        else
          html += form(
            'handover',
            input(
              'code',
              'code',
              'text',
              'inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code"',
            ) + submitButton('submitCode'),
          );
      }
      html +=
        (window.WinwinOperationsUI?.issueMarkup(d, lang) || '') +
        (window.WinwinOperationsUI?.safetyMarkup(
          {
            id: partner ? b.customer_id : b.worker_id,
            bookingId: b.id,
            blocked: !!d.operations?.blocked,
            pairBlocked: !!d.operations?.pairBlocked,
          },
          lang,
        ) || '');
      html += `${b.status === 'completed' ? btn('writeReview', 'write-review:' + b.id, 'primary') : ''}${btn('supportCase', 'support-case:' + b.id)}<p class="footnote">${t('noPayout')}</p><h2>${t('timeline')}</h2><ol class="market-timeline">${(d.events || []).map((e) => `<li><strong>${t(e.kind)}</strong><small>${esc(date(e.created_at))}</small><p class="market-pre">${esc(e.note)}</p></li>`).join('')}</ol>`;
    }
    if (v === 'notices')
      html +=
        (window.WinwinOperationsUI?.prefsMarkup(d.preferences, lang) || '') +
          (d.notices || [])
            .map(
              (n) =>
                `<article class="market-card"><strong>${t(n.kind === 'offer' ? 'offers' : n.kind)}</strong><small>${esc(date(n.created_at))}</small>${n.kind === 'venue_updated' ? '<a class="secondary" href="/venues?mode=mine#reservation-' + encodeURIComponent(n.resource_id) + '">' + t(n.kind) + '</a>' : n.kind === 'refund_review_updated' ? '<a class="secondary" href="/cases?booking=' + encodeURIComponent(n.resource_id) + '">' + t(n.kind) + '</a>' : n.kind === 'support_reply' ? '<a class="secondary" href="/support?ticket=' + encodeURIComponent(n.resource_id) + '">' + t('supportCase') + '</a>' : n.kind === 'support_updated' ? btn('supportCase', 'support-case') : btn(n.kind === 'offer' || n.kind === 'direct_request' ? 'offers' : 'openBooking', (n.kind === 'offer' || n.kind === 'direct_request' ? 'post:' : 'booking:') + n.resource_id)}${!n.read_at ? btn('read', 'read:' + n.id, 'link') : ''}</article>`,
            )
            .join('') || `<p class="notice">${t('noNotices')}</p>`;
    html += `<div class="links"><a class="link" href="${account.preview ? '/demo/venues' : '/venues'}">🍽️ ${{ th: 'จองร้านโดยตรง', en: 'Book a venue directly', zh: '直接预约商家' }[lang]}</a><a class="link" href="${account.preview ? '/demo/reports' : '/reports'}">📄 ${{ th: 'รายได้รวม · สัปดาห์ / เดือน / ปี', en: 'Monthly / annual reports', zh: '月度 / 年度报告' }[lang]}</a>${btn('refresh', 'refresh')}<button class="link" data-action="account">${t('account')}</button></div>`;
    return `<div class="market">${html}${dock()}</div>`;
  }
  async function click(action, api) {
    const [a, id] = action.split(':');
    if (
      window.WinwinCommunity &&
      (window.WinwinCommunity.supports(a) || a.startsWith('community-'))
    ) {
      const result = await window.WinwinCommunity.click(action, api);
      if (result?.targetWorkerId) {
        state.targetWorkerId = result.targetWorkerId;
        return load(api, 'create');
      }
      state.view = result?.view || a;
      return;
    }
    if (['feed', 'mine', 'create', 'notices'].includes(a)) {
      state.targetWorkerId = null;
      return load(api, a);
    }
    if (a === 'post' || a === 'booking') return load(api, a, id);
    if (a === 'refresh')
      return load(api, state.view, state.data?.booking?.id || state.data?.post?.id);
    if (a === 'review') {
      state.selected = id;
      return;
    }
    if (a === 'offer-confirm') {
      state.data = await api('market/posts/' + state.data.post.id + '/offer', {
        ...state.offerDraft,
        feePolicyVersion: state.offerPreview.policyVersion,
      });
      state.offerDraft = null;
      state.offerPreview = null;
      return;
    }
    if (a === 'accept') {
      const o = state.data.offers.find((o) => o.id === id);
      state.data = await api('market/posts/' + state.data.post.id + '/accept', {
        offerId: id,
        version: o.version,
        feePolicyVersion: o.fees?.policyVersion,
      });
      state.view = 'booking';
      state.selected = null;
      return;
    }
    if (a === 'close') {
      state.data = await api('market/posts/' + id + '/close', {});
      return;
    }
    if (a === 'code') {
      state.code = await api('market/bookings/' + state.data.booking.id + '/handover-code', {});
      return;
    }
    if (a === 'read') {
      await api('market/notices/' + id, {});
      return load(api, 'notices');
    }
  }
  async function submit(action, data, api) {
    if (action.startsWith('time-')) {
      const endpoint = {
        'time-extend': 'extend',
        'time-respond': 'extension-response',
        'time-courtesy': 'courtesy',
        'time-release': 'time-release',
        'time-arrival': 'arrive',
      }[action];
      if (!endpoint) throw { code: 'TIME_INVALID' };
      if (action === 'time-arrival') {
        const prepared = await window.WinwinTimeUI.prepareArrival(data, api, state.data.booking.id);
        state.data = await api('market/bookings/' + state.data.booking.id + '/arrive', {
          ...prepared,
          version: state.data.booking.version,
        });
        return;
      }
      state.data = await api('market/bookings/' + state.data.booking.id + '/' + endpoint, {
        ...data,
        minutes: Number(data.minutes),
        version: state.data.booking.version,
        confirmed: data.confirmed === 'on',
      });
      return;
    }
    if (
      state.view === 'booking' &&
      (action === 'community-user-block' || action === 'community-user-report')
    ) {
      await api(
        'market/profiles/' +
          data.targetId +
          '/' +
          (action === 'community-user-block' ? 'block' : 'report'),
        action === 'community-user-block'
          ? { enabled: data.enabled === 'true' }
          : { category: data.category, details: data.details, bookingId: state.data?.booking?.id },
      );
      return load(api, 'booking', state.data.booking.id);
    }
    if (action.startsWith('community-')) {
      const result = await window.WinwinCommunity.submit(action, data, api);
      if (result?.postData) {
        state.data = result.postData;
        state.view = 'post';
      } else state.view = result?.view || state.view;
      return;
    }
    if (action === 'ops-issue') {
      state.data = await api('market/bookings/' + state.data.booking.id + '/issue', {
        kind: data.kind,
        reason: data.reason,
        details: data.details,
        etaMinutes: Number(data.etaMinutes),
        version: state.data.booking.version,
      });
      state.code = null;
      return;
    }
    if (action === 'ops-preferences') {
      await api('market/notification-preferences', {
        reminders: data.reminders === 'on',
        chat: data.chat === 'on',
      });
      return load(api, 'notices');
    }
    if (action === 'search') {
      state.q = data.q;
      state.category = data.category;
      return load(api, 'feed');
    }
    const amount = (v) => {
      if (!/^\d+(?:\.\d{1,2})?$/.test(v)) throw { code: 'MARKET_INVALID' };
      return Math.round(Number(v) * 100);
    };
    if (action === 'create') {
      state.data = await api('market/posts', {
        ...data,
        startsAt: Date.parse(data.startsAt + (data.startsAt.length === 16 ? ':00' : '') + '+07:00'),
        endsAt: Date.parse(data.endsAt + (data.endsAt.length === 16 ? ':00' : '') + '+07:00'),
        budgetMin: amount(data.budgetMin),
        budgetMax: amount(data.budgetMax),
        queueAllowed: data.queueAllowed === 'on',
      });
      state.view = 'post';
    }
    if (action === 'offer') {
      const old = state.data.offers?.[0];
      state.offerDraft = { amount: amount(data.amount), note: data.note, version: old?.version };
      state.offerPreview = await api('market/fee-preview', { amount: state.offerDraft.amount });
    }
    if (action === 'change') {
      state.data = await api('market/bookings/' + state.data.booking.id + '/change', {
        ...data,
        version: state.data.booking.version,
      });
      state.code = null;
    }
    if (action === 'handover') {
      state.data = await api('market/bookings/' + state.data.booking.id + '/handover', data);
      state.code = null;
    }
  }
  window.WinwinMarket = {
    render,
    load,
    click,
    submit,
    errors,
    syncBooking(d) {
      if (state.view === 'booking' && state.data?.booking?.id === d.booking.id) state.data = d;
    },
    context() {
      return state.view === 'booking' ? state.data : null;
    },
    clear() {
      window.WinwinCommunity?.clear();
      state.targetWorkerId = null;
      state.unreadCount = 0;
      state.data = null;
      state.code = null;
      state.selected = null;
      state.offerDraft = null;
      state.offerPreview = null;
      state.view = 'feed';
    },
  };
})();
