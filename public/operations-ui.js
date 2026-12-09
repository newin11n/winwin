(() => {
  const labels = {
    recent: ['การแจ้งเตือนล่าสุด', 'Recent notifications', '最近通知'],
    manage: ['จัดการปัญหางาน', 'Manage booking issues', '处理工作问题'],
    policy: [
      'ยกเลิกก่อนเริ่มอย่างน้อย 24 ชม. ได้ทันที หลังจากนั้นส่งแอดมินตรวจ ไม่มีการคืนเงินจริงอัตโนมัติ',
      'Cancel at least 24 hours before the start immediately; later requests need staff review. No automatic refund.',
      '开始前至少24小时可直接取消；之后须经客服审核，不自动退款。',
    ],
    cancel: ['ขอยกเลิกงาน', 'Request cancellation', '申请取消'],
    late: ['แจ้งว่าฉันจะมาสาย', 'Report my delay', '报告我将迟到'],
    no_show: ['แจ้งอีกฝ่ายไม่มาตามนัด', 'Report the other person absent', '报告对方未到场'],
    kind: ['ประเภทเรื่อง', 'Issue type', '问题类型'],
    reason: ['เหตุผล', 'Reason', '原因'],
    schedule: ['เปลี่ยนแผน / เวลาไม่สะดวก', 'Schedule change', '时间变更'],
    travel: ['การเดินทางติดขัด', 'Travel delay', '交通延误'],
    illness: ['เจ็บป่วย', 'Illness', '生病'],
    venue: ['สถานที่ / งานเปลี่ยนแปลง', 'Venue / event change', '场地或活动变更'],
    unreachable: ['ติดต่ออีกฝ่ายไม่ได้', 'Cannot reach the other person', '无法联系对方'],
    other: ['อื่น ๆ', 'Other', '其他'],
    details: [
      'รายละเอียดอย่างน้อย 10 ตัวอักษร',
      'Details (at least 10 characters)',
      '详情（至少10个字符）',
    ],
    eta: [
      'หากมาสาย: คาดว่าจะถึงในกี่นาที (1–240)',
      'If delayed: arriving in minutes (1–240)',
      '如迟到：预计几分钟后到达（1–240）',
    ],
    send: ['ส่งเรื่อง', 'Submit', '提交'],
    confirm: [
      'ตรวจข้อมูลแล้วและยืนยันส่งเรื่อง',
      'I checked the details and confirm submission',
      '已核对并确认提交',
    ],
    noShowHelp: [
      'แจ้งผู้รับงานไม่มาตามนัดได้หลังเริ่มงาน 15 นาที / แจ้งลูกค้าไม่มาได้หลังเวลาสิ้นสุดงาน 15 นาที เป็นการแจ้งเหตุให้ตรวจสอบ ไม่ใช่คำตัดสิน',
      'Report partner absence 15 minutes after the start, or customer absence 15 minutes after the scheduled end. Reports require review.',
      '开始15分钟后可报告接单者未到，预定结束15分钟后可报告客户未到。报告须审核。',
    ],
    under_review: ['รอแอดมินตรวจสอบ', 'Awaiting staff review', '等待客服审核'],
    notified: ['แจ้งอีกฝ่ายแล้ว', 'Other person notified', '已通知对方'],
    cancelled: ['ยกเลิกแล้ว', 'Cancelled', '已取消'],
    resumed: ['แอดมินให้ดำเนินงานต่อ', 'Staff resumed the booking', '客服已恢复工作'],
    safety: ['รายงาน / บล็อกผู้ใช้', 'Report / block user', '举报 / 屏蔽用户'],
    block: ['บล็อกผู้ใช้นี้', 'Block this user', '屏蔽此用户'],
    unblock: ['เลิกบล็อก', 'Unblock', '取消屏蔽'],
    blockHelp: [
      'บล็อกแล้วจะไม่พบกันในรายการค้นหาและจ้างงานใหม่ งานที่รับไว้ยังต้องดำเนินการหรือแจ้งแอดมิน แชตของงานเดิมยังใช้ประสานงานได้',
      'Blocking hides discovery and prevents new bookings. Existing jobs and their coordination chat continue; contact staff for cancellation.',
      '屏蔽后互不显示在发现列表且不能新建合作，已有工作及协调聊天仍保留，取消请联系支持。',
    ],
    blocked: ['ผู้ใช้ที่ฉันบล็อก', 'Users I blocked', '我屏蔽的用户'],
    blockedPair: [
      'ไม่สามารถเริ่มงานใหม่กับบัญชีนี้ได้',
      'New bookings with this account are unavailable',
      '无法与此账户新建合作',
    ],
    report: ['รายงานผู้ใช้', 'Report user', '举报用户'],
    fraud: ['สงสัยหลอกลวง', 'Suspected fraud', '涉嫌诈骗'],
    harassment: ['คุกคาม / ข้อความไม่เหมาะสม', 'Harassment / abusive messages', '骚扰 / 不当言语'],
    unsafe: ['ความปลอดภัยหน้างาน', 'On-site safety', '现场安全'],
    spam: ['สแปม / โฆษณา', 'Spam / advertising', '垃圾信息 / 广告'],
    category: ['หัวข้อที่รายงาน', 'Report category', '举报类别'],
    prefs: ['ตั้งค่าการแจ้งเตือน', 'Notification settings', '通知设置'],
    reminders: [
      'เตือนก่อนงาน 24 ชม. / 1 ชม. / 15 นาที และเลยเวลาเริ่ม',
      'Remind me at 24 h / 1 h / 15 min and when overdue',
      '提前24小时 / 1小时 / 15分钟及超时提醒',
    ],
    chat: ['แจ้งเตือนข้อความแชต', 'Chat message notifications', '聊天消息提醒'],
    notificationHelp: [
      'เป็นการแจ้งเตือนในแอป ไม่มี SMS หรือ Push เมื่อปิดแอป เหตุสำคัญเกี่ยวกับงานและผลแอดมินยังแจ้งเสมอ',
      'In-app notices only; no SMS or closed-app push. Important job and staff updates remain enabled.',
      '仅应用内通知，无短信或关闭应用推送。重要工作与客服更新始终保留。',
    ],
    save: ['บันทึกการตั้งค่า', 'Save settings', '保存设置'],
    saved: ['บันทึกเรียบร้อยแล้ว', 'Saved', '已保存'],
    reported: [
      'ส่งเรื่องให้แอดมินแล้ว ดูสถานะได้ในศูนย์ช่วยเหลือ',
      'Sent to support. Track it in the help center.',
      '已发送给客服，可在帮助中心查看进度。',
    ],
    empty: ['ยังไม่มีรายการ', 'No records yet', '暂无记录'],
    delay_reported: ['มีการแจ้งมาสาย', 'Delay reported', '已报告迟到'],
    issue_submitted: ['มีเรื่องเกี่ยวกับงานรอตรวจสอบ', 'Booking issue submitted', '工作问题待审核'],
    reminder_24h: ['งานจะเริ่มภายใน 24 ชั่วโมง', 'Job starts within 24 hours', '工作将在24小时内开始'],
    reminder_1h: ['งานจะเริ่มภายใน 1 ชั่วโมง', 'Job starts within 1 hour', '工作将在1小时内开始'],
    reminder_15m: ['งานจะเริ่มภายใน 15 นาที', 'Job starts within 15 minutes', '工作将在15分钟内开始'],
    reminder_overdue: [
      'เลยเวลาเริ่มงาน กรุณาตรวจสถานะและติดต่อคู่สัญญา',
      'Start time passed. Check the job and contact the other person.',
      '已过开始时间，请检查工作并联系对方。',
    ],
    OPERATIONS_INVALID: ['ตรวจข้อมูลให้ครบและถูกต้อง', 'Check the required details', '请检查必填信息'],
    NO_SHOW_TOO_EARLY: [
      'ยังไม่ถึงเวลาที่แจ้งไม่มาตามนัดได้ กรุณาติดต่ออีกฝ่ายก่อน',
      'Too early to report absence. Contact the other person first.',
      '尚未到可报告未到场的时间，请先联系对方。',
    ],
    USER_BLOCKED: [
      'ไม่สามารถเริ่มงานใหม่กับผู้ใช้ที่มีการบล็อกกัน',
      'New bookings are unavailable between blocked users',
      '已屏蔽的用户之间无法新建合作',
    ],
    failed: [
      'ดำเนินการไม่สำเร็จ กรุณารีเฟรชแล้วลองใหม่',
      'Could not save. Refresh and retry.',
      '操作失败，请刷新重试。',
    ],
  };
  const t = (k, l = 'th') =>
      (labels[k] || window.WinwinTimeUI?.words[k] || [k, k, k])[{ th: 0, en: 1, zh: 2 }[l] ?? 0],
    esc = (v) =>
      String(v ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
      );
  const form = (name, body, demo = false) =>
    `<form class="ops-form" ${demo ? 'data-demo-ops' : 'data-form'}="${demo ? name : 'market:' + name}">${body}<p role="status" data-ops-status></p></form>`;
  const select = (name, keys, l) =>
    `<label>${t(name, l)}<select name="${name}">${keys.map((k) => `<option value="${k}">${t(k, l)}</option>`).join('')}</select></label>`;
  const details = (l) =>
    `<label>${t('details', l)}<textarea name="details" minlength="10" maxlength="1000" required></textarea></label>`;
  const button = (key, l) => `<button class="primary" type="submit">${t(key, l)}</button>`;
  function issueMarkup(d, l = 'th', demo = false) {
    const b = d.booking,
      o = d.operations || {},
      open = ['accepted', 'waiting', 'near', 'handoff'].includes(b.status);
    return `<section class="ops-card"><h3>🛟 ${t('manage', l)}</h3><p>${t('policy', l)}</p><p class="ops-note">${t('noShowHelp', l)}</p>${open ? `<details><summary>${t('send', l)}</summary>${form('ops-issue', select('kind', ['late', 'cancel', ...(o.canReportNoShow ? ['no_show'] : [])], l) + select('reason', ['schedule', 'travel', 'illness', 'venue', 'unreachable', 'other'], l) + details(l) + `<label>${t('eta', l)}<input name="etaMinutes" type="number" min="1" max="240" step="1" value="15"></label><label class="ops-check"><input type="checkbox" name="confirmed" required>${t('confirm', l)}</label>` + button('send', l), demo)}</details>` : ''}${(o.issues || []).map((i) => `<article><strong>${t(i.kind === 'cancel' ? 'cancel' : i.kind.includes('no_show') ? 'no_show' : i.kind, l)} · ${t(i.status, l)}</strong><p>${esc(i.details)}</p>${i.eta_minutes ? '<small>ETA ' + Number(i.eta_minutes) + ' min</small>' : ''}${i.public_note ? '<p>' + esc(i.public_note) + '</p>' : ''}</article>`).join('')}</section>`;
  }
  function safetyMarkup(d, l = 'th', demo = false) {
    return `<section class="ops-card"><h3>🛡️ ${t('safety', l)}</h3><p>${t('blockHelp', l)}</p>${d.pairBlocked ? '<p class="notice">' + t('blockedPair', l) + '</p>' : ''}${form('community-user-block', `<input type="hidden" name="targetId" value="${esc(d.id)}"><input type="hidden" name="enabled" value="${!d.blocked}">` + button(d.blocked ? 'unblock' : 'block', l), demo)}<details><summary>${t('report', l)}</summary>${form('community-user-report', `<input type="hidden" name="targetId" value="${esc(d.id)}">${d.bookingId ? '<input type="hidden" name="bookingId" value="' + esc(d.bookingId) + '">' : ''}` + select('category', ['fraud', 'harassment', 'unsafe', 'spam', 'other'], l) + details(l) + button('report', l), demo)}</details></section>`;
  }
  function prefsMarkup(p = { reminders: 1, chat: 1 }, l = 'th', demo = false) {
    return `<details class="ops-card"><summary>🔔 ${t('prefs', l)}</summary><p>${t('notificationHelp', l)}</p>${form('ops-preferences', ['reminders', 'chat'].map((k) => `<label class="ops-check"><input type="checkbox" name="${k}" ${p[k] ? 'checked' : ''}>${t(k, l)}</label>`).join('') + button('save', l), demo)}</details>`;
  }
  let context;
  const demoData = (s) =>
    s.demoOperations ||
    (s.demoOperations = { blocks: [], reports: [], issues: [], preferences: {}, notices: [] });
  function isBlocked(s, target, user) {
    return (s.demoOperations?.blocks || []).some(
      (b) => (b.owner === user && b.target === target) || (b.target === user && b.owner === target),
    );
  }
  function demoNotices(s, user, l) {
    const o = demoData(s);
    return (
      prefsMarkup(o.preferences[user], l, true) +
      '<section class="ops-card"><h3>🔔 ' +
      t('recent', l) +
      '</h3>' +
      (o.notices
        .filter((n) => n.user === user)
        .slice(-30)
        .reverse()
        .map(
          (n) =>
            '<article><strong>' +
            t(n.kind, l) +
            '</strong><p>' +
            esc(n.title) +
            '</p><small>' +
            new Date(n.at).toLocaleString(l === 'th' ? 'th-TH' : l === 'zh' ? 'zh-CN' : 'en-GB', {
              timeZone: 'Asia/Bangkok',
            }) +
            '</small></article>',
        )
        .join('') || '<p>' + t('empty', l) + '</p>') +
      '</section>'
    );
  }
  function tickDemo() {
    if (!context) return;
    const { state: s, actor, persist } = context,
      o = demoData(s),
      user = actor(),
      prefs = o.preferences[user] || { reminders: 1, chat: 1 };
    if (!prefs.reminders) return;
    let changed = false;
    for (const b of [s.job, s.activeBookingBackup].filter(Boolean)) {
      if (!['accepted', 'waiting', 'near', 'handoff'].includes(b.status)) continue;
      if (b.customerId !== user && context.workerAccount(b.workerId) !== user) continue;
      const start = Date.parse(b.details.date + 'T' + b.details.time + ':00+07:00'),
        delta = start - Date.now(),
        stage =
          delta > 3600000 && delta <= 86400000
            ? '24h'
            : delta > 900000 && delta <= 3600000
              ? '1h'
              : delta >= 0 && delta <= 900000
                ? '15m'
                : b.status === 'accepted' && delta <= -900000 && delta > -86400000
                  ? 'overdue'
                  : null;
      if (!stage) continue;
      const key = user + ':' + b.id + ':' + stage;
      if (!o.notices.some((n) => n.id === key)) {
        o.notices.push({
          id: key,
          user,
          bookingId: b.id,
          kind: 'reminder_' + stage,
          title: b.details.event,
          at: Date.now(),
        });
        o.notices = o.notices.slice(-100);
        changed = true;
      }
    }
    if (changed) {
      persist();
      if (s.page === 'ops-notices' && !document.activeElement?.closest('.ops-form'))
        context.render();
    }
  }
  function mountDemo(c) {
    context = c;
    const { phone, state: s, actor, workerAccount } = c,
      o = demoData(s),
      user = actor(),
      l = s.lang,
      main = phone.querySelector('.q-main');
    if (!main) return;
    tickDemo();
    let html = '';
    if (['tracking', 'worker-job', 'handoff', 'chat', 'jobs'].includes(s.page) && s.job) {
      const b = s.job;
      if ([b.customerId, workerAccount(b.workerId)].includes(user)) {
        const start = Date.parse(b.details.date + 'T' + b.details.time + ':00+07:00'),
          partner = workerAccount(b.workerId) === user,
          end = start + Number(b.details.hours || 2) * 3600000;
        html += issueMarkup(
          {
            booking: { ...b, status: b.status === 'done' ? 'completed' : b.status },
            operations: {
              canReportNoShow: Date.now() >= (partner ? end : start) + 900000,
              issues: o.issues.filter((i) => i.bookingId === b.id),
            },
          },
          l,
          true,
        );
        html += safetyMarkup(
          {
            id: partner ? b.customerId : workerAccount(b.workerId),
            bookingId: b.id,
            blocked: o.blocks.some(
              (r) =>
                r.owner === user &&
                r.target === (partner ? b.customerId : workerAccount(b.workerId)),
            ),
          },
          l,
          true,
        );
      }
    }
    if (['profile', 'customer-profile'].includes(s.page)) {
      const target = s.page === 'profile' ? workerAccount(s.person) : s.selectedAccount;
      if (target !== user)
        html += safetyMarkup(
          {
            id: target,
            blocked: o.blocks.some((b) => b.owner === user && b.target === target),
            pairBlocked: o.blocks.some(
              (b) =>
                (b.owner === user && b.target === target) ||
                (b.target === user && b.owner === target),
            ),
          },
          l,
          true,
        );
    }
    if (s.page === 'account') {
      html +=
        prefsMarkup(o.preferences[user], l, true) +
        `<details class="ops-card"><summary>${t('blocked', l)}</summary>${
          o.blocks
            .filter((b) => b.owner === user)
            .map((b) =>
              form(
                'community-user-block',
                '<input name="targetId" type="hidden" value="' +
                  esc(b.target) +
                  '"><input name="enabled" type="hidden" value="false"><p>' +
                  esc(s.users.find((u) => u.id === b.target)?.name || b.target) +
                  '</p>' +
                  button('unblock', l),
                true,
              ),
            )
            .join('') || '<p>' + t('empty', l) + '</p>'
        }</details><section class="ops-card"><h3>🔔 ${t('recent', l)}</h3>${
          o.notices
            .filter((n) => n.user === user)
            .slice(-10)
            .reverse()
            .map(
              (n) =>
                '<article><strong>' +
                t(n.kind, l) +
                '</strong><p>' +
                esc(n.title) +
                '</p></article>',
            )
            .join('') || '<p>' + t('empty', l) + '</p>'
        }</section>`;
    }
    if (html) {
      const node = document.createElement('div');
      node.dataset.opsDemoPanel = 'true';
      node.innerHTML = html;
      if (s.page === 'account' && main.querySelector('.q-profile'))
        main.querySelector('.q-profile').insertAdjacentElement('afterend', node);
      else main.append(node);
    }
  }
  document.addEventListener(
    'change',
    (e) => {
      if (!e.target.matches('.ops-form [name=kind]')) return;
      const field = e.target.closest('form').querySelector('[name=etaMinutes]');
      if (field) {
        field.disabled = e.target.value !== 'late';
        field.parentElement.hidden = field.disabled;
      }
    },
    true,
  );
  document.addEventListener(
    'submit',
    (e) => {
      const form = e.target;
      if (!form.matches('[data-demo-ops]')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const { state: s, actor, workerAccount, render, persist } = context,
        user = actor(),
        o = demoData(s),
        d = Object.fromEntries(new FormData(form)),
        kind = form.dataset.demoOps,
        status = form.querySelector('[data-ops-status]');
      try {
        if (kind === 'ops-preferences')
          o.preferences[user] = { reminders: d.reminders === 'on', chat: d.chat === 'on' };
        if (kind === 'community-user-block') {
          if (d.enabled === 'true') {
            s.relationships = s.relationships.filter(
              (r) =>
                !(
                  (r.from === user && r.to === d.targetId) ||
                  (r.to === user && r.from === d.targetId)
                ),
            );
            if (!o.blocks.some((b) => b.owner === user && b.target === d.targetId))
              o.blocks.push({ owner: user, target: d.targetId });
          } else o.blocks = o.blocks.filter((b) => !(b.owner === user && b.target === d.targetId));
        }
        if (kind === 'community-user-report') {
          if (d.details.trim().length < 10) throw Error('OPERATIONS_INVALID');
          const report = {
            id: 'UR' + crypto.randomUUID(),
            from: user,
            target: d.targetId,
            jobId: d.bookingId,
            details: d.category + ' · ' + d.details,
            at: new Date().toISOString(),
          };
          o.reports.push(report);
          s.supportCases.push({ ...report, reason: 'other', status: 'open', replacement: false });
        }
        if (kind === 'ops-issue') {
          const b = s.job;
          if (
            !b ||
            !['accepted', 'waiting', 'near', 'handoff'].includes(b.status) ||
            ![b.customerId, workerAccount(b.workerId)].includes(user)
          )
            throw Error('failed');
          if (d.details.trim().length < 10 || !d.confirmed) throw Error('OPERATIONS_INVALID');
          const start = Date.parse(b.details.date + 'T' + b.details.time + ':00+07:00'),
            partner = user === workerAccount(b.workerId),
            noShowAfter =
              (partner ? start + Number(b.details.hours || 2) * 3600000 : start) + 900000;
          if (d.kind === 'no_show' && Date.now() < noShowAfter) throw Error('NO_SHOW_TOO_EARLY');
          const early =
              d.kind === 'cancel' && b.status === 'accepted' && start - Date.now() >= 86400000,
            review = d.kind !== 'late' && !early;
          if (
            d.kind === 'late' &&
            (!Number.isInteger(Number(d.etaMinutes)) || d.etaMinutes < 1 || d.etaMinutes > 240)
          )
            throw Error('OPERATIONS_INVALID');
          const issue = {
            id: 'BI' + crypto.randomUUID(),
            bookingId: b.id,
            author_id: user,
            kind: d.kind,
            reason: d.reason,
            details: d.details,
            eta_minutes: d.kind === 'late' ? Number(d.etaMinutes) : null,
            status: review ? 'under_review' : early ? 'cancelled' : 'notified',
            created_at: Date.now(),
          };
          o.issues.push(issue);
          if (review) {
            s.supportCases.push({
              id: issue.id,
              jobId: b.id,
              from: user,
              reason: 'other',
              details: d.details,
              status: 'open',
              replacement: false,
              at: new Date().toISOString(),
            });
            b.status = 'disputed';
          }
          if (early) b.status = 'cancelled';
          if (b.status === 'disputed' || b.status === 'cancelled')
            b.demoGeo = { sharing: false, sample: true, phase: b.demoGeo?.phase || 'not_departed' };
          for (const recipient of [b.customerId, workerAccount(b.workerId)])
            o.notices.push({
              id: crypto.randomUUID(),
              user: recipient,
              bookingId: b.id,
              kind: d.kind === 'late' ? 'delay_reported' : 'issue_submitted',
              title: b.details.event,
              at: Date.now(),
            });
        }
        s.toast = t(kind === 'community-user-report' ? 'reported' : 'saved', s.lang);
        persist();
        render();
      } catch (error) {
        status.textContent = t(error.message, s.lang);
      }
    },
    true,
  );
  document.addEventListener(
    'click',
    (e) => {
      if (!context) return;
      const a = e.target.closest('[data-action]')?.dataset.action;
      if (!a) return;
      const [kind, arg] = a.split(':');
      if (kind === 'notifications') {
        e.preventDefault();
        e.stopImmediatePropagation();
        context.state.page = 'ops-notices';
        context.render();
        context.persist();
        return;
      }
      if (
        ![
          'hire',
          'rebook',
          'book-listing',
          'apply-demand',
          'send-proposal',
          'choose-proposal',
          'follow-account',
          'favorite-account',
          'follow-worker',
          'favorite',
        ].includes(kind)
      )
        return;
      const { state: s, actor, workerAccount } = context,
        o = demoData(s),
        user = actor();
      let target = workerAccount(s.person);
      if (kind === 'follow-account' || kind === 'favorite-account') target = arg;
      if (kind === 'follow-worker') target = workerAccount(Number(arg));
      if (kind === 'apply-demand' || kind === 'send-proposal') {
        const d = s.requests.find(
          (d) => d.id === (kind === 'apply-demand' ? arg : s.selectedDemand),
        );
        if (d) target = context.customerAccount(d);
      }
      if (kind === 'choose-proposal') {
        const p = s.proposals.find((p) => p.id === arg);
        if (p) target = workerAccount(p.worker);
      }
      if (kind === 'rebook') {
        const b = s.bookingHistory.find((b) => b.id === arg);
        if (b) target = workerAccount(b.workerId);
      }
      if (kind === 'book-listing') {
        const p = s.listings.find((p) => p.id === arg);
        if (p) target = workerAccount(p.worker);
      }
      if (
        o.blocks.some(
          (b) =>
            (b.owner === user && b.target === target) || (b.target === user && b.owner === target),
        )
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        s.toast = t('USER_BLOCKED', s.lang);
        context.render();
      }
    },
    true,
  );
  setInterval(tickDemo, 30000);
  window.WinwinOperationsUI = {
    labels,
    t,
    issueMarkup,
    safetyMarkup,
    prefsMarkup,
    mountDemo,
    isBlocked,
    demoNotices,
  };
})();
