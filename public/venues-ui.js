(() => {
  const demo = location.pathname.startsWith('/demo'),
    q = new URLSearchParams(location.search),
    staff = q.get('staff') === '1',
    role = q.get('role') || 'customer',
    base =
      (demo ? '/api/demo/venues' : '/api/venues') +
      '?' +
      new URLSearchParams({ role, staff: staff ? '1' : '0' }),
    root = document.querySelector('#venues');
  let lang = 'th',
    view = ['owner', 'mine'].includes(q.get('mode')) ? q.get('mode') : 'discover',
    data = null,
    search = '',
    category = '';
  const w = {
    choose: ['เลือกผลดำเนินการ', 'Choose an action', '请选择操作'],
    updateReservation: [
      'ยืนยันผลการจองที่เลือก',
      'Confirm selected reservation action',
      '确认所选预约操作',
    ],
    holdUntil: ['รอร้านตอบภายใน', 'Venue response deadline', '商家确认截止时间'],
    searchLabel: ['ชื่อร้านหรือพื้นที่', 'Venue name or area', '商家名称或地区'],
    search: ['ค้นหา', 'Search', '搜索'],
    all: ['ทุกประเภท', 'All types', '全部类型'],
    title: ['จองร้านโดยตรง', 'Book directly with venues', '直接预约商家'],
    sub: [
      'ร้านอาหาร · บาร์ · ผับ — ส่งคำขอให้ร้านยืนยัน ไม่ต้องจ้างคนต่อคิว',
      'Restaurants · bars · pubs — request confirmation directly, without a queue partner',
      '餐厅 · 酒吧 · 音乐酒馆 — 直接向商家申请预约，无需代排',
    ],
    discover: ['ค้นหาร้าน', 'Find venues', '查找商家'],
    mine: ['การจองของฉัน', 'My reservations', '我的预约'],
    owner: ['ร้านค้าของฉัน', 'My business', '我的商家'],
    refresh: ['อัปเดตล่าสุด', 'Refresh', '刷新'],
    back: ['กลับหน้าบริการต่อคิว', 'Queue services', '代排服务'],
    pilot: [
      'ยังไม่เรียกเก็บเงินหรือมัดจำ · คำขอรอยืนยันหมดอายุใน 15 นาที · การจองไม่รับประกันการเข้าใช้บริการหากไม่ตรงเงื่อนไขร้าน ไม่รองรับการซื้อเครื่องดื่มผ่านหน้านี้',
      'No payment or deposit collected. Requests expire after 15 minutes. Venue entry rules still apply. This flow does not sell beverages.',
      '不收款或订金。申请 15 分钟后过期，仍须遵守商家入场规定。本流程不销售饮品。',
    ],
    sample: [
      'โหมดตัวอย่าง · ไม่ใช่การจองร้านจริง',
      'Demo · not a real venue reservation',
      '演示 · 非真实商家预约',
    ],
    customer: ['ลูกค้า', 'Customer', '顾客'],
    merchant: ['ร้านค้า', 'Merchant', '商家'],
    super: ['ผู้ดูแลร้าน / ซุปเปอร์แอดมิน', 'Venue administrator', '商家管理员'],
    restaurant: ['ร้านอาหาร', 'Restaurant', '餐厅'],
    bar: ['บาร์', 'Bar', '酒吧'],
    pub: ['ผับ / ดนตรีสด', 'Pub / live music', '音乐酒馆'],
    empty: ['ยังไม่มีรายการ', 'No records', '暂无记录'],
    requested: ['รอร้านยืนยัน', 'Awaiting venue confirmation', '等待商家确认'],
    confirmed: ['ร้านยืนยันแล้ว', 'Confirmed by venue', '商家已确认'],
    declined: ['ร้านไม่รับคำขอ', 'Declined', '已拒绝'],
    cancelled: ['ยกเลิกแล้ว', 'Cancelled', '已取消'],
    expired: ['คำขอหมดอายุ', 'Request expired', '申请已过期'],
    completed: ['ใช้บริการแล้ว', 'Visit completed', '已到店完成'],
    no_show: ['ไม่มาตามเวลาที่จอง', 'No-show recorded', '已记录未到店'],
    pending: ['รอตรวจสิทธิ์จัดการร้าน', 'Business review pending', '等待商家审核'],
    approved: ['ร้านเผยแพร่แล้ว', 'Venue published', '商家已发布'],
    suspended: ['ระงับการจองใหม่', 'New reservations suspended', '暂停新预约'],
    party: ['จำนวนคน (1–20)', 'Party size (1–20)', '人数（1–20）'],
    note: [
      'รายละเอียด เช่น โซนที่นั่ง / เวลาถึงโดยประมาณ (อย่างน้อย 5 ตัวอักษร)',
      'Notes: seating / ETA (5+ characters)',
      '备注：座位 / 到达时间（至少 5 字）',
    ],
    reserve: ['ส่งคำขอจองร้าน', 'Request reservation', '申请预约'],
    reason: [
      'เหตุผล / ข้อความถึงคู่สนทนา (อย่างน้อย 10 ตัวอักษร)',
      'Reason / message (10+ characters)',
      '原因 / 回复（至少 10 字）',
    ],
    save: ['บันทึก', 'Save', '保存'],
    remaining: ['ที่นั่งว่าง', 'Seats available', '剩余座位'],
    starts: ['เริ่ม', 'Starts', '开始'],
    ends: ['สิ้นสุด', 'Ends', '结束'],
    capacity: ['จำนวนที่นั่งในช่วงนี้', 'Seat capacity for this slot', '此时段座位数'],
    slot: [
      'เปิดช่วงเวลารับจอง (อย่างน้อย 30 นาที สูงสุด 4 ชั่วโมง)',
      'Publish a slot (30 minutes to 4 hours)',
      '发布时段（30 分钟至 4 小时）',
    ],
    apply: ['สมัครเปิดหน้าร้าน', 'Apply as a business', '申请商家页面'],
    name: ['ชื่อร้าน', 'Venue name', '商家名称'],
    city: ['พื้นที่ / จังหวัด', 'Area / city', '地区 / 城市'],
    address: ['ที่อยู่และจุดพบ', 'Address / meeting point', '地址 / 集合点'],
    details: [
      'รายละเอียดร้าน กติกาเข้าใช้บริการ และเงื่อนไขยกเลิก',
      'Venue description, entry and cancellation rules',
      '商家介绍、入场与取消规则',
    ],
    authorized: [
      'ฉันมีสิทธิ์จัดการร้านนี้ และยอมรับให้ตรวจสอบก่อนเผยแพร่',
      'I am authorized to manage this venue and accept review before publication',
      '我有权管理该商家并同意发布前审核',
    ],
    chat: ['ข้อความกับร้าน / ลูกค้า', 'Reservation conversation', '预约会话'],
    send: ['ส่งข้อความ', 'Send', '发送'],
    review: ['รีวิวหลังใช้บริการ (1–5 ดาว)', 'Review after visit (1–5 stars)', '到店后评价（1–5 星）'],
    error: [
      'ทำรายการไม่ได้ ตรวจสิทธิ์ เวลาที่จอง จำนวนที่นั่ง หรือโหลดข้อมูลล่าสุดอีกครั้ง',
      'Unable to proceed. Check access, time, seats or refresh.',
      '操作失败，请检查权限、时间、座位或刷新。',
    ],
    login: [
      'กรุณาเข้าสู่ระบบและยืนยันมือถือกับอีเมลก่อนใช้ระบบจองจริง',
      'Sign in and verify phone and email for live reservations',
      '请登录并验证手机与邮箱以使用真实预约',
    ],
    status: ['สถานะ', 'Status', '状态'],
    messages: ['ประวัติ / ข้อความ', 'History / messages', '历史 / 消息'],
    waiting: [
      'ร้านที่ยังรอตรวจจะไม่แสดงให้ลูกค้า และยังเปิดรับจองไม่ได้ การเผยแพร่ไม่ใช่ผล KYC จากผู้ให้บริการ',
      'Pending venues stay private and cannot accept bookings. Publication is not a provider KYC result.',
      '待审核商家不对顾客显示且不能接单，发布状态并非服务商 KYC 结果。',
    ],
  };
  const t = (k) => w[k]?.[['th', 'en', 'zh'].indexOf(lang)] || k,
    esc = (v) =>
      String(v ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
      ),
    date = (n) =>
      new Date(n).toLocaleString({ th: 'th-TH', en: 'en-GB', zh: 'zh-CN' }[lang], {
        timeZone: 'Asia/Bangkok',
      }),
    field = (name, key, extra = '') =>
      '<label>' + t(key) + '<input name="' + name + '" ' + extra + ' required></label>',
    area = (name, key, min = 10) =>
      '<label>' +
      t(key) +
      '<textarea name="' +
      name +
      '" minlength="' +
      min +
      '" maxlength="1000" required></textarea></label>',
    select = (name, values) =>
      '<select name="' +
      name +
      '" required>' +
      (name === 'status' ? '<option value="" disabled selected>' + t('choose') + '</option>' : '') +
      values.map((v) => '<option value="' + v + '">' + t(v) + '</option>').join('') +
      '</select>',
    form = (action, fields, hidden = {}) =>
      '<form data-venue="' +
      action +
      '">' +
      Object.entries(hidden)
        .map(([k, v]) => '<input type="hidden" name="' + k + '" value="' + esc(v) + '">')
        .join('') +
      fields +
      '<button>' +
      t(
        action === 'reserve'
          ? 'reserve'
          : action === 'chat'
            ? 'send'
            : action === 'change'
              ? 'updateReservation'
              : 'save',
      ) +
      '</button></form>';
  async function api(body) {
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
  function render() {
    if (!data) return;
    root.innerHTML =
      '<h1>' +
      t('title') +
      '</h1><p>' +
      t('sub') +
      '</p><p class="warning">' +
      t('pilot') +
      '</p>' +
      (demo
        ? '<p class="badge">' +
          t('sample') +
          '</p><nav class="controls">' +
          ['customer', 'merchant', 'super']
            .map(
              (r) =>
                '<a href="/demo/venues?role=' +
                r +
                '&mode=' +
                (r === 'merchant' ? 'owner' : 'discover') +
                '">' +
                t(r) +
                '</a>',
            )
            .join('') +
          '</nav>'
        : '') +
      '<nav class="controls">' +
      ['discover', 'mine', 'owner']
        .map(
          (v) =>
            '<button type="button" data-view="' +
            v +
            '" aria-pressed="' +
            (view === v) +
            '">' +
            t(v) +
            '</button>',
        )
        .join('') +
      '<button data-refresh type="button">' +
      t('refresh') +
      '</button><a href="' +
      (demo ? '/demo' : '/market') +
      '">' +
      t('back') +
      '</a></nav>' +
      (view === 'owner' ? bookings() + shops() : shops() + bookings());
    document.documentElement.lang = lang;
  }
  function shops() {
    if (view === 'mine') return '';
    let out =
      view === 'discover'
        ? '<form data-venue-search><label>' +
          t('searchLabel') +
          '<input name="q" maxlength="100" value="' +
          esc(search) +
          '"></label><label>' +
          t('status') +
          '<select name="kind"><option value="">' +
          t('all') +
          '</option>' +
          ['restaurant', 'bar', 'pub']
            .map(
              (k) =>
                '<option value="' +
                k +
                '" ' +
                (k === category ? 'selected' : '') +
                '>' +
                t(k) +
                '</option>',
            )
            .join('') +
          '</select></label><button>' +
          t('search') +
          '</button></form>'
        : '';
    const shops = data.shops.filter(
      (s) =>
        (view !== 'owner' || s.mine) &&
        (view !== 'discover' ||
          ((!category || s.kind === category) &&
            (!search ||
              (s.name + ' ' + s.city + ' ' + s.address)
                .toLowerCase()
                .includes(search.toLowerCase())))),
    );
    if (view === 'owner' && !shops.length && !data.staff)
      out +=
        '<section class="round-card"><h2>' +
        t('apply') +
        '</h2>' +
        form(
          'apply',
          field('name', 'name', 'minlength="3" maxlength="100"') +
            select('kind', ['restaurant', 'bar', 'pub']) +
            field('city', 'city', 'minlength="2" maxlength="80"') +
            field('address', 'address', 'minlength="5" maxlength="250"') +
            area('details', 'details', 15) +
            '<label><input type="checkbox" name="authorized" required>' +
            t('authorized') +
            '</label>',
        ) +
        '</section>';
    for (const s of shops) {
      out +=
        '<section class="round-card"><h2>' +
        esc(s.name) +
        '</h2><p>' +
        t(s.kind) +
        ' · ' +
        esc(s.city) +
        ' · ' +
        t(s.status) +
        '</p><p>' +
        esc(s.address) +
        '</p><p>' +
        esc(s.details) +
        '</p>';
      if (s.status === 'pending') out += '<p>' + t('waiting') + '</p>';
      if (data.canModerate)
        out += form(
          'moderate',
          select('status', ['approved', 'suspended']) + area('reason', 'reason'),
          { shopId: s.id },
        );
      for (const slot of s.slots) {
        out +=
          '<section class="round-card"><h3>' +
          date(slot.startsAt) +
          ' – ' +
          date(slot.endsAt) +
          '</h3><p>' +
          t('remaining') +
          ': ' +
          slot.remaining +
          ' / ' +
          slot.capacity +
          '</p>';
        if (!s.mine && !data.staff && s.status === 'approved' && slot.remaining > 0)
          out += form(
            'reserve',
            field(
              'party',
              'party',
              'type="number" min="1" max="' + Math.min(20, slot.remaining) + '"',
            ) + area('note', 'note', 5),
            { slotId: slot.id, nonce: crypto.randomUUID() },
          );
        out += '</section>';
      }
      if (s.mine && s.status === 'approved' && view === 'owner')
        out +=
          '<details><summary>' +
          t('slot') +
          '</summary>' +
          form(
            'slot',
            field('startsAt', 'starts', 'type="datetime-local"') +
              field('endsAt', 'ends', 'type="datetime-local"') +
              field('capacity', 'capacity', 'type="number" min="1" max="200"'),
            { shopId: s.id },
          ) +
          '</details>';
      if (s.reviews.length)
        out +=
          '<h3>' +
          t('review') +
          '</h3>' +
          s.reviews.map((r) => '<p>' + '★'.repeat(r.stars) + ' · ' + esc(r.body) + '</p>').join('');
      out += '</section>';
    }
    return out || '<p>' + t('empty') + '</p>';
  }
  function bookings() {
    if (view === 'discover') return '';
    return (
      '<h2>' +
      t(view === 'owner' ? 'owner' : 'mine') +
      '</h2>' +
      data.reservations
        .filter((b) => data.staff || (view === 'owner' ? b.owner : b.mine || b.owner))
        .map((b) => {
          let h =
            '<section class="round-card" id="reservation-' +
            b.id +
            '"><h3>' +
            esc(b.shopName) +
            ' · ' +
            esc(b.id) +
            '</h3><p>' +
            date(b.startsAt) +
            ' · ' +
            t('party') +
            ': ' +
            b.party +
            '</p><p>' +
            t(b.status) +
            '</p><p>' +
            esc(b.note) +
            '</p><p>' +
            esc(b.response) +
            '</p>';
          if (b.status === 'requested')
            h += '<p>' + t('holdUntil') + ': ' + date(b.expiresAt) + '</p>';
          const actions = [];
          if (['requested', 'confirmed'].includes(b.status)) actions.push('cancelled');
          if (b.owner && b.status === 'requested') actions.unshift('confirmed', 'declined');
          if (b.owner && b.status === 'confirmed' && Date.now() >= b.startsAt)
            actions.push('completed');
          if (b.owner && b.status === 'confirmed' && Date.now() >= b.endsAt + 900000)
            actions.push('no_show');
          if (actions.length)
            h += form('change', select('status', actions) + area('reason', 'reason'), {
              bookingId: b.id,
              version: b.version,
            });
          h +=
            '<details><summary>' +
            t('messages') +
            '</summary>' +
            b.events
              .map(
                (e) =>
                  '<p>' + date(e.created_at) + ' · ' + t(e.kind) + ' · ' + esc(e.note) + '</p>',
              )
              .join('') +
            b.messages
              .map(
                (m) =>
                  '<p class="' +
                  (m.mine ? 'badge' : '') +
                  '">' +
                  date(m.at) +
                  ' · ' +
                  esc(m.text) +
                  '</p>',
              )
              .join('') +
            '</details>';
          if (['requested', 'confirmed'].includes(b.status))
            h += form('chat', area('text', 'chat', 1), {
              bookingId: b.id,
              nonce: crypto.randomUUID(),
            });
          if (b.mine && b.status === 'completed' && !b.reviewed)
            h += form(
              'review',
              '<label>' +
                t('review') +
                '<select name="stars">' +
                [5, 4, 3, 2, 1].map((v) => '<option>' + v + '</option>').join('') +
                '</select></label>' +
                area('body', 'review', 5),
              { bookingId: b.id },
            );
          h +=
            '<p><a href="' +
            (demo ? '/demo/support' : '/support') +
            '">🎧 ' +
            {
              th: 'ติดต่อผู้ดูแล (อ้างอิงรหัสการจองร้านนี้)',
              en: 'Support (include this reservation ID)',
              zh: '联系客服（请提供此预约编号）',
            }[lang] +
            '</a></p></section>';
          return h;
        })
        .join('')
    );
  }
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-view]');
    if (b) {
      view = b.dataset.view;
      render();
    }
    if (e.target.closest('[data-refresh]')) await load();
  });
  root.addEventListener('submit', async (e) => {
    if (e.target.matches('[data-venue-search]')) {
      e.preventDefault();
      const d = new FormData(e.target);
      search = String(d.get('q') || '').trim();
      category = d.get('kind') || '';
      render();
      return;
    }
    const f = e.target.closest('[data-venue]');
    if (!f) return;
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    d.action = f.dataset.venue;
    for (const k of ['party', 'capacity', 'version', 'stars']) if (k in d) d[k] = Number(d[k]);
    for (const k of ['startsAt', 'endsAt']) if (k in d) d[k] = Date.parse(d[k] + ':00+07:00');
    if (d.action === 'apply') d.authorized = d.authorized === 'on';
    document.querySelector('#venue-error').textContent = '';
    const button = f.querySelector('button');
    button.disabled = true;
    try {
      data = await api(d);
      if (d.action === 'reserve') view = 'mine';
      render();
    } catch {
      document.querySelector('#venue-error').textContent = t('error');
      button.disabled = false;
    }
  });
  document.querySelector('#venue-lang').addEventListener('change', (e) => {
    lang = e.target.value;
    render();
  });
  async function load() {
    try {
      data = await api();
      render();
    } catch {
      document.querySelector('#venue-error').textContent = t('login');
      root.innerHTML = '<a href="/">' + t('login') + '</a>';
    }
  }
  load();
})();
