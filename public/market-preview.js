(async () => {
  const ui = window.WinwinMarket,
    root = document.getElementById('app');
  let lang = 'th',
    role = 'client',
    phase = 'near',
    view = 'feed',
    error = '',
    previewReads = {};
  const starts = Date.now() + 3600000,
    post = {
      id: 'preview-post',
      title: 'ต่อคิวคอนเสิร์ต · ประตู A',
      category: 'concert',
      venue: 'ฮอลล์ตัวอย่าง · จุดนัดพบประตู A',
      city: 'กรุงเทพฯ',
      details:
        'เริ่มต่อคิวเวลา 10:00 น. โซนยืน 1 คน อัปเดตคิวทุก 30 นาที และนัดส่งต่อบริเวณประตู A\nตัวอย่างนี้สมมติว่าสถานที่อนุญาตให้ต่อคิวแทนและส่งต่อคิวได้',
      customer_name: 'แพรว · บัญชีตัวอย่าง',
      customer_id: 'sample-client',
      status: 'open',
      starts_at: starts,
      ends_at: starts + 10800000,
      budget_min: 30000,
      budget_max: 60000,
      mine: true,
    };
  const demoFees = window.WinwinDemoQuotes?.small || {
    policyVersion: 1,
    feeBps: 1500,
    vatBps: 700,
    vatStatus: 'registered',
    gross: 45000,
    feeGross: 6750,
    companyRevenue: 6308,
    feeVat: 442,
    workerBeforeWithholding: 38250,
    taxBreakdownStatus: 'projected',
    withholdingStatus: 'needs_review',
    paymentsEnabled: false,
  };
  const offers = [
    {
      fees: demoFees,
      id: 'sample-offer',
      worker_name: 'มินท์ · บัญชีตัวอย่าง',
      worker_id: 'sample-worker',
      amount: 45000,
      note: 'มีประสบการณ์ต่อคิวคอนเสิร์ต รอได้ถึง 13:00 น. และอัปเดตสถานะให้ทุก 30 นาที',
      status: 'pending',
      version: 1,
    },
  ];
  const tr = (th, en, zh) => ({ th, en, zh })[lang];
  const api = async (path, body) => {
    if (body !== undefined) {
      if (path.endsWith('/read')) {
        previewReads[role] = body.lastId;
        return { ok: true };
      }
      throw { code: 'preview' };
    }
    const p = { ...post, mine: role === 'client' };
    if (path.includes('/messages'))
      return {
        messages: [
          {
            id: 1,
            author_id: 'sample-client',
            kind: 'text',
            text: 'นัดรับคิวที่ประตู A ใช่ไหมครับ?',
            created_at: Date.now() - 120000,
          },
          {
            id: 2,
            author_id: 'sample-worker',
            kind: 'text',
            text: 'ใช่ครับ ตอนนี้เหลืออีกประมาณ 3 คิว เจอกันที่ป้ายทางเข้า A ได้เลย',
            created_at: Date.now() - 60000,
          },
        ],
        otherReadThrough: 2,
        unread: previewReads[role] >= 2 ? 0 : 1,
        hasOlder: false,
      };
    if (path.endsWith('/evidence'))
      return {
        evidence: [
          {
            id: 'sample-proof',
            author_id: 'sample-worker',
            category: 'arrival',
            caption: 'ภาพประกอบตัวอย่างจุดนัดพบประตู A ไม่ใช่ภาพหน้างานจริง',
            created_at: Date.now() - 300000,
          },
        ],
      };
    if (path.endsWith('/location') && phase === 'accepted')
      return { phase: 'not_departed', sharing: false, point: null };
    if (path.endsWith('/location'))
      return {
        phase: 'arrived',
        sharing: true,
        stale: false,
        point: { latitude: 13.7466, longitude: 100.5393, accuracy: 25, capturedAt: Date.now() },
        expiresAt: Date.now() + 1800000,
      };
    if (path.startsWith('market/availability?'))
      return {
        availability: [
          {
            id: 'sample-slot',
            worker_id: 'sample-worker',
            worker_name: 'Mint · demo',
            title: 'Concert queue · sample',
            category: 'concert',
            venue: p.venue,
            city: p.city,
            details: p.details,
            starts_at: starts,
            ends_at: starts + 10800000,
            amount: 45000,
            status: 'open',
            version: 1,
            mine: role === 'worker',
          },
        ],
      };
    if (path.startsWith('market/availability/'))
      return {
        availability: {
          id: 'sample-slot',
          worker_id: 'sample-worker',
          worker_name: 'Mint · demo',
          title: 'Concert queue · sample',
          category: 'concert',
          venue: p.venue,
          city: p.city,
          details: p.details,
          starts_at: starts,
          ends_at: starts + 10800000,
          amount: 45000,
          status: 'open',
          version: 1,
          mine: role === 'worker',
          available: true,
        },
        fees: demoFees,
      };
    if (path.startsWith('market/people'))
      return { people: [{ id: 'sample-worker', name: 'Mint · demo', workEligible: false }] };
    if (path.startsWith('market/profiles/'))
      return {
        user: { id: 'sample-worker', name: 'Mint · demo' },
        profile: {
          bio: 'Queue partner · fictional profile',
          areas: ['Bangkok'],
          languages: ['TH', 'EN'],
        },
        workEligible: false,
        stats: { count: 1, rating: 5 },
        followers: 1,
        following: false,
        favorite: false,
        reviews: [
          {
            id: 'sample-review',
            stars: 5,
            body: 'A fictional completed-job review',
            author_name: 'Demo client',
            created_at: starts,
          },
        ],
      };
    if (path === 'market/earnings') {
      const at =
        phase === 'completed' ? window.WinwinDemoQuotes?.payoutExample?.plannedPayoutAt : null;
      return {
        rows: [
          {
            id: 'sample-booking',
            title: p.title,
            status: phase,
            paymentStatus: 'not_collected',
            fees: demoFees,
            plannedPayoutAt: at,
          },
        ],
        projected: {
          pending: phase === 'completed' ? 0 : demoFees.workerBeforeWithholding,
          completed: phase === 'completed' ? demoFees.workerBeforeWithholding : 0,
          disputed: 0,
        },
        rounds: at
          ? [
              {
                plannedPayoutAt: at,
                projectedBeforeWithholding: demoFees.workerBeforeWithholding,
                count: 1,
              },
            ]
          : [],
        payable: null,
        paymentsEnabled: false,
      };
    }
    if (path === 'support')
      return {
        tickets: [{ id: 'sample-ticket', subject: 'Demo support request', status: 'open' }],
      };
    if (path.startsWith('market/posts?')) return { posts: [p] };
    if (path === 'market/mine')
      return {
        posts: role === 'client' ? [p] : [],
        offers:
          role === 'worker' ? offers.map((o) => ({ ...o, title: p.title, post_id: p.id })) : [],
        bookings: [
          { id: 'sample-booking', title: p.title, venue: p.venue, status: phase, amount: 45000 },
        ],
      };
    if (path.startsWith('market/posts/'))
      return { post: p, offers: role === 'client' ? offers : [], bookingId: null };
    if (path.startsWith('market/bookings/'))
      return {
        timing: {
          starts_at: p.starts_at,
          original_end: p.ends_at,
          extended_end: p.ends_at,
          base_amount: 45000,
          serverNow: Date.now(),
          serviceDeadline: p.ends_at,
          worker_confirmed_at: null,
          customer_confirmed_at: null,
          courtesy_at: null,
          checked_in_at: null,
          extensionAmount: 0,
          agreedTotal: 45000,
          extensions: [],
        },
        fees: demoFees,
        post: p,
        booking: {
          id: 'sample-booking',
          customer_id: 'sample-client',
          worker_id: 'sample-worker',
          status: phase,
          amount: 45000,
          role,
          version: 3,
        },
        participants: [
          { id: 'sample-client', name: 'แพรว · บัญชีตัวอย่าง' },
          { id: 'sample-worker', name: 'มินท์ · บัญชีตัวอย่าง' },
        ],
        events: [
          { kind: 'accepted', note: 'บันทึกข้อตกลงราคารวม 450 บาท', created_at: starts - 3600000 },
          { kind: 'waiting', note: 'ถึงประตู A และเริ่มต่อคิวแล้ว', created_at: starts },
          { kind: 'near', note: 'อีกประมาณ 3 คิว กรุณามาที่จุดนัดพบ', created_at: starts + 1800000 },
        ],
      };
    if (path === 'market/notices')
      return {
        notices: [
          { id: 'sample-notice', kind: 'offer', resource_id: p.id, created_at: starts - 3600000 },
        ],
      };
    return {};
  };
  function render() {
    const controls = `<div class="preview-bar"><strong>${tr('หน้าตัวอย่าง · ข้อมูลสมมติเท่านั้น', 'Screen preview · fictional data only', '界面预览 · 仅虚构数据')}</strong><p>${tr('ปุ่มยืนยันไม่สร้างงาน ไม่ส่ง OTP และไม่รับเงินจริง', 'Confirmation buttons do not create jobs, send OTP or charge money.', '确认按钮不会创建工作、发送验证码或收款。')}</p><div class="market-grid"><select id="preview-role" aria-label="${tr('บทบาทตัวอย่าง', 'Preview role', '示例角色')}"><option value="client" ${role === 'client' ? 'selected' : ''}>${tr('ลูกค้า', 'Customer', '客户')}</option><option value="worker" ${role === 'worker' ? 'selected' : ''}>${tr('ผู้รับงาน', 'Partner', '接单者')}</option></select><select id="preview-phase" aria-label="${tr('สถานะงานตัวอย่าง', 'Preview booking status', '示例工作状态')}">${['accepted', 'waiting', 'near', 'handoff', 'completed'].map((p) => `<option value="${p}" ${phase === p ? 'selected' : ''}>${{ accepted: tr('ตอบรับแล้ว', 'Accepted', '已接单'), waiting: tr('ต่อคิวอยู่', 'Queuing', '排队中'), near: tr('ใกล้ถึงคิว', 'Nearly ready', '即将轮到'), handoff: tr('ส่งต่อคิวแล้ว', 'Handed over', '已交接'), completed: tr('จบงานแล้ว', 'Completed', '已完成') }[p]}</option>`).join('')}</select></div><a href="/market">${tr('เปิดระบบที่เชื่อมบัญชีจริง →', 'Open the account-connected workflow →', '打开关联账户的工作流程 →')}</a></div>`;
    root.innerHTML = `<div class="shell"><aside class="story"><div class="brand"><span class="brand-art"><img src="/winwin-logo.jpg" alt="Winwin" width="1703" height="487" decoding="async"></span></div><h1>YOUR TIME.<br>YOUR <span>LIFE.</span></h1><p>QUEUE PARTNER</p></aside><section class="phone"><header class="app-header"><a class="brand" href="/market"><span class="brand-art"><img src="/winwin-logo.jpg" alt="Winwin" width="1703" height="487" decoding="async"></span></a><nav class="language"><button data-preview-lang="th">ไทย</button><button data-preview-lang="en">EN</button><button data-preview-lang="zh">中文</button></nav></header><div class="screen-content">${controls}${error ? '<p class="notice" role="alert">' + tr('นี่เป็นหน้าตัวอย่าง เปิดระบบจริงเพื่อบันทึกรายการ', 'This is a preview. Open the account-connected workflow to save changes.', '此为预览，请打开关联账户的流程以保存操作。') + '</p>' : ''}${ui.render({ lang, preview: true, user: { id: 'sample-' + role }, worker: { workEligible: true } })}<button class="secondary" data-preview-booking>${tr('ดูตัวอย่างการจอง', 'Preview booking', '预览预约')}</button></div></section></div>`;
    document.documentElement.lang = lang;
    const live = root.querySelector('#booking-live'),
      booking = ui.context();
    if (live && booking)
      window.WinwinLive.mount({
        el: live,
        api,
        data: booking,
        lang,
        userId: role === 'worker' ? 'sample-worker' : 'sample-client',
        preview: true,
        previewApi: true,
      });
    else window.WinwinLive.unmount();
  }
  if (new URLSearchParams(location.search).get('screen') === 'booking') {
    view = 'booking';
    await ui.load(api, 'booking', 'sample-booking');
  } else await ui.load(api);
  render();
  root.addEventListener('click', async (e) => {
    const language = e.target.closest('[data-preview-lang]');
    if (language) {
      lang = language.dataset.previewLang;
      render();
      return;
    }
    if (e.target.closest('[data-preview-booking]')) {
      view = 'booking';
      await ui.load(api, 'booking', 'sample-booking');
      error = '';
      render();
      return;
    }
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (!action) return;
    if (!action.startsWith('market:')) {
      location.assign(action === 'worker-onboarding' ? '/' : '/market');
      return;
    }
    try {
      await ui.click(action.slice(7), api);
      view = action.slice(7).split(':')[0];
      error = '';
    } catch {
      error = 'preview';
    }
    render();
  });
  root.addEventListener('submit', async (e) => {
    if (e.target.dataset.liveForm) return;
    e.preventDefault();
    const action = e.target.dataset.form;
    if (action === 'market:search') {
      await ui.submit('search', Object.fromEntries(new FormData(e.target)), api);
      error = '';
    } else error = 'preview';
    render();
  });
  root.addEventListener('change', async (e) => {
    if (e.target.id === 'preview-role') {
      role = e.target.value;
      await ui.load(
        api,
        view === 'booking' ? 'booking' : view === 'post' ? 'post' : 'feed',
        'sample-booking',
      );
      render();
    }
    if (e.target.id === 'preview-phase') {
      phase = e.target.value;
      view = 'booking';
      await ui.load(api, 'booking', 'sample-booking');
      render();
    }
  });
})();
