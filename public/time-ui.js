(() => {
  const words = {
    mapLocation: [
      'ดูจุดที่แจ้งบน Google Maps',
      'View reported point on Google Maps',
      '在Google Maps查看报告的位置',
    ],
    reviewPending: [
      'พักตรวจสอบ ไม่ใช่ยอดพร้อมโอน',
      'Under review; not payable',
      '审核中，并非可付款余额',
    ],
    earningsTitle: [
      'รายรับตามข้อตกลง (ประมาณการ)',
      'Agreed earnings (projected)',
      '约定收入（预测）',
    ],
    partnerNet: [
      'คงเหลือก่อนภาษีและตรวจรับเงินจริง',
      'Before withholding and actual settlement checks',
      '预扣税及实际结算审核前金额',
    ],
    basePrice: ['ค่าจ้างเดิม', 'Original service amount', '原服务金额'],
    extraPrice: ['ต่อเวลาที่รับแล้ว', 'Accepted extra time', '已接受续时金额'],
    grandTotal: ['รวมตามข้อตกลง', 'Total agreed amount', '约定总额'],
    rulesToggle: ['เงื่อนไขเวลาและการมาสาย', 'Time and lateness details', '时间与迟到详情'],
    shortRule: [
      'มาสายไม่เลื่อนเวลาจบ · ต่อเวลาต้องยืนยันร่วมกัน',
      'Late arrival does not shift the end · Extra time needs mutual approval',
      '迟到不推迟结束 · 续时须双方同意',
    ],
    extraDocument: ['ดูใบแจ้งยอดเพิ่ม', 'View extra-time notice', '查看续时费用单'],
    customer_arrived: ['ผู้จ้างแจ้งว่าถึงจุดนัดพบแล้ว', 'Customer reported arrival', '客户已报告到达集合点'],
    arrivalTitle: ['การมาถึงของผู้จ้าง', 'Customer arrival', '客户到场'],
    arrivalAction: ['ฉันถึงจุดนัดพบแล้ว', 'I am at the meeting point', '我已到集合点'],
    arrivalNote: [
      'จุดสังเกต / รายละเอียด (ไม่บังคับ)',
      'Landmark / note (optional)',
      '地标 / 说明（选填）',
    ],
    arrivalProof: ['รูปหน้างาน (ไม่บังคับ)', 'On-site photo (optional)', '现场照片（选填）'],
    arrivalLocation: [
      'แนบตำแหน่งปัจจุบัน (เลือกเอง)',
      'Attach current location (optional)',
      '附上当前位置（自愿）',
    ],
    clearLocation: ['ลบตำแหน่งที่แนบ', 'Remove attached location', '移除附加位置'],
    locationReady: [
      'แนบตำแหน่งแล้ว จะส่งเมื่อกดยืนยัน',
      'Location attached; sent only on confirmation',
      '已附加位置，确认后才发送',
    ],
    arrivalConfirm: [
      'ยืนยันว่าฉันถึงจุดนัดพบ ข้อมูลและหลักฐานที่แนบจะแสดงให้คู่สัญญาและผู้ดูแลเคส',
      'I report arrival; attached information/evidence is visible to the other participant and case staff',
      '我报告已到达，附加信息和凭证将供对方及处理工单的客服查看',
    ],
    arrivalHelp: [
      'บันทึกเวลาแจ้งครั้งแรกจากระบบ ไม่ใช่การยืนยันจาก GPS และไม่ตัดสินความผิดหรือเปลี่ยนเวลาจ้างอัตโนมัติ',
      'Records the first server-reported arrival time. It is not GPS verification and does not assign fault or change booked time.',
      '记录首次服务器接收的到场报告时间，不代表GPS核验，不自动判责或变更服务时间。',
    ],
    ARRIVAL_INVALID: [
      'ตรวจรายละเอียดและตำแหน่งอีกครั้ง ตำแหน่งต้องใหม่ภายใน 2 นาที',
      'Check arrival details/location. Location must be within 2 minutes.',
      '请检查到场详情及位置，位置须为两分钟内采集。',
    ],
    CUSTOMER_REQUIRED: [
      'เฉพาะผู้จ้างของงานนี้เท่านั้น',
      'Only this booking’s customer may do this',
      '仅此订单客户可操作',
    ],
    arrivalLocationError: [
      'ใช้ตำแหน่งไม่ได้ เลือกแนบรูปหรือบันทึกโดยไม่ใช้ตำแหน่งได้',
      'Location unavailable. You can attach a photo or record without location.',
      '无法获取位置，可附照片或不附位置提交。',
    ],
    arrivalPhotoError: [
      'เลือกรูป JPG, PNG หรือ WebP ขนาดไม่เกิน 8 MB',
      'Choose JPG, PNG or WebP up to 8 MB',
      '请选择不超过8 MB的JPG、PNG或WebP图片',
    ],
    mixedRates: ['ตามอัตราที่ล็อกไว้แต่ละข้อตกลง', 'Per agreement’s locked rate', '按各约定锁定的费率'],
    starts: ['เริ่มงาน (เวลาไทย UTC+7)', 'Starts (Bangkok UTC+7)', '开始（曼谷 UTC+7）'],
    ends: ['สิ้นสุดงาน (เวลาไทย UTC+7)', 'Ends (Bangkok UTC+7)', '结束（曼谷 UTC+7）'],
    baseConsent: [
      'ตรวจเวลาเริ่ม–สิ้นสุดและเงื่อนไขมาสายแล้ว ยืนยันข้อตกลงเวลานี้',
      'I checked the start/end and late-arrival rules and confirm this time agreement',
      '已核对开始、结束及迟到规则，确认此时间约定',
    ],
    zone: [
      'เวลาทั้งหมดเป็นเวลาประเทศไทย (UTC+7)',
      'All times are Bangkok time (UTC+7)',
      '所有时间均为曼谷时间（UTC+7）',
    ],
    time_ending: [
      'ใกล้สิ้นสุดเวลาจ้าง กรุณานัดส่งต่อหรือตกลงต่อเวลา',
      'Booked time ends soon: arrange handover or agree on extra time',
      '服务即将结束，请交接或协商续时',
    ],
    time_expired: [
      'สิ้นสุดเวลาจ้างเดิมแล้ว ตรวจข้อตกลงต่อเวลาหรือผ่อนผัน',
      'The booked end has passed. Check accepted extra time or courtesy.',
      '已过约定结束时间，请确认续时或宽限安排',
    ],
    extension_proposed: [
      'มีคำขอต่อเวลาพร้อมราคา รออีกฝ่ายตอบรับ',
      'Extra-time request awaiting approval',
      '续时申请待对方确认',
    ],
    extension_accepted: ['ทั้งสองฝ่ายยืนยันต่อเวลาแล้ว', 'Extra time mutually accepted', '双方已确认续时'],
    extension_declined: [
      'อีกฝ่ายไม่ต่อเวลา เวลาจ้างเดิมไม่เปลี่ยน',
      'Extra time declined; agreed end unchanged',
      '续时被拒绝，原结束时间不变',
    ],
    extension_withdrawn: ['ถอนคำขอต่อเวลาแล้ว', 'Extra-time request withdrawn', '续时申请已撤回'],
    courtesy_granted: [
      'ผู้รับงานให้ผ่อนผันฟรี 10 นาที',
      'Partner granted 10 free minutes',
      '接单者给予免费10分钟宽限',
    ],
    title: ['เวลาจ้างและการมาสาย', 'Booked time & late arrivals', '服务时间与迟到'],
    start: ['เริ่มตามนัด', 'Scheduled start', '约定开始'],
    end: ['สิ้นสุดตามข้อตกลงปัจจุบัน', 'Current agreed end', '当前约定结束'],
    original: ['สิ้นสุดเดิม', 'Original end', '原定结束'],
    deadline: ['รอผ่อนผันได้ถึง', 'Courtesy until', '免费宽限至'],
    policy: [
      'เวลาจ้างนับตามช่วงที่ตกลง ผู้จ้างมาสายไม่หยุดนาฬิกาและไม่เลื่อนเวลาสิ้นสุด ผู้รับงานที่เริ่มช้าต้องตรวจเวลาทำงานจริง ไม่ถือว่าทำครบโดยอัตโนมัติ',
      'Booked time follows the agreed window. Customer lateness does not pause or shift the end. A late partner check-in needs actual-time review, not automatic full-service confirmation.',
      '按约定时段服务。客户迟到不会暂停计时或推迟结束。接单者迟签到须审核实际服务时间，不自动视为完成全部服务。',
    ],
    rules: [
      'ถ้าต้องรอต่อ ให้ขอต่อเวลาทีละ 15 นาที พร้อมราคา และให้อีกฝ่ายยืนยันก่อน เริ่มต่อจากเวลาสิ้นสุดเดิม ไม่ใช่เวลาที่กดยืนยัน แชตอย่างเดียวไม่เปลี่ยนข้อตกลง ไม่มีการต่อเวลาหรือเก็บเงินเพิ่มอัตโนมัติ',
      'Request extra time in 15-minute steps with a price and the other person’s approval. It extends the agreed end, not the confirmation time. Chat alone does not amend the agreement. No automatic extension or charge.',
      '续时须以15分钟为单位明确价格并由对方确认，从原结束时间延长，而非确认时刻。仅聊天不会修改约定，不自动续时或扣费。',
    ],
    courtesyHelp: [
      'ผู้รับงานเลือกให้เวลาผ่อนผันฟรีได้สูงสุด 10 นาที ครั้งเดียว ไม่บังคับให้รอ หากหมดเวลาและยังไม่ส่งต่อ ให้แจ้งแอดมินตรวจแทนการกดจบงานสำเร็จ',
      'The partner may voluntarily grant one free 10-minute courtesy period. Waiting is not compulsory. If time ends without handover, ask staff to review instead of marking successful completion.',
      '接单者可自愿给予一次免费10分钟宽限，无须强制等待。超时仍未交接应提交客服审核，不可标为成功完成。',
    ],
    queueRisk: [
      'ถ้าคิวเรียกก่อนผู้จ้างถึง ต้องตรวจตามกติกาสถานที่ ไม่รับประกันเก็บคิวไว้ได้ถึงเวลาสิ้นสุดจ้าง',
      'If the venue calls before the customer arrives, venue rules apply; keeping the queue until the booking end is not guaranteed.',
      '若客户到达前已叫号，须遵守现场规则，无法保证保留至服务结束。',
    ],
    duration: ['ระยะเวลาที่ตกลง', 'Agreed duration', '约定时长'],
    hour: ['ชั่วโมง', 'hours', '小时'],
    minuteUnit: ['นาที', 'minutes', '分钟'],
    checkin: ['เวลาบันทึกเริ่มงาน', 'Recorded check-in', '签到记录时间'],
    late: [
      'บันทึกเริ่มช้ากว่าเวลานัด ต้องตรวจหลักฐานและเวลาทำงานจริง ไม่เลื่อนเวลาหรือคิดเงินเต็มเอง',
      'Check-in was recorded late. Review evidence and actual service time; do not shift time or assume full charges.',
      '签到记录晚于约定时间，应审核凭证及实际服务时长，不自行延时或认定全额费用。',
    ],
    legacy: [
      'งานเดิมยังไม่มีบันทึกยอมรับเงื่อนไขเวลาฉบับนี้ การต่อเวลาใหม่ต้องยืนยันร่วมกัน',
      'This older booking has no recorded acceptance of this time policy. New extensions need mutual confirmation.',
      '此旧订单未记录接受本时间规则，新续时须双方确认。',
    ],
    extend: ['ขอต่อเวลา', 'Request extra time', '申请续时'],
    minutes: ['ต่อเพิ่มกี่นาที', 'Extra minutes', '增加分钟'],
    quote: ['ราคาเพิ่มตามอัตราเดิม', 'Extra amount at the original rate', '按原费率增加金额'],
    newEnd: ['สิ้นสุดใหม่ถ้าอีกฝ่ายยืนยัน', 'New end if accepted', '对方确认后的新结束时间'],
    total: [
      'ยอดรวมข้อตกลงฐาน + ต่อเวลาที่รับแล้ว',
      'Base agreement plus accepted extensions',
      '原约定加已接受续时总额',
    ],
    pending: [
      'รออีกฝ่ายยืนยัน ยังไม่เพิ่มเวลา',
      'Pending approval; time unchanged',
      '待对方确认，时间尚未延长',
    ],
    accepted: ['ยืนยันร่วมกันแล้ว', 'Mutually accepted', '双方已确认'],
    declined: ['ปฏิเสธแล้ว', 'Declined', '已拒绝'],
    withdrawn: ['ถอนคำขอแล้ว', 'Withdrawn', '已撤回'],
    expired: ['คำขอหมดอายุแล้ว', 'Expired', '已过期'],
    expires: ['ยืนยันภายใน', 'Respond by', '请于此前回复'],
    confirm: [
      'ตรวจเวลาใหม่และราคาแล้ว ยืนยันตามข้อตกลงนี้',
      'I checked the new end and price and confirm this agreement',
      '已核对新结束时间与金额并确认此约定',
    ],
    accept: ['ยอมรับเวลาและราคาเพิ่ม', 'Accept time & extra amount', '接受续时与增加金额'],
    decline: ['ไม่ต่อเวลา', 'Decline extra time', '不续时'],
    withdraw: ['ถอนคำขอ', 'Withdraw request', '撤回申请'],
    courtesy: [
      'ให้ผ่อนผันฟรี 10 นาที (ครั้งเดียว)',
      'Grant 10 free minutes (once)',
      '给予免费10分钟宽限（仅一次）',
    ],
    release: ['หมดเวลาแล้ว ยังไม่ได้ส่งต่อคิว', 'Time ended without handover', '时间已到仍未交接'],
    releaseHelp: [
      'ใช้ได้เมื่อหมดเวลาที่ตกลง/ผ่อนผันแล้ว ส่งสถานะให้แอดมินตรวจ ไม่ระบุว่าใครผิด ไม่คิดค่าปรับหรือคืนเงินอัตโนมัติ',
      'Available after the agreed/courtesy deadline. Staff reviews the case without automatic blame, fines or refunds.',
      '约定或宽限时间结束后可提交客服，不自动判责、罚款或退款。',
    ],
    details: [
      'รายละเอียดและหลักฐานที่ตรวจสอบได้ (อย่างน้อย 10 ตัวอักษร)',
      'Verifiable details/evidence (at least 10 characters)',
      '可核实的详情及凭证（至少10个字符）',
    ],
    noMoney: [
      'แสดงยอดข้อตกลงเท่านั้น ยังไม่ตัดหรือโอนเงินจริง',
      'Agreement amounts only; no money is charged or transferred',
      '仅显示约定金额，不实际扣款或转账',
    ],
    ended: [
      'ถึงเวลาสิ้นสุดแล้ว การต่อเวลาที่ยังไม่ยืนยันไม่ถือว่าได้รับอนุมัติ',
      'The agreed end has passed. Unaccepted extensions are not approved.',
      '已到约定结束时间，尚未确认的续时不视为获批。',
    ],
    TIME_ENDED: [
      'หมดเวลาส่งต่อแล้ว กรุณาต่อเวลาร่วมกันหรือให้แอดมินตรวจ',
      'Handover time ended. Agree on extra time or ask staff to review.',
      '已过交接时间，请双方同意续时或交客服审核。',
    ],
    TIME_PENDING: [
      'มีคำขอต่อเวลารอคำตอบอยู่แล้ว',
      'An extra-time request is already pending',
      '已有续时申请待回复。',
    ],
    TIME_CHANGED: [
      'ข้อตกลงหรือคำขอเปลี่ยนแล้ว กรุณารีเฟรช',
      'Agreement/request changed. Refresh first.',
      '约定或申请已变更，请刷新。',
    ],
    TIME_OTHER_PARTY: [
      'ต้องให้อีกฝ่ายตอบรับ ห้ามยืนยันคำขอตัวเอง',
      'The other participant must respond; you cannot accept your own request',
      '须由对方回复，不可接受自己的申请。',
    ],
    TIME_SCHEDULE_CONFLICT: [
      'ผู้รับงานมีงานอื่นในช่วงเวลานี้ ไม่สามารถต่อเวลาได้',
      'The partner has another booking during this extension',
      '接单者此时段有其他工作，无法续时。',
    ],
    TIME_INVALID: [
      'ตรวจจำนวนเวลาและยืนยันข้อตกลงให้ครบ',
      'Check the duration and confirm the agreement',
      '请检查时长并确认约定。',
    ],
    TIME_NOT_ENDED: [
      'ยังไม่ถึงเวลาสิ้นสุดหรือผ่อนผันที่ตกลงไว้',
      'The agreed/courtesy deadline has not arrived',
      '尚未到约定或宽限结束时间。',
    ],
  };
  const t = (k, l = 'th') => (words[k] || [k, k, k])[{ th: 0, en: 1, zh: 2 }[l] ?? 0],
    esc = (v) =>
      String(v ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
      );
  const date = (v, l) =>
      new Date(v).toLocaleString({ th: 'th-TH', en: 'en-GB', zh: 'zh-CN' }[l] || 'th-TH', {
        timeZone: 'Asia/Bangkok',
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    money = (v, l) =>
      new Intl.NumberFormat({ th: 'th-TH', en: 'en-GB', zh: 'zh-CN' }[l] || 'th-TH', {
        style: 'currency',
        currency: 'THB',
      }).format(v / 100);
  const form = (kind, html, demo) =>
      `<form class="time-form" ${demo ? 'data-demo-time' : 'data-form'}="${demo ? kind : 'market:time-' + kind}">${html}<p role="status" data-time-status></p></form>`,
    check = (l) =>
      `<label class="time-check"><input name="confirmed" type="checkbox" required>${t('confirm', l)}</label>`,
    button = (k, l) => `<button class="primary" type="submit">${t(k, l)}</button>`;
  function terms(start, end, l = 'th', summary = '') {
    return `<section class="time-card"><h3>🕒 ${t('title', l)}</h3><small>${t('zone', l)}</small><div class="time-window"><div><small>${t('start', l)}</small><strong>${esc(date(start, l))}</strong></div><span>→</span><div><small>${t('end', l)}</small><strong>${esc(date(end, l))}</strong></div></div>${summary}<p class="time-short">${t('shortRule', l)}</p><details class="time-rules"><summary>${t('rulesToggle', l)}</summary><p>${t('policy', l)}</p><p>${t('rules', l)}</p><p>${t('courtesyHelp', l)}</p><p class="time-note">${t('queueRisk', l)}</p></details></section>`;
  }
  function totals(base, extra, l) {
    return (
      '<div class="time-price"><span>' +
      t('basePrice', l) +
      ' <b>' +
      money(base, l) +
      '</b></span><span>' +
      t('extraPrice', l) +
      ' <b>' +
      money(extra, l) +
      '</b></span><strong>' +
      t('grandTotal', l) +
      ' ' +
      money(base + extra, l) +
      '</strong></div>'
    );
  }
  function panel(d, l = 'th', demo = false) {
    if (!d.timing) return '';
    const b = d.booking,
      x = d.timing,
      now = x.serverNow || Date.now(),
      open = ['accepted', 'waiting', 'near'].includes(b.status),
      partner = b.role === 'worker',
      user = d.viewerId || (partner ? b.worker_id : b.customer_id),
      pending = x.extensions.find((e) => e.status === 'pending'),
      newEnd = x.extended_end + 30 * 60000,
      amount = Math.ceil((x.base_amount * 30 * 60000) / (x.original_end - x.starts_at));
    let html = terms(
      x.starts_at,
      x.extended_end,
      l,
      totals(x.base_amount, x.extensionAmount || 0, l) +
        (pending
          ? '<aside class="time-pending"><strong>' +
            t('pending', l) +
            '</strong><p>' +
            money(pending.amount, l) +
            ' → ' +
            date(pending.new_end, l) +
            '</p></aside>'
          : ''),
    ).replace(
      '</section>',
      `<p>${t('duration', l)}: <strong>${Math.floor((x.original_end - x.starts_at) / 3600000)} ${t('hour', l)} ${Math.round((x.original_end - x.starts_at) / 60000) % 60} ${t('minuteUnit', l)}</strong></p>${x.extended_end !== x.original_end ? '<p>' + t('original', l) + ': ' + date(x.original_end, l) + '</p>' : ''}${x.courtesy_end && x.courtesy_end > x.extended_end ? '<p class="time-courtesy">' + t('deadline', l) + ': ' + date(x.courtesy_end, l) + '</p>' : ''}${x.checked_in_at ? '<p>' + t('checkin', l) + ': ' + date(x.checked_in_at, l) + '</p>' : ''}${x.lateCheckInMinutes ? '<p class="notice">' + t('late', l) + '</p>' : ''}${!x.worker_confirmed_at || !x.customer_confirmed_at ? '<p class="time-note">' + t('legacy', l) + '</p>' : ''}<p class="time-note">${t('noMoney', l)}</p>${now > x.serviceDeadline && open ? '<p class="notice">' + t('ended', l) + '</p>' : ''}</section>`,
    );
    html += '<section class="time-card">';
    if (open && !pending && now <= Math.max(x.extended_end, x.courtesy_end || 0) + 600000)
      html += `<details><summary>${t('extend', l)}</summary>${form('extend', `<label>${t('minutes', l)}<select name="minutes" data-time-minutes data-time-base="${x.base_amount}" data-time-duration="${x.original_end - x.starts_at}" data-time-end="${x.extended_end}" data-time-lang="${l}">${[15, 30, 45, 60, 90, 120].map((n) => '<option value="' + n + '" ' + (n === 30 ? 'selected' : '') + '>' + n + '</option>').join('')}</select></label><p>${t('quote', l)}: <strong data-time-quote>${money(amount, l)}</strong></p><p>${t('newEnd', l)}: <strong data-time-end-preview>${date(newEnd, l)}</strong></p>` + check(l) + button('extend', l), demo)}</details>`;
    for (const e of x.extensions) {
      html += `<article><strong>${e.minutes} min · ${money(e.amount, l)} · ${t(e.status, l)}</strong><p>${t('newEnd', l)}: ${date(e.new_end, l)}</p>${e.status === 'pending' ? '<p>' + t('expires', l) + ': ' + date(e.expires_at, l) + '</p>' : ''}`;
      if (open && e.status === 'pending')
        html += form(
          'respond',
          `<input name="extensionId" type="hidden" value="${esc(e.id)}">${e.proposer_id === user ? '<input name="action" type="hidden" value="withdraw">' + button('withdraw', l) : check(l) + '<button class="primary" name="action" value="accept">' + t('accept', l) + '</button><button class="secondary" name="action" value="decline" formnovalidate>' + t('decline', l) + '</button>'}`,
          demo,
        );
      if (e.status === 'accepted')
        html +=
          '<p><a class="secondary" target="_blank" rel="noopener noreferrer" href="' +
          (demo
            ? '/api/demo/payment-notice/' + encodeURIComponent(b.id)
            : '/api/market/bookings/' + encodeURIComponent(b.id) + '/extra-notice') +
          '?extension=' +
          encodeURIComponent(e.id) +
          '&amp;format=html&amp;lang=' +
          l +
          '">' +
          t('extraDocument', l) +
          '</a></p>';
      html += '</article>';
    }
    if (
      open &&
      partner &&
      !x.courtesy_at &&
      now >= x.extended_end - 900000 &&
      now <= x.extended_end + 600000
    )
      html += form('courtesy', check(l) + button('courtesy', l), demo);
    if (open && partner && now >= x.serviceDeadline)
      html += `<details><summary>${t('release', l)}</summary><p>${t('releaseHelp', l)}</p>${form('release', `<label>${t('details', l)}<textarea name="details" minlength="10" maxlength="1000" required></textarea></label>` + check(l) + button('release', l), demo)}</details>`;
    html += arrivalMarkup(d, l, demo);
    return (
      '<div data-time-demo="' +
      (demo ? '1' : '0') +
      '" data-time-booking="' +
      esc(b.id) +
      '" data-time-key="' +
      esc(signature(d)) +
      '">' +
      html +
      '</section></div>'
    );
  }

  function demoFeeQuote(amount) {
    const p = window.WinwinDemoFeePolicy || { feeBps: 1500, version: 1 },
      feeGross = Math.floor((amount * p.feeBps + 5000) / 10000);
    return {
      gross: amount,
      feeGross,
      workerBeforeWithholding: amount - feeGross,
      policyVersion: p.version,
    };
  }
  function demoAmounts(b) {
    const extras = (b.timeTerms?.extensions || []).filter((e) => e.status === 'accepted'),
      base = Math.round(b.total * 100),
      extension = extras.reduce((n, e) => n + e.amount, 0),
      extraFee = extras.reduce((n, e) => n + (e.feeSnapshot || demoFeeQuote(e.amount)).feeGross, 0);
    return {
      base,
      extension,
      gross: base + extension,
      fee: Math.round((b.fee || 0) * 100) + extraFee,
      worker: Math.round((b.workerPay ?? b.total - (b.fee || 0)) * 100) + extension - extraFee,
    };
  }
  function arrivalMarkup(d, l, demo) {
    const b = d.booking,
      a = d.timing.arrival;
    let html =
      '<section class="time-arrival"><h3>📍 ' +
      t('arrivalTitle', l) +
      '</h3><p class="time-note">' +
      t('arrivalHelp', l) +
      '</p>';
    if (a) {
      html +=
        '<strong>' +
        t('customer_arrived', l) +
        '</strong><p>' +
        date(a.arrivedAt, l) +
        '</p><p>' +
        esc(a.note) +
        '</p>';
      if (a.mediaId)
        html +=
          '<a target="_blank" rel="noopener noreferrer" href="/api/jobs/' +
          encodeURIComponent(b.id) +
          '/media/' +
          encodeURIComponent(a.mediaId) +
          '">' +
          t('arrivalProof', l) +
          '</a>';
      if (a.mediaData)
        html +=
          '<img class="arrival-preview" src="' +
          esc(a.mediaData) +
          '" alt="' +
          t('arrivalProof', l) +
          '">';
      if (a.location)
        html +=
          '<p>GPS ±' +
          Math.round(a.location.accuracy) +
          ' m</p><a target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&amp;query=' +
          encodeURIComponent(a.location.latitude + ',' + a.location.longitude) +
          '">' +
          t('mapLocation', l) +
          '</a>';
    } else if (
      b.role === 'client' &&
      ['accepted', 'waiting', 'near', 'handoff', 'disputed'].includes(b.status)
    )
      html += form(
        'arrival',
        '<label>' +
          t('arrivalNote', l) +
          '<textarea name="note" maxlength="600"></textarea></label><label>' +
          t('arrivalProof', l) +
          '<input name="arrivalImage" type="file" accept="image/jpeg,image/png,image/webp"></label><button type="button" class="secondary" data-arrival-location>' +
          t('arrivalLocation', l) +
          '</button><button type="button" class="secondary" data-arrival-clear hidden>' +
          t('clearLocation', l) +
          '</button><input name="arrivalLocation" type="hidden"><p data-arrival-location-status role="status"></p><label class="time-check"><input name="confirmed" type="checkbox" required>' +
          t('arrivalConfirm', l) +
          '</label>' +
          button('arrivalAction', l),
        demo,
      );
    return html + '</section>';
  }
  async function imageData(file, small = false) {
    if (!file || !file.size) return null;
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 8 * 1024 * 1024
    )
      throw { code: 'ARRIVAL_INVALID' };
    const bitmap = await createImageBitmap(file);
    try {
      const scale = Math.min(1, (small ? 96 : 640) / Math.max(bitmap.width, bitmap.height)),
        canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const c = canvas.getContext('2d');
      c.fillStyle = '#fff';
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL(small ? 'image/jpeg' : 'image/png', small ? 0.6 : undefined);
    } finally {
      bitmap.close();
    }
  }
  async function prepareArrival(d, api, bid) {
    if (d.confirmed !== 'on') throw { code: 'ARRIVAL_INVALID' };
    let mediaId;
    const photo = await imageData(d.arrivalImage);
    if (photo) {
      const upload = await api('jobs/' + bid + '/upload', {
        data: photo,
        kind: 'evidence',
        category: 'arrival',
        caption: d.note?.trim() || 'Customer arrival evidence',
        nonce: crypto.randomUUID(),
      });
      mediaId = upload.mediaId;
    }
    let location;
    if (d.arrivalLocation) {
      try {
        location = JSON.parse(d.arrivalLocation);
      } catch {
        throw { code: 'ARRIVAL_INVALID' };
      }
    }
    return {
      note: d.note || '',
      confirmed: d.confirmed === 'on',
      mediaId,
      location,
      locationConsent: !!location,
    };
  }
  document.addEventListener('click', async (e) => {
    const target = e.target.closest('[data-arrival-location],[data-arrival-clear]');
    if (!target) return;
    e.preventDefault();
    const f = target.closest('form'),
      l =
        ctx?.state.lang ||
        (document.documentElement.lang?.startsWith('zh') ? 'zh' : document.documentElement.lang) ||
        'th',
      input = f.querySelector('[name=arrivalLocation]'),
      status = f.querySelector('[data-arrival-location-status]'),
      clear = f.querySelector('[data-arrival-clear]');
    if (target.matches('[data-arrival-clear]')) {
      input.value = '';
      status.textContent = '';
      clear.hidden = true;
      return;
    }
    target.disabled = true;
    try {
      const position = await new Promise((resolve, reject) =>
        navigator.geolocation
          ? navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 15000,
              maximumAge: 0,
            })
          : reject(Error()),
      );
      input.value = JSON.stringify({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        capturedAt: position.timestamp,
      });
      status.textContent = t('locationReady', l);
      clear.hidden = false;
    } catch {
      status.textContent = t('arrivalLocationError', l);
    } finally {
      target.disabled = false;
    }
  });
  function signature(d) {
    const x = d.timing;
    return JSON.stringify([
      d.booking.version,
      d.booking.status,
      x.extended_end,
      x.courtesy_end,
      x.courtesy_at,
      x.checked_in_at,
      x.extensions.map((e) => [e.id, e.status]),
      x.arrival?.arrivedAt,
      x.serverNow >= x.serviceDeadline,
      x.serverNow >= x.extended_end - 900000,
      x.serverNow > x.serviceDeadline + 600000,
    ]);
  }
  function updatePanel(d, l) {
    if (!d.timing) return;
    const root = [...document.querySelectorAll('[data-time-booking]')].find(
      (n) => n.dataset.timeBooking === d.booking.id,
    );
    if (
      !root ||
      root.dataset.timeKey === signature(d) ||
      root.contains(document.activeElement) ||
      root.querySelector('[name=confirmed]:checked') ||
      [...root.querySelectorAll('textarea')].some((n) => n.value.trim())
    )
      return;
    root.outerHTML = panel(d, l, root.dataset.timeDemo === '1');
    return true;
  }
  document.addEventListener('change', (e) => {
    const n = e.target;
    if (!n.matches('[data-time-minutes]')) return;
    const f = n.closest('form'),
      l = n.dataset.timeLang,
      minutes = Number(n.value),
      amount = Math.ceil(
        (Number(n.dataset.timeBase) * minutes * 60000) / Number(n.dataset.timeDuration),
      );
    f.querySelector('[data-time-quote]').textContent = money(amount, l);
    f.querySelector('[data-time-end-preview]').textContent = date(
      Number(n.dataset.timeEnd) + minutes * 60000,
      l,
    );
  });
  let ctx;
  function demoTiming(b, s) {
    if (!b.timeTerms) {
      const start = Date.parse(b.details.date + 'T' + b.details.time + ':00+07:00'),
        base = Math.round((b.laborPrice ?? b.total ?? 0) * 100);
      b.timeTerms = {
        starts_at: start,
        original_end: start + Number(b.details.hours) * 3600000,
        extended_end: start + Number(b.details.hours) * 3600000,
        base_amount: base,
        extensions: [],
        worker_confirmed_at: null,
        customer_confirmed_at: null,
        checked_in_at: null,
        courtesy_end: null,
        courtesy_at: null,
      };
    }
    const x = b.timeTerms;
    for (const e of x.extensions)
      if (e.status === 'pending' && e.expires_at <= Date.now()) e.status = 'expired';
    return {
      ...x,
      lateCheckInMinutes: x.checked_in_at
        ? Math.max(0, Math.floor((x.checked_in_at - x.starts_at) / 60000))
        : null,
      extensions: x.extensions,
      serverNow: Date.now(),
      serviceDeadline: Math.max(x.extended_end, x.courtesy_end || 0),
      extensionAmount: x.extensions
        .filter((e) => e.status === 'accepted')
        .reduce((n, e) => n + e.amount, 0),
      agreedTotal:
        x.base_amount +
        x.extensions.filter((e) => e.status === 'accepted').reduce((n, e) => n + e.amount, 0),
    };
  }
  function mountDemo(c) {
    ctx = c;
    const { state: s, phone, actor, workerAccount } = c,
      main = phone.querySelector('.q-main');
    if (!main) return;
    if (s.page === 'account' && s.role === 'worker') {
      const jobs = [
          ...new Map(
            [s.job, s.activeBookingBackup, ...s.bookingHistory]
              .filter(Boolean)
              .filter((j) => j.status !== 'cancelled' && workerAccount(j.workerId) === actor())
              .map((j) => [j.id, j]),
          ).values(),
        ],
        node = document.createElement('section');
      node.className = 'time-card';
      node.innerHTML =
        '<details><summary>' +
        t('earningsTitle', s.lang) +
        '</summary><p>' +
        t('noMoney', s.lang) +
        '</p>' +
        jobs
          .map((j) => {
            const a = demoAmounts(j);
            return (
              '<article><strong>' +
              esc(j.details.event) +
              '</strong>' +
              (j.status === 'disputed' ? '<p>' + t('reviewPending', s.lang) + '</p>' : '') +
              totals(a.base, a.extension, s.lang) +
              '<p>' +
              t('partnerNet', s.lang) +
              ': ' +
              money(a.worker, s.lang) +
              '</p></article>'
            );
          })
          .join('') +
        '</details>';
      main.append(node);
      return;
    }
    if (['request', 'summary'].includes(s.page)) {
      const start = Date.parse(s.date + 'T' + s.time + ':00+07:00');
      if (Number.isFinite(start)) {
        const node = document.createElement('div');
        node.dataset.demoTime = 'true';
        node.innerHTML = terms(
          start,
          start + Number(s.hours) * 3600000,
          s.lang,
          c.price ? totals(Math.round(c.price() * 100), 0, s.lang) : '',
        );
        if (s.page === 'summary')
          node.innerHTML +=
            '<label class="time-check"><input type="checkbox" data-time-base-ack>' +
            t('baseConsent', s.lang) +
            '</label>';
        const hire = main.querySelector('[data-action="hire"]');
        if (hire) hire.disabled = true;
        const anchor = main.querySelector('[data-action="review-request"],[data-action="hire"]');
        if (anchor) anchor.insertAdjacentElement('beforebegin', node);
        else main.append(node);
      }
      return;
    }
    if (s.job && s.pendingTimeAcknowledgement && s.job.customerId === actor()) {
      demoTiming(s.job, s);
      s.job.timeTerms.customer_confirmed_at = Date.now();
      s.pendingTimeAcknowledgement = false;
    }
    if (
      s.job &&
      ['tracking', 'worker-job', 'handoff', 'chat', 'jobs', 'completed'].includes(s.page) &&
      [s.job.customerId, workerAccount(s.job.workerId)].includes(actor())
    ) {
      const b = s.job,
        node = document.createElement('div');
      node.dataset.demoTime = 'true';
      node.innerHTML = panel(
        {
          booking: { ...b, role: actor() === workerAccount(b.workerId) ? 'worker' : 'client' },
          viewerId: actor(),
          timing: demoTiming(b, s),
        },
        s.lang,
        true,
      );
      const operations = main.querySelector('[data-ops-demo-panel]');
      if (operations) operations.insertAdjacentElement('beforebegin', node);
      else main.append(node);
    }
  }
  document.addEventListener(
    'click',
    (e) => {
      if (!ctx) return;
      const action = e.target.closest('[data-action]')?.dataset.action;
      if (action === 'hire') {
        if (!ctx.phone.querySelector('[data-time-base-ack]')?.checked) {
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        ctx.state.pendingTimeAcknowledgement = true;
      }
      if (
        action === 'accept' &&
        ctx.state.role === 'worker' &&
        ctx.state.job?.status === 'requested'
      ) {
        demoTiming(ctx.state.job, ctx.state);
        ctx.state.job.timeTerms.worker_confirmed_at = Date.now();
      }
    },
    true,
  );
  document.addEventListener('change', (e) => {
    if (e.target.matches('[data-time-base-ack]') && ctx) {
      const b = ctx.phone.querySelector('[data-action="hire"]');
      if (b) b.disabled = !e.target.checked;
    }
    if (e.target.matches('[data-time-base-consent]')) {
      const b = e.target.closest('section').querySelector('[data-action^="market:accept:"]');
      if (b) b.disabled = !e.target.checked;
    }
  });
  document.addEventListener(
    'submit',
    async (e) => {
      const f = e.target;
      if (!f.matches('[data-demo-time]')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const { state: s, actor, workerAccount, render, persist } = ctx,
        b = s.job,
        x = b && demoTiming(b, s),
        d = Object.fromEntries(new FormData(f)),
        kind = f.dataset.demoTime,
        status = f.querySelector('[data-time-status]');
      if (e.submitter?.name) d[e.submitter.name] = e.submitter.value;
      try {
        if (
          !b ||
          !(
            kind === 'arrival'
              ? ['accepted', 'waiting', 'near', 'handoff', 'disputed']
              : ['accepted', 'waiting', 'near']
          ).includes(b.status)
        )
          throw Error('TIME_CHANGED');
        const user = actor(),
          partner = user === workerAccount(b.workerId);
        if (![b.customerId, workerAccount(b.workerId)].includes(user))
          throw Error('TIME_OTHER_PARTY');
        if (kind === 'extend') {
          const minutes = Number(d.minutes);
          if (
            !d.confirmed ||
            !Number.isInteger(minutes) ||
            minutes % 15 ||
            minutes < 15 ||
            minutes > 120
          )
            throw Error('TIME_INVALID');
          if (x.extensions.some((e) => e.status === 'pending')) throw Error('TIME_PENDING');
          if (Date.now() > x.serviceDeadline + 600000) throw Error('TIME_ENDED');
          if (x.extended_end + minutes * 60000 <= Date.now()) throw Error('TIME_ENDED');
          x.extensions.push({
            id: crypto.randomUUID(),
            proposer_id: user,
            minutes,
            amount: Math.ceil((x.base_amount * minutes * 60000) / (x.original_end - x.starts_at)),
            feeSnapshot: demoFeeQuote(
              Math.ceil((x.base_amount * minutes * 60000) / (x.original_end - x.starts_at)),
            ),
            base_end: x.extended_end,
            new_end: x.extended_end + minutes * 60000,
            status: 'pending',
            created_at: Date.now(),
            expires_at: Math.min(Date.now() + 600000, x.serviceDeadline + 600000),
          });
        }
        if (kind === 'arrival') {
          if (partner || !d.confirmed) throw Error('CUSTOMER_REQUIRED');
          if (!x.arrival) {
            let location;
            if (d.arrivalLocation) {
              location = JSON.parse(d.arrivalLocation);
              if (Math.abs(Date.now() - location.capturedAt) > 120000)
                throw Error('ARRIVAL_INVALID');
            }
            x.arrival = {
              userId: user,
              arrivedAt: Date.now(),
              note: d.note || '',
              mediaData: await imageData(d.arrivalImage, true),
              location,
              claimed: true,
            };
          }
        }
        if (kind === 'respond') {
          const ext = x.extensions.find(
            (ext) => ext.id === d.extensionId && ext.status === 'pending',
          );
          if (!ext || ext.base_end !== x.extended_end) throw Error('TIME_CHANGED');
          if (d.action === 'withdraw' ? ext.proposer_id !== user : ext.proposer_id === user)
            throw Error('TIME_OTHER_PARTY');
          if (d.action === 'accept') {
            if (ext.new_end <= Date.now()) throw Error('TIME_ENDED');
            if (!d.confirmed) throw Error('TIME_INVALID');
            const conflict = [...s.bookingHistory, s.activeBookingBackup]
              .filter(Boolean)
              .some(
                (j) =>
                  j.id !== b.id &&
                  j.workerId === b.workerId &&
                  !['done', 'cancelled'].includes(j.status) &&
                  Date.parse(j.details.date + 'T' + j.details.time + ':00+07:00') < ext.new_end &&
                  (j.timeTerms?.extended_end ||
                    Date.parse(j.details.date + 'T' + j.details.time + ':00+07:00') +
                      Number(j.details.hours) * 3600000) > x.extended_end,
              );
            if (conflict) throw Error('TIME_SCHEDULE_CONFLICT');
            x.extended_end = ext.new_end;
          }
          ext.responded_at = Date.now();
          ext.status = { accept: 'accepted', decline: 'declined', withdraw: 'withdrawn' }[d.action];
          if (!ext.status) throw Error('TIME_INVALID');
        }
        if (kind === 'courtesy') {
          if (
            !partner ||
            !d.confirmed ||
            x.courtesy_at ||
            Date.now() < x.extended_end - 900000 ||
            Date.now() > x.extended_end + 600000
          )
            throw Error('TIME_CHANGED');
          x.courtesy_end = x.extended_end + 600000;
          x.courtesy_at = Date.now();
        }
        if (kind === 'release') {
          if (!partner || !d.confirmed || !d.details || d.details.trim().length < 10)
            throw Error('TIME_INVALID');
          if (Date.now() < x.serviceDeadline) throw Error('TIME_NOT_ENDED');
          s.supportCases.push({
            id: 'TIME' + crypto.randomUUID(),
            jobId: b.id,
            from: user,
            reason: 'handover',
            details: d.details,
            status: 'open',
            at: new Date().toISOString(),
            replacement: false,
          });
          b.status = 'disputed';
          b.demoGeo = { sharing: false, sample: true, phase: b.demoGeo?.phase || 'not_departed' };
        }
        b.timeTerms = { ...b.timeTerms, ...x };
        const notices =
          s.demoOperations ||
          (s.demoOperations = {
            blocks: [],
            reports: [],
            issues: [],
            preferences: {},
            notices: [],
          });
        const noticeKind =
          kind === 'extend'
            ? 'extension_proposed'
            : kind === 'respond'
              ? 'extension_' +
                { accept: 'accepted', decline: 'declined', withdraw: 'withdrawn' }[d.action]
              : kind === 'courtesy'
                ? 'courtesy_granted'
                : kind === 'arrival'
                  ? 'customer_arrived'
                  : 'issue_submitted';
        for (const recipient of [b.customerId, workerAccount(b.workerId)])
          notices.notices.push({
            id: crypto.randomUUID(),
            user: recipient,
            bookingId: b.id,
            kind: noticeKind,
            title: b.details.event,
            at: Date.now(),
          });
        notices.notices = notices.notices.slice(-100);
        persist();
        render();
      } catch (error) {
        status.textContent = t(error.code || error.message || 'ARRIVAL_INVALID', s.lang);
      }
    },
    true,
  );
  document.addEventListener('change', (e) => {
    if (
      !ctx ||
      ctx.state.page !== 'request' ||
      !e.target.matches('[data-field=date],[data-field=time],[data-field=hours]')
    )
      return;
    const { phone, state: s } = ctx,
      preview = phone.querySelector('[data-demo-time]'),
      start = Date.parse(s.date + 'T' + s.time + ':00+07:00');
    if (preview && Number.isFinite(start))
      preview.innerHTML = terms(start, start + Number(s.hours) * 3600000, s.lang);
  });
  const refreshDemo = () => {
    if (
      !ctx ||
      document.hidden ||
      !ctx.state.job ||
      !['tracking', 'worker-job', 'handoff', 'chat', 'jobs'].includes(ctx.state.page)
    )
      return;
    const { state: s, actor, workerAccount } = ctx,
      b = s.job;
    if (
      updatePanel(
        {
          booking: { ...b, role: actor() === workerAccount(b.workerId) ? 'worker' : 'client' },
          viewerId: actor(),
          timing: demoTiming(b, s),
        },
        s.lang,
      )
    )
      ctx.persist();
  };
  setInterval(refreshDemo, 30000);
  document.addEventListener('visibilitychange', refreshDemo);
  window.WinwinTimeUI = {
    words,
    t,
    terms,
    panel,
    mountDemo,
    demoTiming,
    updatePanel,
    prepareArrival,
    demoAmounts,
  };
})();
