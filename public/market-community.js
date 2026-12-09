(() => {
  const words = {
    availability: ['ผู้รับงานเปิดรับ', 'Partner availability', '接单者接单'],
    myAvailability: ['ประกาศของฉัน', 'My availability', '我的接单公告'],
    publish: ['เปิดรับงานล่วงหน้า', 'Post availability', '提前开放接单'],
    people: ['คนที่ใช่', 'Find people', '寻找伙伴'],
    all: ['ทั้งหมด', 'All', '全部'],
    follow: ['ติดตาม', 'Follow', '关注'],
    unfollow: ['เลิกติดตาม', 'Unfollow', '取消关注'],
    favorite: ['เพิ่มคนโปรด', 'Add favorite', '收藏用户'],
    unfavorite: ['นำออกจากคนโปรด', 'Remove favorite', '取消收藏'],
    following: ['กำลังติดตาม', 'Following', '已关注'],
    favorites: ['คนโปรด', 'Favorites', '收藏'],
    profile: ['โปรไฟล์', 'Profile', '个人资料'],
    followers: ['ผู้ติดตาม', 'Followers', '粉丝'],
    reviews: ['รีวิวจากงานสำเร็จ', 'Completed-job reviews', '已完成工作评价'],
    review: ['เขียนรีวิว', 'Write a review', '撰写评价'],
    reviewHelp: [
      'รีวิวได้ครั้งเดียวต่องาน เฉพาะคู่สัญญาที่จบงานแล้ว',
      'One review per participant per completed booking.',
      '每位预约参与者可在工作完成后评价一次。',
    ],
    stars: ['คะแนน 1–5 ดาว', 'Rating: 1–5 stars', '评分：1–5 星'],
    body: ['รายละเอียด', 'Details', '详情'],
    title: ['ชื่องาน', 'Title', '工作名称'],
    venue: ['สถานที่ / จุดนัดพบ', 'Venue / meeting point', '地点 / 集合点'],
    city: ['พื้นที่', 'Area', '地区'],
    starts: ['เริ่มงาน', 'Starts', '开始'],
    ends: ['สิ้นสุด', 'Ends', '结束'],
    amount: ['ราคาทั้งช่วงเวลา (บาท)', 'Total for this time slot (THB)', '此时段总价（泰铢）'],
    category: ['ประเภทงาน', 'Category', '分类'],
    concert: ['คอนเสิร์ต', 'Concert', '演唱会'],
    football: ['ฟุตบอล', 'Football', '足球'],
    limited: ['สินค้าลิมิเต็ด', 'Limited editions', '限量商品'],
    restaurant: ['ร้านอาหาร / จองโต๊ะ', 'Restaurant / table', '餐厅 / 订位'],
    other: ['อื่น ๆ', 'Other', '其他'],
    save: ['บันทึก', 'Save', '保存'],
    edit: ['แก้ไขประกาศ', 'Edit availability', '编辑公告'],
    close: ['ปิดรับช่วงนี้', 'Close this slot', '关闭此时段'],
    empty: ['ยังไม่มีรายการ', 'No records yet.', '暂无记录。'],
    request: ['ส่งคำขอถึงคนนี้', 'Request this partner', '向此接单者发送需求'],
    requestHelp: [
      'เป็นคำขอส่วนตัว ผู้รับงานต้องส่งข้อเสนอ และคุณตรวจราคาก่อนยืนยัน ยังไม่เรียกเก็บเงิน',
      'A private request. The partner must quote and you review the price before confirming. No payment is collected.',
      '私人需求：接单者须报价，您确认价格后再预约。目前不收款。',
    ],
    allowed: [
      'ตรวจแล้วว่าสถานที่อนุญาตให้ต่อคิวแทนและส่งต่อได้',
      'I checked that the venue allows queue partners and handovers.',
      '我已确认场地允许代排与交接。',
    ],
    setup: [
      'ต้องผ่านเงื่อนไขผู้รับงานก่อนเผยแพร่ประกาศ',
      'Complete partner verification before publishing.',
      '发布前须完成接单者验证。',
    ],
    available: ['เปิดรับ', 'Open', '开放接单'],
    closed: ['ปิดรับ', 'Closed', '已关闭'],
    unavailable: ['ช่วงนี้มีการจองแล้ว', 'This slot has a booking.', '此时段已有预约。'],
    verified: ['ผ่านเงื่อนไขรับงาน', 'Eligible to accept work', '符合接单条件'],
    pending: ['ยังไม่เปิดรับงานจริง', 'Not eligible for live work yet', '暂不符合实际接单条件'],
    rehire: ['โพสต์งานถึงคนนี้ / จ้างซ้ำ', 'Post to this person / rehire', '向此人发需求 / 再次雇用'],
    report: ['รายงานรีวิว', 'Report review', '举报评价'],
    reason: [
      'เหตุผล (อย่างน้อย 10 ตัวอักษร)',
      'Reason (at least 10 characters)',
      '原因（至少 10 个字符）',
    ],
    earnings: ['รายรับรายสัปดาห์', 'Weekly earnings', '每周收入'],
    projection: [
      'ยอดประมาณการจากข้อตกลง ยังไม่ใช่เงินสะสมพร้อมถอน',
      'Agreement projections, not a withdrawable balance.',
      '约定金额预测，并非可提现余额。',
    ],
    payable: ['ยอดพร้อมโอนจริง', 'Actual amount payable', '实际可付款金额'],
    notEnabled: ['ยังไม่เปิดระบบจ่ายเงินจริง', 'Real payouts are not enabled.', '尚未启用实际付款。'],
    weekly: [
      'ตัดอาทิตย์ 23:59 น. วางแผนจ่ายพุธถัดไป (เวลาไทย) งานต้องจบและผ่าน 48 ชั่วโมงก่อนตัดยอด',
      'Sunday 23:59 cutoff; planned payout Wednesday (Bangkok time), after 48-hour review.',
      '曼谷时间周日 23:59 截止，48 小时审核后计划周三付款。',
    ],
    gross: ['ค่าจ้างตามข้อตกลง', 'Agreed job amount', '约定报酬'],
    fee: ['ค่าบริการที่หัก', 'Platform deduction', '平台扣费'],
    net: ['คงเหลือก่อนพิจารณาภาษีหัก ณ ที่จ่าย', 'Amount before withholding review', '预扣税审核前金额'],
    planned: ['วันจ่ายเบื้องต้น', 'Proposed payout date', '预计付款日期'],
    hold: ['รอตรวจ / ยังไม่เข้ารอบ', 'Under review / not scheduled', '待审核 / 尚未排期'],
    print: ['พิมพ์ / บันทึก PDF', 'Print / save PDF', '打印 / 保存 PDF'],
    last500: [
      'แสดงล่าสุดไม่เกิน 500 งาน รวมงานยกเลิกเพื่อการตรวจสอบ',
      'Latest 500 jobs at most, including cancellations for reference.',
      '最多显示最近 500 项工作，含已取消记录以便核对。',
    ],
    support: ['เรื่องที่แจ้ง / ข้อพิพาท', 'Support / disputes', '客服 / 争议'],
    subject: ['หัวข้อ', 'Subject', '主题'],
    send: ['ส่งเรื่อง', 'Submit', '提交'],
    publicNote: ['ผลดำเนินการจากเจ้าหน้าที่', 'Staff response', '工作人员处理结果'],
    open: ['รอรับเรื่อง', 'Open', '待处理'],
    in_progress: ['กำลังดำเนินการ', 'In progress', '处理中'],
    resolved: ['แก้ไขแล้ว', 'Resolved', '已解决'],
    accepted: ['ตอบรับแล้ว', 'Accepted', '已接单'],
    waiting: ['กำลังต่อคิว', 'Queuing', '排队中'],
    near: ['ใกล้ถึงคิว', 'Nearly ready', '即将轮到'],
    handoff: ['ส่งต่อแล้ว', 'Handed over', '已交接'],
    completed: ['เสร็จแล้ว', 'Completed', '已完成'],
    cancelled: ['ยกเลิก', 'Cancelled', '已取消'],
    disputed: ['พักตรวจข้อพิพาท', 'Disputed / on hold', '争议审核中'],
    search: ['ค้นหางานหรือพื้นที่', 'Search title or area', '搜索工作或地区'],
    beforeFee: [
      'ราคานี้ยังไม่หักค่าบริการแพลตฟอร์ม',
      'Price before the platform deduction',
      '扣除平台费用前的价格',
    ],
    noGuarantee: [
      'วันจ่ายเป็นแผนเบื้องต้น ต้องรับเงินและผ่านการตรวจภาษี/บัญชีก่อน วันหยุดเลื่อนตามผู้ให้บริการ',
      'Dates are provisional, subject to collected funds, tax/bank checks and provider holidays.',
      '日期为暂定，须已收款、通过税务与银行审核，并按服务商节假日调整。',
    ],
  };
  Object.assign(words, {
    pendingTotal: ['รอจบงาน (ประมาณการ)', 'Unfinished jobs (projected)', '未完成工作（预计）'],
    completedTotal: [
      'งานจบแล้ว (ประมาณการก่อนภาษี)',
      'Completed jobs (projected, before tax)',
      '已完成工作（税前预计）',
    ],
    disputedTotal: ['พักตรวจข้อพิพาท (ประมาณการ)', 'Disputed jobs (projected)', '争议工作（预计）'],
  });
  const errors = {
    COMMUNITY_INVALID: [
      'ตรวจข้อมูลให้ครบและถูกต้อง',
      'Check all required details.',
      '请检查所有必填资料。',
    ],
    REVIEW_COMPLETED_ONLY: [
      'รีวิวได้เมื่องานจบแล้วเท่านั้น',
      'Reviews require a completed booking.',
      '工作完成后才可评价。',
    ],
    REVIEW_EXISTS: ['คุณรีวิวงานนี้แล้ว', 'You already reviewed this job.', '您已评价此工作。'],
  };
  let view = '',
    data = {},
    selected = '',
    filter = '',
    query = '';
  let lang = 'th';
  const t = (k) => (words[k] || [k, k, k])[{ th: 0, en: 1, zh: 2 }[lang] ?? 0],
    esc = (v) =>
      String(v ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
      );
  const day = (v) =>
    new Date(v).toLocaleDateString({ th: 'th-TH', en: 'en-GB', zh: 'zh-CN' }[lang], {
      timeZone: 'Asia/Bangkok',
      dateStyle: 'medium',
    });
  const money = (v) =>
      new Intl.NumberFormat({ th: 'th-TH', en: 'en-GB', zh: 'zh-CN' }[lang], {
        style: 'currency',
        currency: 'THB',
      }).format(v / 100),
    date = (v) =>
      v
        ? new Date(v).toLocaleString({ th: 'th-TH', en: 'en-GB', zh: 'zh-CN' }[lang], {
            timeZone: 'Asia/Bangkok',
            dateStyle: 'medium',
            timeStyle: 'short',
          })
        : '—';
  const button = (key, action, primary = false) =>
      `<button type="button" class="${primary ? 'primary' : 'secondary'}" data-action="market:${esc(action)}">${t(key)}</button>`,
    card = (s) => `<article class="market-card">${s}</article>`,
    form = (kind, s) =>
      `<form data-form="market:community-${kind}">${s}<button class="primary">${t(kind === 'user-block' ? 'unblock' : kind === 'search' ? 'search' : kind === 'request' || kind === 'support' ? 'send' : kind === 'report' ? 'report' : 'save')}</button></form>`;
  const field = (name, key, type = 'text', value = '', extra = '') =>
      `<label class="field"><span>${t(key)}</span><input name="${name}" type="${type}" value="${esc(value)}" required ${extra}></label>`,
    area = (name, key, value = '', min = 15) =>
      `<label class="field"><span>${t(key)}</span><textarea name="${name}" minlength="${min}" maxlength="1000" required>${esc(value)}</textarea></label>`;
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
    words.starts = window.WinwinTimeUI.words.starts;
    words.ends = window.WinwinTimeUI.words.ends;
  }
  const supports = (v) =>
    [
      'blocked',
      'availability',
      'availability-mine',
      'availability-new',
      'availability-detail',
      'availability-edit',
      'people',
      'people-follow',
      'people-favorite',
      'profile',
      'earnings',
      'write-review',
      'support-case',
    ].includes(v);
  async function load(api, v, id) {
    view = v;
    selected = id || '';
    data = {};
    filter = '';
    if (v === 'availability' || v === 'availability-mine')
      data = await api(
        'market/availability?' +
          new URLSearchParams({ mine: v === 'availability-mine' ? '1' : '0', q: query }),
      );
    if (['availability-detail', 'availability-edit'].includes(v))
      data = await api('market/availability/' + id);
    if (v.startsWith('people'))
      data = await api('market/people' + (v === 'people' ? '' : '?kind=' + v.slice(7)));
    if (v === 'blocked') data = await api('market/blocked');
    if (v === 'profile') data = await api('market/profiles/' + id);
    if (v === 'earnings') data = await api('market/earnings');
    if (v === 'write-review') data = await api('market/bookings/' + id);
    if (v === 'support-case') data = await api('support');
  }
  function render(account) {
    lang = account.lang;
    let h = '';
    if (view.startsWith('availability')) {
      h += `<h2>${t('availability')}</h2><div class="market-grid">${button('publish', 'availability-new', true)}${button('myAvailability', 'availability-mine')}</div>`;
      if (view === 'availability' || view === 'availability-mine') {
        h += form('search', field('q', 'search', 'search', query).replace(' required', ''));
        h +=
          (data.availability || [])
            .map((p) =>
              card(
                `<span class="badge">${t(p.status === 'open' ? 'available' : 'closed')}</span><h3>${esc(p.title)}</h3><p>${esc(p.venue)} · ${esc(p.city)}</p><p>${date(p.starts_at)} → ${date(p.ends_at)}</p><strong>${money(p.amount)}</strong><p>${t('beforeFee')}</p>${button('profile', 'profile:' + p.worker_id)}${button('body', 'availability-detail:' + p.id)}`,
              ),
            )
            .join('') || card(t('empty'));
      }
      if (view === 'availability-new' || view === 'availability-edit') {
        const p = data.availability || {},
          local = (v) => (v ? new Date(v + 7 * 3600000).toISOString().slice(0, 16) : '');
        if (!account.worker?.workEligible) h += card(t('setup'));
        else
          h += form(
            'availability',
            field('title', 'title', 'text', p.title || '', 'minlength="5" maxlength="120"') +
              `<label class="field"><span>${t('category')}</span><select name="category">${(window.WinwinJobCategories?.map((c) => c.id) || ['concert', 'football', 'limited', 'restaurant', 'other']).map((c) => `<option value="${c}" ${c === p.category ? 'selected' : ''}>${t(c)}</option>`).join('')}</select></label>` +
              field('venue', 'venue', 'text', p.venue || '', 'minlength="3" maxlength="200"') +
              field('city', 'city', 'text', p.city || '', 'minlength="2" maxlength="80"') +
              area('details', 'body', p.details || '') +
              field('startsAt', 'starts', 'datetime-local', local(p.starts_at)) +
              field('endsAt', 'ends', 'datetime-local', local(p.ends_at)) +
              field(
                'amount',
                'amount',
                'number',
                p.amount ? p.amount / 100 : '',
                'min="1" max="100000" step="0.01"',
              ),
          );
      }
      if (view === 'availability-detail' && data.availability) {
        const p = data.availability;
        h += card(
          `<h3>${esc(p.title)}</h3><p>${esc(p.venue)} · ${esc(p.city)}</p><p>${date(p.starts_at)} → ${date(p.ends_at)}</p><p class="market-pre">${esc(p.details)}</p><strong>${money(p.amount)}</strong><p>${t('beforeFee')}</p>${button('profile', 'profile:' + p.worker_id)}${p.mine ? button('edit', 'availability-edit:' + p.id) + button('close', 'community-close:' + p.id) : p.available ? `<h3>${t('request')}</h3><p>${t('requestHelp')}</p>` + form('request', area('details', 'body') + `<label class="check"><input name="queueAllowed" type="checkbox" required><span>${t('allowed')}</span></label>`) : t('unavailable')}`,
        );
      }
    }
    if (view.startsWith('people'))
      h +=
        `<h2>${t('people')}</h2><nav class="market-tabs">${button('all', 'people')}${button('following', 'people-follow')}${button('favorites', 'people-favorite')}</nav>` +
        ((data.people || [])
          .map((u) =>
            card(
              `${window.WinwinProfileUI?.photo(u.id, u.photoUrl, false, lang) || ''}<h3>${esc(u.name)}</h3><span>${t(u.workEligible ? 'verified' : 'pending')}</span>${button('profile', 'profile:' + u.id)}`,
            ),
          )
          .join('') || card(t('empty')));
    if (view === 'blocked')
      h +=
        '<h2>' +
        t('blocked') +
        '</h2>' +
        ((data.blocked || [])
          .map((u) =>
            card(
              '<h3>' +
                esc(u.name) +
                '</h3>' +
                form(
                  'user-block',
                  '<input name="targetId" type="hidden" value="' +
                    esc(u.id) +
                    '"><input name="enabled" type="hidden" value="false">',
                ),
            ),
          )
          .join('') || card(t('empty')));
    if (view === 'profile' && data.user) {
      const u = data.user,
        p = data.profile;
      h += card(
        `${window.WinwinProfileUI?.photo(u.id, u.photoUrl, u.id === account.user.id, lang) || ''}<h2>${esc(u.name)}</h2><span class="badge">${t(data.workEligible ? 'verified' : 'pending')}</span><p>${Number(data.followers)} ${t('followers')} · ${data.stats.rating ? Number(data.stats.rating).toFixed(1) : '—'} ★ (${Number(data.stats.count)})</p>${p ? `<p class="market-pre">${esc(p.bio)}</p><p>${esc(p.areas.join(' · '))}</p><p>${esc(p.languages.join(' / '))}</p>` : ''}${u.id !== account.user.id && !data.pairBlocked ? button(data.following ? 'unfollow' : 'follow', 'community-follow:' + u.id) + button(data.favorite ? 'unfavorite' : 'favorite', 'community-favorite:' + u.id) + (data.workEligible ? button('rehire', 'community-rehire:' + u.id, true) : '') : ''}`,
      );
      if (u.id !== account.user.id)
        h +=
          window.WinwinOperationsUI?.safetyMarkup(
            { id: u.id, blocked: data.blocked, pairBlocked: data.pairBlocked },
            lang,
          ) || '';
      h += button('blocked', 'blocked');
      h +=
        `<h3>${t('reviews')}</h3>` +
        ((data.reviews || [])
          .map((r) =>
            card(
              `<strong>${'★'.repeat(r.stars)}</strong><p class="market-pre">${esc(r.body)}</p><small>${esc(r.author_name)} · ${date(r.created_at)}</small><details><summary>${t('report')}</summary>${form('report', `<input name="reviewId" type="hidden" value="${esc(r.id)}">` + area('reason', 'reason', '', 10))}</details>`,
            ),
          )
          .join('') || card(t('empty')));
    }
    if (view === 'write-review')
      h +=
        `<h2>${t('review')}</h2><p>${t('reviewHelp')}</p>` +
        (data.booking?.status === 'completed'
          ? form('review', `${window.WinwinProfileUI.stars(lang)}` + area('body', 'body', '', 5))
          : card(t('reviewHelp')));
    if (view === 'earnings') {
      h +=
        '<a class="primary" href="' +
        (account.preview ? '/demo/reports' : '/reports') +
        '">📄 ' +
        {
          th: 'รายได้รวม · สัปดาห์ / เดือน / ปี · ดาวน์โหลด',
          en: 'Monthly / annual reports · Download',
          zh: '月度 / 年度报告 · 下载',
        }[lang] +
        '</a>';
      h +=
        `<section class="earnings-statement"><h2>${t('earnings')}</h2><p class="notice">${t('projection')}</p><p>${t('weekly')}</p><p>${t('noGuarantee')}</p><h3>${t('payable')}: ${t('notEnabled')}</h3><small>${t('last500')}</small>${!filter && data.projected ? ['pending', 'completed', 'disputed'].map((k) => '<div class="row"><span>' + t(k + 'Total') + '</span><strong>' + money(data.projected[k]) + '</strong></div>').join('') : ''}<nav class="market-tabs">${button('all', 'community-round:all')}${(data.rounds || []).map((r) => '<button class="secondary" type="button" data-action="market:community-round:' + r.plannedPayoutAt + '">' + day(r.plannedPayoutAt) + '</button>').join('')}</nav>${filter ? '<h3>' + t('planned') + ': ' + day(Number(filter)) + '</h3><p>' + t('completedTotal') + ': ' + money(data.rounds.find((r) => r.plannedPayoutAt === Number(filter))?.projectedBeforeWithholding || 0) + '</p>' : ''}` +
        (data.rows || [])
          .filter((r) => !filter || r.plannedPayoutAt === Number(filter))
          .map((r) =>
            card(
              `<h3>${esc(r.title)}</h3><p>${t(r.status)}</p>${r.extensionAmount ? '<p>' + window.WinwinTimeUI.t('basePrice', lang) + ': ' + money(r.baseAmount) + ' + ' + window.WinwinTimeUI.t('extraPrice', lang) + ': ' + money(r.extensionAmount) + '</p>' : ''}${r.fees ? `<div class="row"><span>${t('gross')}</span><strong>${money(r.fees.gross)}</strong></div><div class="row"><span>${t('fee')} (${r.fees.mixedPolicy ? window.WinwinTimeUI.t('mixedRates', lang) : r.fees.feeBps / 100 + '%'})</span><strong>${money(r.fees.feeGross)}</strong></div><div class="row"><span>${t('net')}</span><strong>${money(r.fees.workerBeforeWithholding)}</strong></div>` : ''}<p>${t('planned')}: ${r.plannedPayoutAt ? day(r.plannedPayoutAt) : t('hold')}</p>`,
            ),
          )
          .join('') +
        `</section>${button('print', 'community-print')}`;
    }
    if (view === 'support-case') {
      h +=
        '<a class="primary" href="' +
        (account.preview ? '/demo/support' : '/support') +
        '">🎧 ' +
        {
          th: 'ติดต่อผู้ดูแล / ดูบทสนทนา',
          en: 'Contact support / conversations',
          zh: '联系客服 / 查看对话',
        }[lang] +
        '</a>';
      h +=
        `<h2>${t('support')}</h2>` +
        form(
          'support',
          field('subject', 'subject', 'text', '', 'minlength="5" maxlength="120"') +
            area('details', 'body') +
            (selected ? `<input name="bookingId" type="hidden" value="${esc(selected)}">` : ''),
        ) +
        (data.tickets || [])
          .map((x) =>
            card(
              `<h3>${esc(x.subject)}</h3><a class="secondary" href="${account.preview ? '/demo/support' : '/support?ticket=' + encodeURIComponent(x.id)}">💬 ${t('support')}</a><p>${t(x.status)}</p>${x.public_note ? `<strong>${t('publicNote')}</strong><p class="market-pre">${esc(x.public_note)}</p>` : ''}`,
            ),
          )
          .join('');
    }
    return `<div class="community">${h}</div>`;
  }
  async function click(action, api) {
    const [k, id] = action.split(':');
    if (supports(k)) {
      await load(api, k, id);
      return { view: k };
    }
    if (k === 'community-follow' || k === 'community-favorite') {
      const kind = k === 'community-follow' ? 'follow' : 'favorite';
      data = await api('market/profiles/' + id + '/relationship', {
        kind,
        enabled: !data[kind === 'follow' ? 'following' : 'favorite'],
      });
      return { view };
    }
    if (k === 'community-close') {
      await api('market/availability/' + id + '/close', { version: data.availability.version });
      await load(api, 'availability-mine');
      return { view };
    }
    if (k === 'community-rehire') return { targetWorkerId: id };
    if (k === 'community-round') {
      filter = id === 'all' ? '' : id;
      return { view };
    }
    if (k === 'community-print') {
      window.print();
      return { view };
    }
  }
  const amount = (v) => {
    if (!/^\d+(?:\.\d{1,2})?$/.test(v)) throw { code: 'COMMUNITY_INVALID' };
    return Math.round(Number(v) * 100);
  };
  async function submit(kind, d, api) {
    kind = kind.replace('community-', '');
    if (kind === 'user-block') {
      await api('market/profiles/' + d.targetId + '/block', { enabled: d.enabled === 'true' });
      if (view === 'profile') await load(api, 'profile', d.targetId);
      else if (view === 'blocked') await load(api, 'blocked');
      return { view };
    }
    if (kind === 'user-report') {
      await api('market/profiles/' + d.targetId + '/report', {
        category: d.category,
        details: d.details,
        bookingId: d.bookingId || undefined,
      });
      await load(api, 'support-case');
      return { view };
    }
    if (kind === 'search') {
      query = d.q || '';
      await load(api, view);
      return { view };
    }
    if (kind === 'availability') {
      const edit = view === 'availability-edit';
      data = await api('market/availability' + (edit ? '/' + selected + '/edit' : ''), {
        ...d,
        amount: amount(d.amount),
        startsAt: Date.parse(d.startsAt + ':00+07:00'),
        endsAt: Date.parse(d.endsAt + ':00+07:00'),
        ...(edit ? { version: data.availability.version } : {}),
      });
      view = 'availability-detail';
      selected = data.availability.id;
      return { view };
    }
    if (kind === 'request')
      return {
        postData: await api('market/availability/' + selected + '/request', {
          details: d.details,
          queueAllowed: d.queueAllowed === 'on',
        }),
      };
    if (kind === 'review') {
      await api('market/bookings/' + selected + '/review', {
        stars: Number(d.stars),
        body: d.body,
      });
      await load(
        api,
        'profile',
        data.booking.role === 'worker' ? data.booking.customer_id : data.booking.worker_id,
      );
      return { view };
    }
    if (kind === 'report') {
      await api('market/reviews/' + d.reviewId + '/report', { reason: d.reason });
      await load(api, 'support-case');
      return { view };
    }
    if (kind === 'support') {
      await api('support', { ...d });
      await load(api, 'support-case', selected);
      return { view };
    }
  }
  window.WinwinCommunity = {
    supports,
    load,
    render,
    click,
    submit,
    errors,
    clear() {
      view = '';
      data = {};
      selected = '';
      query = '';
      filter = '';
    },
  };
})();
