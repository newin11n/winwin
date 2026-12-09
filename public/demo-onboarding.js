(() => {
  const copy = {
    title: ['เปิดโหมดผู้รับงาน', 'Set up partner mode', '设置接单模式'],
    sub: [
      'บัญชีเดียว สองบทบาท · ข้อมูลทั้งหมดในกล่องนี้เป็นตัวอย่าง',
      'One account, two roles · fictional data only',
      '一个账户，两种角色 · 本框中均为示例数据',
    ],
    phone: ['ยืนยันเบอร์มือถือ', 'Verify phone number', '验证手机号'],
    email: ['ยืนยันอีเมล', 'Verify email', '验证邮箱'],
    identity: ['บัตรประชาชนและภาพใบหน้า', 'Identity document and selfie', '身份证件及自拍'],
    bank: [
      'บัญชีรับเงินชื่อตรงกับบัตร',
      'Payout account matches identity name',
      '收款账户户名须与证件一致',
    ],
    profile: [
      'รายละเอียดและข้อตกลงผู้รับงาน',
      'Partner details and service rules',
      '接单资料与服务规则',
    ],
    complete: ['ยืนยันแล้ว', 'Verified', '已验证'],
    pending: ['ยังไม่ครบ', 'Incomplete', '未完成'],
    next: ['ทดลองขั้นตอนนี้', 'Try this step', '体验此步骤'],
    legal: ['ชื่อที่ผ่านการตรวจในตัวอย่าง', 'Fictional verified name', '示例核验姓名'],
    account: ['เลขบัญชีสมมติ', 'Fictional account number', '虚构账号'],
    owner: ['ชื่อเจ้าของบัญชี', 'Account holder name', '账户户名'],
    submit: ['จำลองส่งตรวจบัญชี', 'Simulate account verification', '模拟账户核验'],
    mismatch: [
      'ชื่อไม่ตรงกับบัตรตัวอย่าง ยังรับงานไม่ได้',
      'Name does not match the fictional identity. Work remains blocked.',
      '姓名与示例证件不符，仍不能接单。',
    ],
    unready: [
      'ยังไม่เปิดรับงาน กรุณาทำรายการให้ครบ',
      'Work is locked until all steps are complete.',
      '完成全部步骤后方可接单。',
    ],
    ready: ['พร้อมเปิดโหมดผู้รับงานในตัวอย่าง', 'Ready for partner mode in demo', '可开启示例接单模式'],
    enable: ['เปิดโหมดผู้รับงานตัวอย่าง', 'Enable demo partner mode', '开启示例接单模式'],
    notice: [
      'เป็นการจำลอง ไม่ได้ตรวจธนาคาร ไม่ได้ส่ง SMS และไม่อนุมัติบัญชีจริง',
      'Simulation only: no bank check, SMS or real account approval.',
      '仅模拟：不核验银行、不发送短信、不批准真实账户。',
    ],
    instructions: [
      'ข้อมูลรับงาน: คอนเสิร์ตและฟุตบอล · กรุงเทพฯ/นนทบุรี · ไทย/อังกฤษ · รับทราบการมาตามนัด อัปเดตคิว และชำระเงินในแอป',
      'Sample profile: concert/sports queues · Bangkok/Nonthaburi · Thai/English · attendance, queue updates and in-app payment rules acknowledged',
      '示例资料：演唱会及体育排队 · 曼谷/暖武里 · 泰语/英语 · 知悉守时、更新排队及应用内支付规则',
    ],
    bind: ['จำลองยืนยันเบอร์ด้วย OTP', 'Simulate phone OTP', '模拟手机号验证'],
    checkId: ['จำลองตรวจบัตรและใบหน้า', 'Simulate document and selfie checks', '模拟证件及自拍核验'],
    save: ['ใช้โปรไฟล์ตัวอย่างนี้', 'Use this sample profile', '使用此示例资料'],
    privacy: [
      'ชื่อจริงและข้อมูลธนาคารไม่แสดงบนโปรไฟล์สาธารณะ',
      'Legal name and bank details are not shown on public profiles.',
      '真实姓名及银行资料不会显示在公开资料中。',
    ],
  };
  copy.proof = [
    'ยืนยันเบอร์มือถือ อีเมล ตัวตน และบัญชีรับเงินแล้วในตัวอย่าง',
    'Phone, email, identity and payout verified in demo',
    '示例中已验证手机号、邮箱、身份及收款账户',
  ];
  let ctx;
  const text = (k) => copy[k][{ th: 0, en: 1, zh: 2 }[ctx.state.lang] ?? 0];
  const esc = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  function record() {
    ctx.state.demoChecks ||= {};
    return (ctx.state.demoChecks[ctx.actor()] ||= {
      phone: false,
      email: false,
      identity: false,
      bank: false,
      profile: false,
      legalName: 'ผู้ใช้งาน ตัวอย่าง',
    });
  }
  const ready = (r) => r.phone && r.email && r.identity && r.bank && r.profile;
  const button = (key, action) =>
    `<button type="button" class="q-button q-outline" data-onboard-action="${action}">${text(key)}</button>`;
  function markup() {
    const r = record();
    return `<section class="gx-card wo-card" aria-label="${text('title')}"><span class="wo-label">DEMO · PARTNER CHECKS</span><h2>${text('title')}</h2><p class="gx-note">${text('sub')}</p><div class="wo-checklist">${[
      ['phone', 'phone'],
      ['email', 'email'],
      ['identity', 'identity'],
      ['bank', 'bank'],
      ['profile', 'profile'],
    ]
      .map(
        ([key, label], i) =>
          `<div class="wo-step"><b>${r[key] ? '✓' : i + 1}</b><div><strong>${text(label)}</strong><small>${text(r[key] ? 'complete' : 'pending')}</small>${r[key] || key === 'bank' ? '' : button('next', key)}</div></div>`,
      )
      .join(
        '',
      )}</div>${r.identity ? `<div class="wo-bank"><label>${text('legal')}<input readonly value="${esc(r.legalName)}"></label><label>${text('account')}<input readonly value="0000001234"></label><label>${text('owner')}<input data-demo-bank-name value="${esc(r.legalName)}" maxlength="100" autocomplete="off"></label>${button('submit', 'bank')}${r.bankError ? '<p class="wo-error">' + text('mismatch') + '</p>' : ''}</div>` : ''}<p class="gx-note">${text('instructions')}</p>${!r.profile ? button('save', 'profile') : ''}<p class="wo-result">${text(ready(r) ? 'ready' : 'unready')}</p>${ready(r) ? button('enable', 'enable') : ''}<p class="gx-note">${text('notice')}</p><p class="gx-note">${text('privacy')}</p></section>`;
  }
  function handle(e) {
    const normal = e.target.closest('[data-action]')?.dataset.action,
      custom = e.target.closest('[data-onboard-action]')?.dataset.onboardAction;
    if (!normal && !custom) return;
    const r = record();
    if (normal) {
      const kind = normal.split(':')[0];
      if (
        ((!r.phone || !r.email) &&
          [
            'hire',
            'review-request',
            'new-demand',
            'create-post',
            'book-listing',
            'send',
            'send-proposal',
          ].includes(kind)) ||
        (((kind === 'role' && ctx.state.role === 'client') ||
          (ctx.state.role === 'worker' &&
            [
              'accept',
              'apply-demand',
              'send-proposal',
              'new-listing',
              'save-listing',
              'toggle-listing',
              'create-post',
            ].includes(kind))) &&
          !ready(r))
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        ctx.state.page = 'account';
        ctx.render();
      }
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (custom === 'phone') r.phone = true;
    if (custom === 'email') r.email = true;
    if (custom === 'identity' && r.phone) r.identity = true;
    if (custom === 'profile') r.profile = true;
    if (custom === 'bank' && r.phone && r.identity) {
      const value = ctx.phone.querySelector('[data-demo-bank-name]')?.value || '';
      r.bank = value.replace(/\s/g, '') === r.legalName.replace(/\s/g, '');
      r.bankError = !r.bank;
    }
    if (custom === 'enable' && ready(r)) {
      ctx.ensureWorker();
      ctx.state.role = 'worker';
      ctx.state.page = 'home';
    }
    ctx.persist();
    ctx.render();
  }
  function mount(value) {
    ctx = value;
    const r = record();
    if (!ctx.phone.dataset.onboardBound) {
      ctx.phone.dataset.onboardBound = '1';
      ctx.phone.addEventListener('click', handle, true);
    }
    if (ctx.state.page === 'account') {
      const main = ctx.phone.querySelector('.q-main');
      if (!main) return;
      const panel = document.createElement('div');
      panel.innerHTML = markup();
      const anchor = main.querySelector('.q-top');
      if (anchor) anchor.insertAdjacentElement('afterend', panel);
      else main.prepend(panel);
    }
    if (ctx.state.page === 'profile') {
      const id = ctx.state.users.find((u) => u.worker === ctx.state.person)?.id,
        proof = ctx.state.demoChecks?.[id];
      if (proof?.phone && proof.email && proof.identity && proof.bank) {
        const badge = document.createElement('p');
        badge.className = 'wo-result';
        badge.textContent = '✓ ' + text('proof');
        ctx.phone.querySelector('.q-profile')?.insertAdjacentElement('afterend', badge);
      }
    }
  }
  window.WinwinOnboarding = { mount };
})();
