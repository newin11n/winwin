import { jobCategories } from './job-categories.mjs';
import { readFileSync } from 'node:fs';
import { webcrypto, randomBytes } from 'node:crypto';
import vm from 'node:vm';
import { AuthError } from './auth.mjs';
import { feeQuote } from './fees.mjs';

const revision = 'market-demo-2026-10-v4';
function baseState(fragment) {
  const make = () => ({
      dataset: { initialView: 'mobile' },
      style: { setProperty() {} },
      setAttribute() {},
      addEventListener() {},
      querySelector() {
        return null;
      },
      querySelectorAll() {
        return [];
      },
    }),
    root = make(),
    phone = make(),
    admin = make();
  const context = {
    crypto: webcrypto,
    TextEncoder,
    document: {
      getElementById(id) {
        return id === 'wq-design' ? root : id === 'q-admin' ? admin : phone;
      },
      addEventListener() {},
    },
    window: { addEventListener() {} },
  };
  const js = fragment
    .match(/<script>([\s\S]*?)<\/script>/)[1]
    .replace('render();showView(s.view);', 'globalThis.seed=JSON.parse(JSON.stringify(s));');
  vm.runInNewContext(js, context, { timeout: 1000 });
  return context.seed;
}
function extendCategoryExamples(s, now) {
  const examples = [
    ['sports', 'รับต่อคิววอลเลย์บอล · รอบบ่าย', 'สนามกีฬาในร่มตัวอย่าง · ประตู 2'],
    ['fanmeet', 'รับต่อคิวแฟนมีต · จุดรับริสต์แบนด์', 'ฮอลล์ตัวอย่าง · จุดลงทะเบียน'],
    ['food', 'ต่อคิวซื้อเบเกอรีร้านดัง · รอบเช้า', 'ร้านเบเกอรีตัวอย่าง · หน้าร้าน'],
    ['exhibition', 'ต่อคิวเข้าบูทงานหนังสือ', 'ศูนย์ประชุมตัวอย่าง · บูทกิจกรรม'],
    ['popup', 'รับคิวป๊อปอัปสโตร์ · วันเปิดตัว', 'ศูนย์การค้าตัวอย่าง · โซนกิจกรรม'],
    ['ticket', 'ต่อคิวซื้อบัตรหน้างาน · รอบจำหน่ายทั่วไป', 'จุดจำหน่ายบัตรตัวอย่าง · ช่องบริการ'],
  ];
  for (const [i, [type, title, place]] of examples.entries()) {
    const c = jobCategories.find((c) => c.id === type),
      key = 'LCAT_' + type;
    if (s.listings.some((l) => l.id === key)) continue;
    const date = new Date(now + (i + 3) * 86400000 + 7 * 3600000).toISOString().slice(0, 10),
      worker = i % 3;
    s.listings.push({
      ...s.listings[0],
      id: key,
      worker,
      title,
      place,
      category: c.name.th,
      service: 'ต่อคิวเข้างาน',
      startsAt: date + 'T10:00',
      endsAt: date + 'T13:00',
      capacity: 2,
      booked: 0,
      rate: 150,
      cover: type === 'food' ? 'table' : 'event',
      details:
        c.example + ' · ตกลงจุดส่งต่อและอัปเดตคิวทุก 30 นาที ค่ารอไม่รวมค่าบัตร อาหาร หรือสินค้า · ข้อมูลตัวอย่าง',
      tags: c.name.th + ',งานตัวอย่าง',
    });
    const profile = s.workerProfiles.find((p) => p.worker === worker);
    if (profile && !profile.categories.includes(c.name.th)) profile.categories.push(c.name.th);
  }
  return s;
}
export function demoFixture(fragment, clock = Date.now) {
  const s = baseState(fragment),
    now = clock();
  const day = (offset, hour = 13) => {
    const d = new Date(now + offset * 86400000 + 7 * 3600000);
    return d.toISOString().slice(0, 10) + 'T' + String(hour).padStart(2, '0') + ':00';
  };
  s.page = 'home';
  s.role = 'client';
  s.view = 'mobile';
  s.lang = 'th';
  s.config.brand = '#ffd43b';
  s.config.white = '#ffffff';
  s.users.find((u) => u.id === 'U001').name = 'แพรว · ลูกค้าตัวอย่าง';
  const titles = [
    ['คอนเสิร์ต', 'คิวคอนเสิร์ต Summer Sound', 'อิมแพ็ค เมืองทองธานี · ทางเข้า A', 0],
    ['ฟุตบอล', 'รับต่อคิวฟุตบอลนัดพิเศษ', 'สนามราชมังคลากีฬาสถาน · ประตู 3', 0],
    ['สินค้าลิมิเต็ด', 'รับคิวรองเท้ารุ่นลิมิเต็ด', 'สยามสแควร์ · หน้าร้านตัวอย่าง', 2],
    ['จองโต๊ะ', 'รับจองโต๊ะดินเนอร์วันเสาร์', 'ร้านอาหารตัวอย่าง · ทองหล่อ', 1],
    ['คอนเสิร์ต', 'ต่อคิวแฟนมีตโซนยืน', 'ศูนย์ประชุมสิริกิติ์ · ฮอลล์ 2', 0],
    ['ร้านอาหาร', 'รับคิวร้านดังช่วงเที่ยง', 'เซ็นทรัลเวิลด์ · ชั้น 6', 1],
    ['สินค้าลิมิเต็ด', 'รับคิวซื้อ Art Toy เปิดตัว', 'ห้างตัวอย่าง · สยาม', 2],
    ['ฟุตบอล', 'รับคิวบอลลีกวันอาทิตย์', 'สนามตัวอย่าง · ฝั่งตะวันออก', 0],
  ];
  s.listings = titles.map(([category, title, place, worker], i) => ({
    id: 'LD' + (101 + i),
    worker,
    title,
    place,
    city: i % 2 ? 'กรุงเทพฯ' : 'นนทบุรี',
    district: i % 2 ? 'ปทุมวัน' : 'ปากเกร็ด',
    startsAt: day(i + 2, 10 + (i % 6)),
    endsAt: day(i + 2, 14 + (i % 6)),
    displayAt: '',
    category,
    service: category === 'จองโต๊ะ' || category === 'ร้านอาหาร' ? 'จองโต๊ะ' : 'ต่อคิวเข้างาน',
    details:
      'รับต่อคิวตามวันเวลาที่ระบุ อัปเดตลำดับคิวพร้อมภาพทุก 30 นาที นัดส่งต่อบริเวณทางเข้าก่อนถึงคิว 20 นาที ค่ารอไม่รวมบัตรหรือค่าสินค้า',
    rate: 150 + (i % 3) * 25,
    capacity: 3,
    booked: i % 2,
    status: 'published',
    deleted: false,
    languages: worker === 1 ? ['th', 'zh'] : ['th', 'en'],
    tags: category + ',ต่อคิว,งานแนะนำ',
    cover: category === 'จองโต๊ะ' || category === 'ร้านอาหาร' ? 'table' : 'event',
  }));
  s.requests = Array.from({ length: 6 }, (_, i) => ({
    ...s.requests[i % 3],
    id: 'RD' + (201 + i),
    owner: i % 2 ? 'client-other' : 'client-demo',
    author: i % 2 ? 'คุณต้น · ลูกค้าตัวอย่าง' : 'แพรว · ลูกค้าตัวอย่าง',
    title: [
      'หาคนต่อคิวคอนเสิร์ต · โซนยืน',
      'หาคนต่อคิวฟุตบอล · ฝั่งตะวันออก',
      'หาคนซื้อรองเท้าลิมิเต็ด · ไซซ์ 42',
      'หาคนรับคิวร้านอาหาร · 4 ที่นั่ง',
      'หาคนต่อคิวแฟนมีต · ทางเข้า B',
      'หาคนรับคิว Art Toy · รอบเช้า',
    ][i],
    category: ['คอนเสิร์ต', 'ฟุตบอล', 'สินค้าลิมิเต็ด', 'จองโต๊ะ', 'คอนเสิร์ต', 'สินค้าลิมิเต็ด'][i],
    place: titles[i][2],
    city: i % 2 ? 'กรุงเทพฯ' : 'นนทบุรี',
    district: i % 2 ? 'ปทุมวัน' : 'ปากเกร็ด',
    startsAt: day(i + 4, 10),
    endsAt: day(i + 4, 13),
    budgetMin: 350,
    budgetMax: 600,
    quantity: i === 3 ? 4 : 1,
    languages: i % 2 ? ['th', 'zh'] : ['th', 'en'],
    experience: 'same-type',
    updates: 'ทุก 30 นาที',
    handover: 'นัดรับช่วงคิวบริเวณทางเข้า ก่อนถึงคิวประมาณ 20 นาที',
    itemName: i === 2 ? 'รองเท้ารุ่นเปิดตัว' : i === 5 ? 'Art Toy รุ่นตัวอย่าง' : 'ไม่ต้องซื้อสินค้า',
    variant: i === 2 ? 'ไซซ์ 42 · สีครีม' : i === 5 ? 'กล่องสุ่ม 1 กล่อง' : 'ไม่ระบุตัวเลือก',
    purchaseBudget: i === 2 ? 6500 : i === 5 ? 450 : 0,
    details:
      'ต้องการผู้รับงานที่ตรงต่อเวลา เคยรับงานประเภทนี้ สื่อสารภาษาไทยได้ และอัปเดตตำแหน่งพร้อมหมายเลขคิวเป็นระยะ ลูกค้ามารับช่วงคิวเอง',
    tags: 'ต่อคิว,' + titles[i][0] + ',หาคนรอแทน',
    status: 'open',
    deleted: false,
  }));
  s.proposals = [0, 1, 2].map((worker, i) => ({
    id: 'PD' + (301 + i),
    requestId: 'RD201',
    worker,
    quote: 450 + i * 50,
    note: 'สะดวกตามวันเวลาที่ระบุ เคยต่อคิวงานประเภทนี้และอัปเดตคิวพร้อมภาพทุก 30 นาที นัดส่งต่อที่ทางเข้า A ได้ครับ/ค่ะ',
    status: 'submitted',
    availabilityConfirmed: true,
  }));
  const details = {
    person: 0,
    category: 'คอนเสิร์ต',
    service: 'ต่อคิวเข้างาน',
    event: 'Summer Sound · คิวตัวอย่างของคุณ',
    place: 'อิมแพ็ค เมืองทองธานี · ทางเข้า A',
    date: day(1).slice(0, 10),
    time: '13:00',
    hours: 2,
    guests: 1,
    note: 'อัปเดตทุก 30 นาที แจ้งก่อนใกล้ถึงคิว 20 นาที นัดส่งต่อบริเวณทางเข้า A',
    offerId: null,
    offerRate: 150,
  };
  s.job = {
    id: 'JD1001',
    status: 'waiting',
    customerId: 'U001',
    workerId: 0,
    laborPrice: 300,
    workerPay: 300,
    fee: 20,
    feeKind: 'standard',
    total: 320,
    payment: {
      status: 'paid',
      method: 'promptpay',
      amount: 320,
      receipt: 'DEMO-RECEIPT-1001',
      settlement: 'pending-demo',
    },
    details,
    createdAt: new Date(now - 3600000).toISOString(),
    repeatOf: null,
  };
  Object.assign(s, details);
  s.activeBookingBackup = null;
  s.job.meetingPoint = {
    latitude: 13.912,
    longitude: 100.548,
    label: 'จุดนัดพบตัวอย่าง · ทางเข้า A',
    sample: true,
  };
  s.job.demoGeo = {
    phase: 'arrived',
    sharing: true,
    sample: true,
    updatedAt: now,
    expiresAt: now + 1800000,
    point: { latitude: 13.9119, longitude: 100.5479, accuracy: 20 },
  };
  s.bookingHistory = Array.from({ length: 4 }, (_, i) => ({
    ...JSON.parse(JSON.stringify(s.job)),
    id: 'JD' + (900 + i),
    status: 'done',
    workerId: i < 2 ? 0 : i === 2 ? 1 : 2,
    total: 320 + i * 50,
    laborPrice: 300 + i * 50,
    workerPay: 300 + i * 50,
    fee: 20,
    details: {
      ...details,
      person: i < 2 ? 0 : i === 2 ? 1 : 2,
      event: [
        'คอนเสิร์ต City Lights · รับคิวเรียบร้อย',
        'ต่อคิวงานแฟนมีต · ส่งต่อสำเร็จ',
        'จองโต๊ะร้านอาหาร · 4 ที่นั่ง',
        'ต่อคิวรองเท้าลิมิเต็ด · รอบเปิดร้าน',
      ][i],
      date: day(-7 - i * 3).slice(0, 10),
      place: titles[i][2],
    },
    payment: {
      status: 'paid',
      method: i % 2 ? 'card' : 'promptpay',
      amount: 320 + i * 50,
      receipt: 'DEMO-RECEIPT-' + i,
      settlement: 'completed-demo',
    },
    createdAt: new Date(now - (8 + i * 3) * 86400000).toISOString(),
    completedAt: new Date(now - (7 + i * 3) * 86400000).toISOString(),
  }));
  s.verifiedReviews = s.bookingHistory.flatMap((j, i) => [
    {
      id: 'VD' + i,
      jobId: j.id,
      from: 'U001',
      to: i < 2 ? 'U002' : i === 2 ? 'U003' : 'U004',
      stars: i === 2 ? 4 : 5,
      note: 'ตรงต่อเวลา อัปเดตคิวชัดเจน ส่งต่อสะดวก',
      at: j.completedAt,
    },
    {
      id: 'VDC' + i,
      jobId: j.id,
      from: i < 2 ? 'U002' : i === 2 ? 'U003' : 'U004',
      to: 'U001',
      stars: 5,
      note: 'ลูกค้าสื่อสารชัดเจน มารับคิวตามนัด',
      at: j.completedAt,
    },
  ]);
  s.relationships = [
    { from: 'U001', to: 'U002', following: true, favorite: true },
    { from: 'U001', to: 'U003', following: true, favorite: true },
    { from: 'U001', to: 'U004', following: true, favorite: false },
    { from: 'U002', to: 'U001', following: true, favorite: true },
  ];
  s.savedOffers = ['LD101', 'LD103', 'LD104'];
  s.savedRequests = ['RD202', 'RD203'];
  s.selectedDemand = 'RD201';
  s.messages = [
    'ถึงจุดต่อคิวแล้วค่ะ ตอนนี้คิว #18 บริเวณทางเข้า A',
    'ขอบคุณครับ/ค่ะ แจ้งก่อนใกล้ถึงคิวประมาณ 20 นาทีนะ',
  ];
  s.workEvidence = [
    {
      id: 'ED001',
      jobId: 'JD1001',
      workerId: 0,
      location: 'ทางเข้า A · จุดนัดหมายตัวอย่าง',
      queue: '18',
      note: 'ถึงจุดต่อคิวแล้ว คิวกำลังเคลื่อนตามปกติ จะอัปเดตครั้งต่อไปใน 30 นาที',
      fileName: 'ภาพหลักฐานคิวตัวอย่าง',
      at: new Date(now - 1800000).toISOString(),
    },
    ...s.bookingHistory.map((j, i) => ({
      id: 'EDH' + i,
      jobId: j.id,
      workerId: j.workerId,
      location: j.details.place,
      queue: String(8 + i),
      note: 'ส่งต่อคิวเรียบร้อย ลูกค้ายืนยันรับช่วงแล้ว',
      fileName: 'หลักฐานงานตัวอย่าง ' + (i + 1),
      at: j.completedAt,
    })),
  ];
  s.supportCases = [
    {
      id: 'SD001',
      jobId: 'JD900',
      from: 'U001',
      reason: 'handover',
      details: 'ขอช่วยตรวจสอบจุดรับคิว เนื่องจากมีการเปลี่ยนทางเข้า เจ้าหน้าที่ได้ประสานจุดนัดพบให้เรียบร้อยแล้ว',
      replacement: false,
      status: 'resolved',
      adminNote: 'ตรวจสอบแชตและหลักฐาน ลูกค้ายืนยันรับคิวเรียบร้อย ปิดเรื่องตัวอย่าง',
      at: new Date(now - 7 * 86400000).toISOString(),
    },
  ];
  s.postQuestions = [
    { id: 'QD001', post: 'RD201', role: 'worker', text: 'นัดส่งต่อคิวทางเข้า A ได้ใช่ไหมครับ/คะ' },
    { id: 'QD002', post: 'RD201', role: 'client', text: 'ได้ค่ะ แจ้งล่วงหน้า 20 นาทีก่อนถึงคิวได้เลย' },
  ];
  s.announcements[0].title = {
    th: 'ตัวอย่าง: เผื่อเวลาเดินทางช่วงฝนตก',
    en: 'Demo: allow extra travel time in rain',
    zh: '示例：雨天请预留出行时间',
  };
  s.announcements.push({
    id: 'AD102',
    title: {
      th: 'ตัวอย่าง: อัปเดตคิวทุก 30 นาที',
      en: 'Demo: queue updates every 30 minutes',
      zh: '示例：每30分钟更新排队信息',
    },
    body: {
      th: 'ตกลงเวลาและจุดส่งต่อคิวในแชตก่อนเริ่มงาน เก็บการชำระเงินและหลักฐานไว้ในแอป',
      en: 'Agree on time and handover location in chat before work starts.',
      zh: '开始前请在聊天中约定时间和交接地点。',
    },
    severity: 'info',
    audience: 'all',
    area: 'ทุกพื้นที่',
    startsAt: '',
    endsAt: '',
    status: 'published',
    dismissible: true,
  });
  s.audit = [
    {
      id: 'AUD001',
      actor: 'แอดมินตัวอย่าง',
      entity: 'ข้อมูลแอป',
      action: 'เพิ่มงาน ผู้ใช้ ประวัติ แชต และรีวิวเพื่อทดลองหน้าจอ',
      at: new Date(now).toISOString(),
    },
  ];
  for (const listing of s.listings) listing.displayAt = day(-1, 9);
  for (const job of s.bookingHistory)
    job.details.offerRate = job.laborPrice / Number(job.details.hours);
  s.announcements[0].startsAt = day(-2, 9);
  s.announcements[0].endsAt = day(10, 22);
  s.adminPage = 'overview';
  s.rating = 5;
  s.demoChecks = {
    U001: {
      phone: true,
      email: true,
      identity: false,
      bank: false,
      profile: false,
      legalName: 'แพรว ตัวอย่าง',
    },
    U002: {
      phone: true,
      email: true,
      identity: true,
      bank: true,
      profile: true,
      legalName: 'มินท์ ตัวอย่าง',
    },
    U003: {
      phone: true,
      email: true,
      identity: true,
      bank: true,
      profile: true,
      legalName: 'นนท์ ตัวอย่าง',
    },
    U004: {
      phone: true,
      email: true,
      identity: true,
      bank: true,
      profile: true,
      legalName: 'พลอย ตัวอย่าง',
    },
  };
  return extendCategoryExamples(s, now);
}
const json = (value) =>
  JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
export class DemoService {
  constructor(auth) {
    this.a = auth;
    this.fragment = readFileSync(
      new URL('../prototype/winwin-queue.html', import.meta.url),
      'utf8',
    );
    auth.db.exec(
      'CREATE TABLE IF NOT EXISTS demo_fixtures(revision TEXT PRIMARY KEY,payload TEXT NOT NULL);CREATE TABLE IF NOT EXISTS demo_states(token_hash TEXT PRIMARY KEY,payload TEXT NOT NULL,updated_at INTEGER NOT NULL);',
    );
    if (!auth.get('SELECT revision FROM demo_fixtures WHERE revision=?', revision))
      auth.run(
        'INSERT INTO demo_fixtures VALUES(?,?)',
        revision,
        JSON.stringify(demoFixture(this.fragment, auth.clock)),
      );
    this.seed = extendCategoryExamples(
      JSON.parse(auth.get('SELECT payload FROM demo_fixtures WHERE revision=?', revision).payload),
      auth.clock(),
    );
  }
  normalize(state) {
    if (!this.fees) return state;
    for (const j of [state.job, ...(state.bookingHistory || [])]) {
      if (!j) continue;
      const labor = j.laborPrice ?? j.workerPay;
      if (!Number.isFinite(labor) || labor < 0) continue;
      const q = this.fees.quote(Math.round(labor * 100));
      j.laborPrice = q.gross / 100;
      j.fee = q.feeGross / 100;
      j.workerPay = q.workerBeforeWithholding / 100;
      j.total = q.gross / 100;
      j.feeKind = 'standard';
      j.feePlan = q;
      if (j.payment) j.payment.amount = j.total;
    }
    return state;
  }
  load(raw) {
    const row =
      raw && this.a.get('SELECT payload FROM demo_states WHERE token_hash=?', this.a.digest(raw));
    if (!row) return this.normalize(JSON.parse(JSON.stringify(this.seed)));
    const saved = JSON.parse(row.payload),
      out = { ...JSON.parse(JSON.stringify(this.seed)), ...saved };
    if (saved.records) {
      for (const key of [
        'listings',
        'announcements',
        'users',
        'serviceCategories',
        'requests',
        'workerProfiles',
        'proposals',
      ]) {
        const values = JSON.parse(JSON.stringify(this.seed[key] || [])),
          id = key === 'workerProfiles' ? 'worker' : 'id';
        for (const value of saved.records[key] || []) {
          const at = values.findIndex((v) => v[id] === value[id]);
          if (at < 0) values.push(value);
          else values[at] = value;
        }
        out[key] = values;
      }
      delete out.records;
    }
    return this.normalize(out);
  }
  save(raw, value) {
    if (
      !raw ||
      raw.length !== 43 ||
      !value ||
      typeof value !== 'object' ||
      Array.isArray(value) ||
      value.version !== 2
    )
      throw new AuthError(400, 'INVALID_DEMO_STATE');
    const payload = JSON.stringify(value);
    if (Buffer.byteLength(payload) > 96000) throw new AuthError(413, 'BODY_TOO_LARGE');
    this.a.run(
      'INSERT OR REPLACE INTO demo_states VALUES(?,?,?)',
      this.a.digest(raw),
      payload,
      this.a.clock(),
    );
    return { ok: true, demo: true };
  }
  page(raw, view, nonce, screen = null) {
    const state = this.load(raw);
    state.view = view;
    if (screen === 'partner') {
      state.role = 'client';
      state.page = 'account';
    }
    let fragment = this.fragment;
    const publicPolicy = this.fees
      ? ((p) => ({
          feeBps: p.feeBps,
          vatBps: p.vatBps,
          vatStatus: p.vatStatus,
          vatReviewAt: p.vatReviewAt,
          version: p.version,
        }))(this.fees.policy())
      : null;
    const bridge = `window.WinwinDemoFeePolicy=${json(publicPolicy)};window.openai={widgetState:{privateContent:${json(state)}},setWidgetState:async function(value){const response=await fetch('/api/demo/state',{method:'POST',headers:{'Content-Type':'application/json','X-Winwin-Request':'1'},body:JSON.stringify(value.privateContent)});if(!response.ok)throw new Error('บันทึกข้อมูลตัวอย่างไม่สำเร็จ');}};`;
    const setup = `const demoFilled=new WeakSet();function demoPopulateDrafts(){for(const d of [s.demandDraft,s.listingDraft]){if(!d||demoFilled.has(d))continue;demoFilled.add(d);const src=d===s.demandDraft?${json(this.seed.requests[0])}:${json(this.seed.listings[0])};for(const[k,v]of Object.entries(src)){if(['id','owner','author','worker','booked','status'].includes(k))continue;if(d[k]===undefined||d[k]===''||Array.isArray(d[k])&&!d[k].length)d[k]=JSON.parse(JSON.stringify(v));}}if(s.proposalDraft&&!s.proposalDraft.note)s.proposalDraft.note='สะดวกตามวันเวลาที่ระบุ มีประสบการณ์งานประเภทนี้ และอัปเดตคิวทุก 30 นาที';if(s.page==='evidence-editor'&&!s.evidenceDraft)s.evidenceDraft={location:s.job?.details.place||'ทางเข้า A',queue:'18',note:'ถึงจุดต่อคิวแล้ว จะอัปเดตพร้อมหมายเลขคิวทุก 30 นาที',fileName:'หลักฐานภาพหน้างานตัวอย่าง'};}
const demoView=${json(view)},demoRole=${json(state.role || 'client')},demoPage=${json(state.page || 'home')};authSignIn(authRuntime.accounts.find(a=>a.id===(demoRole==='worker'?'U002':'U001')),demoRole);s.page=authPages.has(demoPage)?'home':demoPage;s.view=demoView;
const demoBar=document.getElementById('demo-bar');demoBar.addEventListener('click',e=>{const mode=e.target.closest('[data-demo-mode]')?.dataset.demoMode;if(!mode)return;if(mode==='admin'){location.assign('/demo/admin');return;}const backupPage=s.page;authSignIn(authRuntime.accounts.find(a=>a.id===(mode==='worker'?'U002':'U001')),mode==='worker'?'worker':'client');s.page=mode!=='admin'&&['tracking','worker-job','jobs','handoff'].includes(backupPage)?(mode==='worker'?'worker-job':'tracking'):'home';showView(mode==='admin'?'admin':'mobile');persist();});
demoBar.addEventListener('change',e=>{const scene=e.target.matches('[data-demo-scene]')?e.target.value:null;if(!scene)return;restoreActiveBooking();if(['accepted','traveling','waiting','payment','handoff'].includes(scene)){s.job=${json(this.seed.job)};Object.assign(s,s.job.details);s.activeBookingBackup=null;s.job.status=scene==='handoff'?'near':['payment','accepted','traveling'].includes(scene)?'accepted':'waiting';if(['accepted','traveling','payment'].includes(scene))s.job.demoGeo={phase:scene==='traveling'?'traveling':'not_departed',sharing:false,sample:true};else if(s.job.demoGeo){s.job.demoGeo.updatedAt=Date.now();s.job.demoGeo.expiresAt=Date.now()+1800000;}s.job.payment.status=scene==='payment'?'pending':'paid';s.page=['accepted','traveling','waiting'].includes(scene)?'tracking':scene;}else if(scene==='complete'){s.job=JSON.parse(JSON.stringify(s.bookingHistory[0]));Object.assign(s,s.job.details);s.page='tracking';}else{s.page=scene;if(scene==='proposals')s.selectedDemand='RD201';if(scene==='profile')s.person=0;}if(['payment','handoff','complete','proposals','worker-onboarding'].includes(scene))authSignIn(authRuntime.accounts.find(a=>a.id==='U001'),'client');if(['payment','handoff','complete','proposals','worker-onboarding'].includes(scene))s.page=scene==='complete'?'tracking':scene==='worker-onboarding'?'account':scene;showView('mobile');persist();});
`;
    fragment = fragment.replace(
      'data-support-field="details" maxlength="600"></textarea>',
      'data-support-field="details" maxlength="600">ขอให้ช่วยตรวจสอบจุดส่งต่อคิว เนื่องจากบริเวณทางเข้ามีคนหนาแน่นและติดต่อหาจุดนัดพบไม่เจอ</textarea>',
    );
    fragment = fragment.replace(
      'function render(){normalizeHostedFees();authGuardPage();',
      'function render(){demoPopulateDrafts();normalizeHostedFees();authGuardPage();',
    );
    fragment = fragment.replace(
      'phone.innerHTML=localizeMarkup(markup);authRestoreFields();',
      'phone.innerHTML=localizeMarkup(markup);authRestoreFields();window.WinwinExperience?.mount({phone,state:s,render,persist,actor:currentAccount,workerAccount});window.WinwinProfileUI?.mountDemo({phone,state:s,actor:currentAccount,workerAccount,render,persist});window.WinwinOperationsUI?.mountDemo({phone,state:s,actor:currentAccount,workerAccount,customerAccount,render,persist});window.WinwinTimeUI?.mountDemo({phone,state:s,actor:currentAccount,workerAccount,price,render,persist});',
    );
    fragment = fragment.replace(
      'window.WinwinExperience?.mount({phone,state:s,render,persist,actor:currentAccount,workerAccount});',
      `window.WinwinExperience?.mount({phone,state:s,render,persist,actor:currentAccount,workerAccount});window.WinwinOnboarding?.mount({phone,state:s,render,persist,actor:currentAccount,ensureWorker:()=>{authEnsureWorker(authMe());s.workerId=authMe().workerIndex;const p=s.workerProfiles.find(p=>p.worker===s.workerId);if(p)Object.assign(p,{cities:['กรุงเทพฯ','นนทบุรี'],categories:['คอนเสิร์ต','ฟุตบอล'],languages:['th','en'],bio:'รับงานคิวคอนเสิร์ตและฟุตบอล อัปเดตคิวทุก 30 นาที · ข้อมูลตัวอย่าง',portfolio:'งานต่อคิวและส่งต่อหน้างาน · ตัวอย่าง',experienceYears:2});}});`,
    );
    fragment = fragment.replace('render();showView(s.view);', setup + 'render();showView(s.view);');
    fragment = fragment.replaceAll('<script>', `<script nonce="${nonce}">`);
    const style = `body{margin:0;background:#f5f5f1;font-family:system-ui,sans-serif}#demo-bar{position:sticky;top:0;z-index:1000;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 20px;background:#181818;color:#fff;font-size:12px;flex-wrap:wrap}#demo-bar small{display:block;font-size:11px;color:#ddd;margin-top:3px}#demo-bar nav{display:flex;gap:7px;flex-wrap:wrap}#demo-bar button,#demo-bar a{background:#ffd43b;border:0;padding:8px 11px;border-radius:8px;color:#181818;text-decoration:none;font:inherit;cursor:pointer}#wq-design .q-preview-switch,#wq-design .q-caption{display:none}#wq-design .wq-stage{padding-top:20px}#wq-design #wq-phone{width:430px}#wq-design .q-status{display:none}#wq-design .q-nav{position:fixed;bottom:0;left:50%;transform:translateX(-50%);width:430px;max-width:100%;z-index:900}#wq-design .q-main{padding-bottom:110px}#wq-design .q-main{min-height:calc(100svh - 230px)}@media(max-width:600px){#wq-design #wq-phone{width:100%;border:0;border-radius:0;box-shadow:none}#wq-design .wq-stage{padding:0}#demo-bar{padding:9px 12px;font-size:11px}#wq-design .q-main{padding:20px 20px 30px}#wq-design .q-nav{position:fixed;width:100%}}`;
    return `<!doctype html><html lang="th"><head><link rel="stylesheet" href="/time-ui.css"><script src="/time-ui.js"></script><script src="/job-categories.js"></script><link rel="stylesheet" href="/operations-ui.css"><script src="/operations-ui.js"></script><link rel="icon" type="image/png" sizes="1920x1920" href="/winwin-app-icon.png"><link rel="apple-touch-icon" href="/winwin-app-icon.png"><link rel="manifest" href="/manifest.webmanifest"><meta name="apple-mobile-web-app-title" content="Winwin"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Winwin — แอปข้อมูลตัวอย่าง</title><style>#demo-bar select{background:#fff;color:#181818;border:0;border-radius:8px;padding:8px;max-width:190px;font:inherit}</style><link rel="stylesheet" href="/navigation.css"><script defer src="/navigation.js"></script><script src="/vendor/lucide.js"></script><script src="/quick-replies.js"></script><script src="/demo-experience.js"></script><script src="/demo-onboarding.js"></script><script nonce="${nonce}">${bridge}</script><link rel="stylesheet" href="/profile-ui.css"><script src="/profile-ui.js"></script><link rel="stylesheet" href="/print-brand.css"><script defer src="/support-entry.js"></script></head><body><div id="demo-bar"><div><strong>WINWIN · ข้อมูลตัวอย่าง</strong><small>ไม่มีการจ่ายเงิน ส่ง SMS หรือยืนยันตัวตนจริง</small></div><nav aria-label="โหมดตัวอย่าง"><button type="button" data-demo-mode="client">ลูกค้า</button><button type="button" data-demo-mode="worker">ผู้รับงาน</button><a href="/demo/merchant">ร้านค้า</a><button type="button" data-demo-mode="admin">แอดมิน</button><select data-demo-scene aria-label="ดูสถานการณ์ตัวอย่าง"><option value="home">เลือกหน้าตัวอย่าง</option><option value="home">หน้าแนะนำงาน</option><option value="worker-onboarding">ตรวจตัวตนและบัญชีผู้รับงาน</option><option value="accepted">รับงานล่วงหน้า / GPS ปิด</option><option value="traveling">กำลังเดินทาง / เลือกแชร์เอง</option><option value="waiting">ถึงหน้างาน / GPS ตัวอย่าง</option><option value="payment">ชำระเงินตัวอย่าง</option><option value="handoff">ใกล้ถึงคิว / ส่งต่อ</option><option value="complete">งานสำเร็จ / รีวิว</option><option value="booking-history">ประวัติงาน</option><option value="chat">แชต</option><option value="profile">โปรไฟล์ผู้รับงาน</option><option value="contacts">ติดตาม / คนโปรด</option><option value="proposals">ข้อเสนอรับงาน</option></select><a href="/">ระบบสมาชิก</a><a href="/demo/market">หน้าระบบงานใหม่</a></nav></div>${fragment}<style>${style}html,body{max-width:100%;overflow-x:hidden}#wq-design [hidden]{display:none!important}#wq-design #wq-phone{width:430px;min-width:0;max-width:100%}@media(max-width:600px){#wq-design #wq-phone{width:100%;border-radius:0;border:0}#wq-design .wq-stage{padding:0}}</style><link rel="stylesheet" href="/demo-experience.css"><link rel="stylesheet" href="/demo-onboarding.css"></body></html>`;
  }
}
