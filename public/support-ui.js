(async () => {
  const root = document.getElementById('support-app');
  if (!root) return;
  const query = new URLSearchParams(location.search),
    demo = location.pathname.startsWith('/demo/'),
    staff = query.get('staff') === '1';
  let lang = 'th',
    tickets = [],
    thread = null,
    selected = query.get('ticket') || '',
    error = '',
    busy = false,
    nonce = null;
  const drafts = new Map();
  const words = {
    LOGIN_REQUIRED: ['กรุณาเข้าสู่ระบบก่อนติดต่อ', 'Please sign in first', '请先登录'],
    PIN_REQUIRED: ['กรุณาปลดล็อกแอปด้วย PIN', 'Please unlock the app', '请先解锁应用'],
    ADMIN_FORBIDDEN: [
      'บัญชีนี้ไม่มีสิทธิ์ผู้ดูแล',
      'This account cannot access staff support',
      '此账户没有客服权限',
    ],
    title: ['ติดต่อผู้ดูแล', 'Contact support', '联系客服'],
    staffTitle: ['กล่องข้อความทีมช่วยเหลือ', 'Support team inbox', '客服消息箱'],
    intro: [
      'แจ้งปัญหาและคุยกับทีมดูแลผ่านเรื่องเดียวกัน ติดตามคำตอบและสถานะได้ที่นี่',
      'Report an issue and follow the conversation and status here.',
      '在同一工单中报告问题、与客服沟通并跟踪状态。',
    ],
    demo: [
      'โหมดตัวอย่าง · ไม่มีเจ้าหน้าที่จริงกำลังตอบ ข้อความแยกจากระบบจริง สลับไปจำลองแอดมินเพื่อลองตอบได้',
      'Demo only: no live staff. Messages are isolated from real support. Switch to simulated staff to reply.',
      '仅示例：没有真人客服在线回复，消息与实际系统分离。可切换模拟客服尝试回复。',
    ],
    new: ['แจ้งปัญหาใหม่', 'New issue', '新问题'],
    subject: ['หัวข้อปัญหา', 'Subject', '问题主题'],
    details: [
      'อธิบายปัญหา (อย่างน้อย 10 ตัวอักษร)',
      'Describe the issue (at least 10 characters)',
      '描述问题（至少10个字符）',
    ],
    booking: ['เลขงานที่เกี่ยวข้อง (ถ้ามี)', 'Booking reference (optional)', '相关订单编号（选填）'],
    create: ['ส่งเรื่องให้ทีมดูแล', 'Submit to support', '提交客服'],
    list: ['เรื่องที่แจ้ง / ประวัติ', 'Issues / history', '工单 / 历史'],
    empty: [
      'เลือกเรื่องจากรายการ หรือแจ้งปัญหาใหม่',
      'Select an issue or create a new one.',
      '请选择工单或提交新问题。',
    ],
    message: ['ข้อความถึงผู้ดูแล', 'Message to support', '发给客服的消息'],
    staffMessage: ['คำตอบที่ผู้ใช้จะเห็น', 'Reply visible to the user', '用户可见的回复'],
    hint: [
      'ไม่ต้องส่งรหัสผ่านหรือรหัส OTP ในข้อความ',
      'Do not include passwords or OTP codes.',
      '请勿在消息中填写密码或验证码。',
    ],
    send: ['ส่งข้อความ', 'Send message', '发送消息'],
    customer: ['ผู้ใช้', 'User', '用户'],
    team: ['ทีมช่วยเหลือ', 'Support team', '客服团队'],
    open: ['รอรับเรื่อง', 'Open', '待受理'],
    in_progress: ['กำลังดูแล', 'In progress', '处理中'],
    resolved: ['ปิดเรื่องแล้ว', 'Resolved', '已解决'],
    reopen: [
      'เปิดเรื่องนี้อีกครั้งพร้อมส่งข้อความ',
      'Reopen this issue with my message',
      '发送消息并重新打开此工单',
    ],
    refresh: ['อัปเดตล่าสุด', 'Refresh', '刷新'],
    older: ['ข้อความก่อนหน้า', 'Earlier messages', '更早消息'],
    read: ['ทำเครื่องหมายอ่านแล้ว', 'Mark as read', '标记已读'],
    back: ['กลับไปหน้าแอป', 'Back to app', '返回应用'],
    admin: ['กลับหลังบ้าน', 'Back to admin', '返回后台'],
    login: [
      'เข้าสู่ระบบ / ปลดล็อกก่อนติดต่อ',
      'Log in / unlock to contact support',
      '登录或解锁后联系客服',
    ],
    publicNote: ['ผลดำเนินการจากทีมดูแล', 'Staff decision', '客服处理结果'],
    switchStaff: ['จำลองแอดมินตอบกลับ', 'Simulate staff reply', '模拟客服回复'],
    switchUser: ['กลับไปจำลองผู้ใช้', 'Simulate user view', '模拟用户视图'],
    SUPPORT_RESOLVED: [
      'เรื่องนี้ปิดแล้ว เลือกเปิดเรื่องอีกครั้งก่อนส่งข้อความ',
      'This issue is resolved. Select reopen before sending.',
      '工单已关闭，请先勾选重新打开。',
    ],
    SUPPORT_INVALID: [
      'ตรวจข้อความและช่องที่จำเป็นให้ครบ',
      'Check your message and required fields.',
      '请检查消息及必填字段。',
    ],
    SUPPORT_NOT_FOUND: [
      'ไม่พบเรื่องนี้หรือคุณไม่มีสิทธิ์เปิด',
      'Issue not found or access unavailable.',
      '找不到工单或无权访问。',
    ],
    failed: [
      'ทำรายการไม่สำเร็จ ลองอัปเดตหรือล็อกอินใหม่',
      'Could not complete. Refresh or sign in again.',
      '操作失败，请刷新或重新登录。',
    ],
    reauth: [
      'กรุณายืนยันตัวตนอีกครั้งที่หน้าบัญชีก่อนส่งคำตอบ',
      'Reauthenticate in your account before replying.',
      '回复前请在账户页重新验证身份。',
    ],
  };
  const t = (k) => (words[k] || [k, k, k])[{ th: 0, en: 1, zh: 2 }[lang]],
    esc = (v) =>
      String(v ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
      ),
    date = (v) =>
      new Date(v).toLocaleString({ th: 'th-TH', en: 'en-GB', zh: 'zh-CN' }[lang], {
        timeZone: 'Asia/Bangkok',
        dateStyle: 'medium',
        timeStyle: 'short',
      });
  async function api(path, body) {
    const response = await fetch('/api/' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Winwin-Request': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const d = await response.json();
    if (!response.ok) throw { code: d.error };
    return d;
  }
  const base = () => (demo ? 'demo/support' : staff ? 'admin/support' : 'support'),
    route = (id = '') =>
      base() +
      (id ? '/' + encodeURIComponent(id) : '') +
      (demo ? '?staff=' + (staff ? '1' : '0') : '');
  async function loadList() {
    tickets = (await api(demo ? route() : staff ? 'admin/tickets' : 'support')).tickets || [];
  }
  async function loadThread(older = false) {
    if (!selected) return;
    const threadId = selected,
      first = thread?.messages[0]?.id,
      path = route(threadId) + (older && first ? (demo ? '&' : '?') + 'before=' + first : '');
    const d = await api(path);
    if (threadId !== selected) return;
    if (thread && thread.ticket.id === d.ticket.id) {
      const previousHasOlder = thread.hasOlder;
      const messages = new Map([...d.messages, ...thread.messages].map((m) => [m.id, m]));
      d.messages = [...messages.values()].sort((a, b) => a.id - b.id).slice(-500);
      if (!older) d.hasOlder = previousHasOlder;
    }
    thread = d;
  }
  function messagesHtml(messages) {
    return messages
      .map(
        (m) =>
          '<article class="support-message ' +
          (m.mine ? 'mine' : '') +
          '"><small>' +
          t(m.sender === 'staff' ? 'team' : 'customer') +
          '</small>' +
          esc(m.text) +
          '<time>' +
          date(m.createdAt) +
          '</time></article>',
      )
      .join('');
  }
  function saveDraft() {
    const field = root.querySelector('[name=message]');
    if (field && selected) drafts.set(field.dataset.draftTicket || selected, field.value);
  }
  function render() {
    const target = selected,
      oldScroll = root.querySelector('.support-messages')?.scrollTop || 0;
    saveDraft();
    root.innerHTML = `<div class="support-shell"><header class="support-header"><a href="${demo ? '/demo' : staff ? '/admin' : '/market'}" aria-label="Winwin" class="support-logo"><img src="/winwin-logo.jpg" alt="Winwin" width="1703" height="487"></a><select data-language aria-label="Language"><option value="th" ${lang === 'th' ? 'selected' : ''}>ไทย</option><option value="en" ${lang === 'en' ? 'selected' : ''}>English</option><option value="zh" ${lang === 'zh' ? 'selected' : ''}>中文</option></select></header><a class="support-link" href="${demo ? (staff ? '/demo/admin' : '/demo') : staff ? '/admin' : '/market'}">← ${t(staff ? 'admin' : 'back')}</a>${demo ? '<aside class="support-banner">' + t('demo') + '<br><a href="/demo/support?staff=' + (staff ? '0' : '1') + '">' + t(staff ? 'switchUser' : 'switchStaff') + '</a></aside>' : ''}<div class="support-error" role="status">${error ? t(error) : ''}</div>${['LOGIN_REQUIRED', 'PIN_REQUIRED', 'ADMIN_FORBIDDEN', 'restricted'].includes(error) ? '<a href="/">' + t('login') + '</a>' : ''}<div class="support-grid"><aside class="support-inbox"><section class="support-card"><h1>${t(staff ? 'staffTitle' : 'title')}</h1><p>${t('intro')}</p><div class="support-tools"><button data-refresh>${t('refresh')}</button></div>${!staff ? '<details><summary>' + t('new') + '</summary><form class="support-form" data-create><label>' + t('subject') + '<input name="subject" minlength="5" maxlength="120" required></label><label>' + t('details') + '<textarea name="details" minlength="10" maxlength="1500" required></textarea></label>' + (!demo ? '<label>' + t('booking') + '<input name="bookingId" maxlength="80"></label>' : '') + '<button ' + (busy ? 'disabled' : '') + '>' + t('create') + '</button></form></details>' : ''}</section><section class="support-card"><h2>${t('list')}</h2>${tickets.map((x) => '<button class="support-ticket ' + (x.id === selected ? 'active' : '') + '" data-ticket="' + esc(x.id) + '">' + esc(x.subject) + '<small>' + esc(x.id) + ' · ' + t(x.status) + (x.unread ? ' · ' + Number(x.unread) + ' ✉' : '') + '</small></button>').join('') || '<p>' + t('empty') + '</p>'}</section></aside><section class="support-thread">${thread ? `<section class="support-card"><span class="support-pill">${t(thread.ticket.status)}</span><h2>${esc(thread.ticket.subject)}</h2><small>${esc(thread.ticket.id)}</small><p class="support-pre">${esc(thread.ticket.details)}</p>${thread.ticket.publicNote ? '<p class="support-banner">' + t('publicNote') + ': ' + esc(thread.ticket.publicNote) + '</p>' : ''}<div class="support-tools">${thread.hasOlder ? '<button data-older>' + t('older') + '</button>' : ''}${!demo && thread.messages.length ? '<button data-read>' + t('read') + '</button>' : ''}</div><div class="support-messages" aria-live="polite">${messagesHtml(thread.messages)}</div><form class="support-form support-compose" data-message><label>${t(staff ? 'staffMessage' : 'message')}<textarea name="message" data-draft-ticket="${esc(target)}" maxlength="2000" required>${esc(drafts.get(target) || '')}</textarea></label><p class="support-note">${t('hint')}</p>${thread.ticket.status === 'resolved' ? '<label class="support-check"><input name="reopen" type="checkbox" required>' + t('reopen') + '</label>' : ''}<button ${busy ? 'disabled' : ''}>${t('send')}</button></form></section>` : '<section class="support-card support-empty">' + t('empty') + '</section>'}</section></div></div>`;
    const box = root.querySelector('.support-messages');
    if (box) box.scrollTop = oldScroll;
    document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang;
  }
  async function run(fn) {
    if (busy) return;
    saveDraft();
    busy = true;
    error = '';
    try {
      await fn();
    } catch (e) {
      error =
        e.code === 'REAUTH_REQUIRED'
          ? 'reauth'
          : words[e.code]
            ? e.code
            : ['LOGIN_REQUIRED', 'PIN_REQUIRED', 'ADMIN_FORBIDDEN'].includes(e.code)
              ? e.code
              : 'failed';
    } finally {
      busy = false;
      render();
    }
  }
  root.addEventListener('input', (e) => {
    if (e.target.name === 'message') {
      drafts.set(selected, e.target.value);
      nonce = null;
    }
  });
  root.addEventListener('change', (e) => {
    if (e.target.matches('[data-language]')) {
      saveDraft();
      lang = e.target.value;
      render();
    }
  });
  root.addEventListener('click', (e) => {
    const ticket = e.target.closest('[data-ticket]');
    if (ticket)
      run(async () => {
        saveDraft();
        selected = ticket.dataset.ticket;
        thread = null;
        nonce = null;
        await loadThread();
      });
    if (e.target.closest('[data-refresh]'))
      run(async () => {
        await loadList();
        await loadThread();
      });
    if (e.target.closest('[data-older]')) run(() => loadThread(true));
    if (e.target.closest('[data-read]'))
      run(async () => {
        await api(base() + '/' + encodeURIComponent(selected) + '/read', {
          lastId: thread.messages.at(-1).id,
        });
        await loadList();
      });
  });
  root.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    if (e.target.matches('[data-create]'))
      run(async () => {
        const r = await api(demo ? route() : 'support', {
          subject: d.subject,
          details: d.details,
          bookingId: d.bookingId || undefined,
        });
        selected = r.id;
        thread = null;
        await loadList();
        await loadThread();
      });
    if (e.target.matches('[data-message]'))
      run(async () => {
        nonce ||= crypto.randomUUID();
        await api(route(selected), { text: d.message, nonce, reopen: d.reopen === 'on' });
        drafts.set(selected, '');
        const field = root.querySelector('[name=message]');
        if (field) field.value = '';
        nonce = null;
        await loadList();
        await loadThread();
      });
  });
  await run(async () => {
    if (!demo) {
      if (staff) await api('admin/me');
      else {
        const me = await api('auth/me');
        if (!me.user) throw { code: me.locked ? 'PIN_REQUIRED' : 'LOGIN_REQUIRED' };
      }
    }
    await loadList();
    if (selected) await loadThread();
  });
  setInterval(async () => {
    if (document.hidden || busy) return;
    try {
      const prior = JSON.stringify([tickets, thread]),
        id = selected;
      await loadList();
      await loadThread();
      if (busy || id !== selected || prior === JSON.stringify([tickets, thread])) return;
      const editing =
        root.querySelector('input:focus,textarea:focus,select:focus') ||
        root.querySelector('[data-create] input')?.value ||
        root.querySelector('[data-create] textarea')?.value ||
        root.querySelector('[name=message]')?.value;
      if (editing) {
        const box = root.querySelector('.support-messages');
        if (box && thread) {
          const bottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40,
            top = box.scrollTop;
          box.innerHTML = messagesHtml(thread.messages);
          box.scrollTop = bottom ? box.scrollHeight : top;
        }
        return;
      }
      render();
    } catch {}
  }, 5000);
})();
