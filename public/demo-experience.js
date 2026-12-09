(() => {
  'use strict';
  const labels = {
    location: ['ตำแหน่งและการเดินทาง', 'Location & journey', '位置与行程'],
    not_departed: ['รับงานแล้ว · ยังไม่เริ่มเดินทาง', 'Accepted · not traveling yet', '已接单 · 尚未出发'],
    traveling: ['กำลังเดินทาง', 'On the way', '正在前往'],
    arrived: ['ผู้รับงานแจ้งว่าถึงหน้างานแล้ว', 'Partner reports arrival', '接单者已报告到达'],
    shareOn: ['เปิดแชร์ตำแหน่งตัวอย่าง', 'Share sample location', '共享示例位置'],
    shareOff: ['หยุดแชร์ตำแหน่ง', 'Stop sharing location', '停止共享位置'],
    startTravel: ['เริ่มเดินทาง', 'Start journey', '开始行程'],
    markArrived: ['แจ้งถึงหน้างาน', 'Report arrival', '报告到达'],
    private: ['ยังไม่แชร์ตำแหน่งผู้รับงาน', 'Partner location is private', '接单者位置未共享'],
    privateHint: [
      'รับงานล่วงหน้าได้โดยไม่เปิด GPS ผู้รับงานเลือกเปิดเมื่อเริ่มเดินทางหรือถึงหน้างาน',
      'Accept advance bookings without GPS. Partners choose when to share after departure or arrival.',
      '提前接单不会开启 GPS。接单者可在出发或到达后选择共享。',
    ],
    active: ['กำลังแชร์ · ข้อมูลตัวอย่าง', 'Sharing · sample data', '正在共享 · 示例数据'],
    stale: [
      'ตำแหน่งเก่า · อย่าใช้แทนตำแหน่งปัจจุบัน',
      'Old location · not a current position',
      '旧位置 · 非当前位置',
    ],
    updated: ['อัปเดตล่าสุด', 'Last updated', '最近更新'],
    accuracy: ['ความคลาดเคลื่อนประมาณ', 'Approximate accuracy', '大约精度'],
    meters: ['เมตร', 'm', '米'],
    distance: [
      'ระยะห่างจากจุดนัดพบโดยประมาณ',
      'Approximate distance to meeting point',
      '距约定地点的大约距离',
    ],
    meeting: ['จุดนัดพบ', 'Meeting point', '约定地点'],
    partner: ['ผู้รับงาน', 'Queue partner', '接单者'],
    route: [
      'เปิด Google Maps ไปจุดนัดพบ',
      'Open meeting point in Google Maps',
      '在 Google Maps 打开约定地点',
    ],
    routePartner: [
      'เปิด Google Maps ไปตำแหน่งที่แชร์',
      'Open shared position in Google Maps',
      '在 Google Maps 打开共享位置',
    ],
    mapNote: [
      'แผนผังและพิกัดตัวอย่าง ไม่ใช่แผนที่นำทางจริง',
      'Sample diagram and coordinates, not a navigation map',
      '示例示意图及坐标，并非实际导航地图',
    ],
    current: ['ใช้ตำแหน่งปัจจุบันของฉัน', 'Use my current location', '使用我的当前位置'],
    local: [
      'GPS จากเครื่องนี้ · แสดงเฉพาะในเครื่อง',
      'Device GPS · visible only on this device',
      '设备 GPS · 仅在本机显示',
    ],
    localNote: [
      'โหมดตัวอย่างไม่ส่งพิกัดจริงไปฐานข้อมูลหรือบัญชีอื่น ตำแหน่งนี้จะหายเมื่อปิดหน้า',
      'The demo does not send real GPS to the database or other accounts. It is cleared when this page closes.',
      '示例模式不会将真实坐标发送至数据库或其他账户，关闭页面后清除。',
    ],
    clear: ['ลบตำแหน่งจากหน้าจอ', 'Clear position from screen', '清除屏幕上的位置'],
    askTitle: [
      'อนุญาตใช้ตำแหน่งปัจจุบันของคุณ?',
      'Allow your current location?',
      '允许使用你的当前位置？',
    ],
    askBody: [
      'เมื่อกดอนุญาต เบราว์เซอร์อาจถามสิทธิ์อีกครั้ง เราจะขอตำแหน่งหนึ่งครั้งเพื่อแสดงบนหน้าจอนี้ ไม่เปิดการติดตามอัตโนมัติ',
      'After you continue, your browser may ask for permission. We request one position for this screen; automatic tracking is not started.',
      '继续后浏览器可能再次询问权限。仅请求一次位置用于当前页面，不会自动开启跟踪。',
    ],
    allow: ['อนุญาตและใช้ตำแหน่ง', 'Allow and use location', '允许并使用位置'],
    cancel: ['ยกเลิก', 'Cancel', '取消'],
    shareTitle: ['เปิดแชร์ตำแหน่งในงานนี้?', 'Share location for this job?', '为此任务共享位置？'],
    shareBody: [
      'ตัวอย่างนี้จะแสดงพิกัดสมมติให้ผู้ว่าจ้างเห็น ไม่อ่าน GPS จริง แชร์ได้ 30 นาทีและหยุดได้ทุกเมื่อ การรับงานไม่ได้เปิดแชร์อัตโนมัติ',
      'This demo shares fictional coordinates with the customer view and does not read GPS. Sharing expires after 30 minutes and can be stopped anytime. Accepting does not enable it.',
      '此示例仅向客户视图共享虚构坐标，不读取 GPS。共享30分钟后到期，可随时停止；接单不会自动开启。',
    ],
    shareConfirm: ['เปิดแชร์พิกัดตัวอย่าง', 'Share fictional position', '共享虚构位置'],
    consent: [
      'ข้อมูลตัวอย่างเท่านั้น · ผู้รับงานเลือกเปิดเอง',
      'Demo only · enabled by the partner',
      '仅示例 · 由接单者主动开启',
    ],
    needTravel: [
      'เริ่มเดินทางหรือแจ้งถึงหน้างานก่อนเลือกเปิดแชร์',
      'Start your journey or report arrival before enabling sharing.',
      '请先开始行程或报告到达，再选择共享。',
    ],
    loading: ['กำลังขอตำแหน่ง…', 'Requesting location…', '正在获取位置…'],
    denied: [
      'ไม่ได้รับอนุญาตใช้ตำแหน่ง คุณยังกรอกที่อยู่หรือจุดนัดพบเองได้',
      'Location permission was denied. You can still enter an address or meeting point manually.',
      '位置权限未获批准，仍可手动填写地址或约定地点。',
    ],
    unavailable: [
      'หาตำแหน่งไม่ได้ ลองใหม่หรือกรอกจุดนัดพบเองได้',
      'Position unavailable. Try again or enter the meeting point manually.',
      '无法获取位置，请重试或手动填写约定地点。',
    ],
    timeout: [
      'ขอตำแหน่งนานเกินไป ลองใหม่ได้',
      'Location request timed out. You can retry.',
      '获取位置超时，可重试。',
    ],
    unsupported: [
      'อุปกรณ์นี้ยังใช้ GPS ไม่ได้ กรุณากรอกสถานที่เอง',
      'GPS is unavailable here. Enter the location manually.',
      '此设备无法使用 GPS，请手动填写地点。',
    ],
    expiry: [
      'หยุดอัตโนมัติเมื่อหมดเวลา จบงาน หรือเปลี่ยนสถานการณ์',
      'Stops on expiry, job completion or a scenario change',
      '到期、完成任务或切换场景时停止',
    ],
    mapsPrivacy: [
      'เมื่อเปิด Google Maps จะส่งเฉพาะจุดหมายที่เลือกไปยัง Google',
      'Opening Google Maps sends the selected destination to Google',
      '打开 Google Maps 会将所选目的地发送给 Google',
    ],
    done: [
      'งานนี้สิ้นสุดแล้ว · หยุดแชร์ตำแหน่ง',
      'Job ended · location sharing stopped',
      '任务已结束 · 已停止共享位置',
    ],
    approxArea: ['บริเวณจุดนัดพบของงาน', 'Around the job meeting area', '任务约定地点周边'],
    selfReported: [
      'สถานะถึงงานเป็นการแจ้งของผู้รับงาน ไม่ใช่การยืนยันจาก GPS',
      'Arrival is reported by the partner, not certified by GPS',
      '到达状态由接单者报告，并非 GPS 认证',
    ],
  };
  let ctx = null,
    lastContext = null,
    epoch = 0,
    localPoint = null,
    localMessage = '',
    pending = false,
    lastY = 0,
    down = 0,
    up = 0,
    hidden = false,
    lastRender = 0,
    expiryTimer = null,
    staleTimer = null;
  const escape = (value) =>
    String(value ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const text = (key) =>
    (Object.hasOwn(labels, key) ? labels[key] : ['—', '—', '—'])[
      { th: 0, en: 1, zh: 2 }[ctx?.state.lang] ?? 0
    ];
  const closed = (job) => !job || ['done', 'cancelled'].includes(job.status);
  const worker = () =>
    ctx?.state.role === 'worker' && ctx.workerAccount(ctx.state.job?.workerId) === ctx.actor();
  const ready = () => ['accepted', 'waiting', 'near', 'handoff'].includes(ctx?.state.job?.status);
  function distanceMeters(a, b) {
    const r = Math.PI / 180,
      dLat = (b.latitude - a.latitude) * r,
      dLon = (b.longitude - a.longitude) * r;
    const n =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(a.latitude * r) * Math.cos(b.latitude * r) * Math.sin(dLon / 2) ** 2;
    return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(n), Math.sqrt(1 - n)));
  }
  function scrollDecision({
    delta,
    y,
    down: sumDown = 0,
    up: sumUp = 0,
    hidden: wasHidden = false,
  }) {
    if (y < 24) return { down: 0, up: 0, hidden: false };
    if (delta > 0) {
      sumDown += delta;
      sumUp = 0;
    } else if (delta < 0) {
      sumUp -= delta;
      sumDown = 0;
    }
    return {
      down: sumDown,
      up: sumUp,
      hidden: sumUp >= 5 ? false : sumDown >= 14 ? true : wasHidden,
    };
  }
  const action = (key, id, style = 'q-button q-outline') =>
    `<button type="button" class="${style}" data-geo-action="${id}">${text(key)}</button>`;
  const fresh = (geo) =>
    geo?.sharing &&
    geo.expiresAt > Date.now() &&
    geo.point &&
    [geo.point.latitude, geo.point.longitude, geo.point.accuracy, geo.updatedAt].every(
      Number.isFinite,
    ) &&
    Math.abs(geo.point.latitude) <= 90 &&
    Math.abs(geo.point.longitude) <= 180 &&
    geo.point.accuracy >= 0 &&
    geo.updatedAt <= Date.now() + 30000 &&
    Date.now() - geo.updatedAt < 120000;
  function meeting() {
    return (
      ctx.state.job?.meetingPoint || {
        latitude: 13.912,
        longitude: 100.548,
        label: ctx.state.job?.details?.place || text('meeting'),
      }
    );
  }
  function directions(point, label) {
    const url =
      'https://www.google.com/maps/dir/?api=1&destination=' +
      encodeURIComponent(point.latitude + ',' + point.longitude);
    return `<a class="q-button q-outline gx-map-link" href="${url}" target="_blank" rel="noopener noreferrer">${text(label)}</a>`;
  }
  function localMarkup() {
    return `<div class="gx-local"><div class="gx-actions">${action('current', 'current')}${localPoint ? action('clear', 'clear', 'q-button q-soft') : ''}</div>${localMessage ? `<p class="gx-note" role="status">${text(localMessage)}</p>` : ''}${localPoint ? `<div class="gx-local-result"><strong>${text('local')}</strong><p>${localPoint.latitude.toFixed(5)}, ${localPoint.longitude.toFixed(5)} · ${text('accuracy')} ${Math.round(localPoint.accuracy)} ${text('meters')}</p><p>${text('localNote')}</p></div>` : ''}</div>`;
  }
  function panelMarkup() {
    const job = ctx.state.job,
      g = job?.demoGeo,
      phase = g?.phase || 'not_departed',
      ended = closed(job),
      isFresh = !ended && fresh(g),
      point = isFresh ? g.point : null,
      m = meeting();
    return `<section class="gx-card" aria-label="${text('location')}"><div class="gx-title"><span class="gx-badge">GPS</span><h3>${text('location')}</h3></div><p class="gx-event">${escape(job.details.event)}</p><strong class="gx-phase">${text(ended ? 'done' : phase)}</strong><p class="gx-note">${text('selfReported')}</p>${!ended && worker() && ready() ? `<div class="gx-actions">${action('startTravel', 'travel')}${action('markArrived', 'arrive')}</div>` : ''}<div class="gx-share-state ${isFresh ? 'gx-active' : ''}"><span class="gx-dot"></span><strong>${text(ended ? 'private' : g?.sharing ? (isFresh ? 'active' : 'stale') : 'private')}</strong></div>${!g?.sharing && !ended ? `<p class="gx-note">${text('privateHint')}</p>` : ''}${point ? `<div class="gx-schematic" role="img" aria-label="${text('mapNote')}"><div class="gx-road gx-road-a"></div><div class="gx-road gx-road-b"></div><span class="gx-map-tag">${text('mapNote')}</span><span class="gx-pin gx-pin-meet">●<small>${text('meeting')}</small></span><span class="gx-pin gx-pin-worker ${phase === 'arrived' ? 'gx-near' : ''}">●<small>${text('partner')}</small></span></div><div class="gx-location-row"><span>${text('approxArea')}</span><strong>${escape(m.label || job.details.place)}</strong></div><p class="gx-note">${text('distance')} ${distanceMeters(point, m)} ${text('meters')} · ${text('accuracy')} ±${Math.round(point.accuracy)} ${text('meters')}</p><p class="gx-note">${text('updated')} ${new Date(g.updatedAt).toLocaleTimeString(ctx.state.lang === 'th' ? 'th-TH' : ctx.state.lang === 'zh' ? 'zh-CN' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}</p>` : ''}${!ended && worker() ? `<div class="gx-actions">${g?.sharing ? action('shareOff', 'stop', 'q-button') : action('shareOn', 'share', 'q-button')}</div><p class="gx-note">${text('expiry')}</p>` : ''}<div class="gx-actions">${directions(m, 'route')}${point ? directions(point, 'routePartner') : ''}</div><p class="gx-note">${text('mapsPrivacy')}</p>${localMarkup()}</section>`;
  }
  function updatePanel() {
    if (!ctx) return;
    const full = ctx.phone.querySelector('[data-geo-panel]');
    if (full) full.innerHTML = panelMarkup();
    const field = ctx.phone.querySelector('[data-geo-field]');
    if (field) field.innerHTML = localMarkup();
  }
  function clearLocation() {
    epoch++;
    localPoint = null;
    pending = false;
    localMessage = '';
    updatePanel();
  }
  function currentPosition() {
    if (pending) return;
    if (!window.navigator?.geolocation) {
      localMessage = 'unsupported';
      updatePanel();
      return;
    }
    const requestEpoch = ++epoch;
    pending = true;
    localMessage = 'loading';
    updatePanel();
    window.navigator.geolocation.getCurrentPosition(
      (position) => {
        if (requestEpoch !== epoch) return;
        pending = false;
        const { latitude, longitude, accuracy } = position.coords;
        if (
          ![latitude, longitude, accuracy].every(Number.isFinite) ||
          Math.abs(latitude) > 90 ||
          Math.abs(longitude) > 180 ||
          accuracy < 0
        ) {
          localMessage = 'unavailable';
          updatePanel();
          return;
        }
        localPoint = { latitude, longitude, accuracy };
        localMessage = '';
        updatePanel();
      },
      (error) => {
        if (requestEpoch !== epoch) return;
        pending = false;
        localPoint = null;
        localMessage = error.code === 1 ? 'denied' : error.code === 3 ? 'timeout' : 'unavailable';
        updatePanel();
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }
  function consent(kind) {
    const dialog = document.createElement('dialog');
    dialog.className = 'gx-consent';
    dialog.setAttribute('aria-label', text(kind === 'share' ? 'shareTitle' : 'askTitle'));
    dialog.innerHTML = `<h3>${text(kind === 'share' ? 'shareTitle' : 'askTitle')}</h3><p>${text(kind === 'share' ? 'shareBody' : 'askBody')}</p>${kind === 'current' ? '<p>' + text('localNote') + '</p>' : ''}<div class="gx-actions"><button type="button" data-gx-confirm>${text(kind === 'share' ? 'shareConfirm' : 'allow')}</button><button type="button" data-gx-cancel>${text('cancel')}</button></div>`;
    ctx.phone.append(dialog);
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    dialog.querySelector('[data-gx-cancel]').addEventListener('click', () => dialog.close());
    dialog.querySelector('[data-gx-confirm]').addEventListener('click', () => {
      dialog.close();
      if (kind === 'current') currentPosition();
      else startSample();
    });
    dialog.showModal();
  }
  function startSample() {
    if (!worker() || !ready()) return;
    const g = ctx.state.job.demoGeo || {};
    if (!['traveling', 'arrived'].includes(g.phase)) {
      localMessage = 'needTravel';
      updatePanel();
      return;
    }
    const m = meeting(),
      now = Date.now();
    ctx.state.job.demoGeo = {
      phase: g.phase,
      sharing: true,
      sample: true,
      updatedAt: now,
      expiresAt: now + 1800000,
      point: {
        latitude: m.latitude - (g.phase === 'arrived' ? 0.0001 : 0.007),
        longitude: m.longitude - (g.phase === 'arrived' ? 0.0001 : 0.008),
        accuracy: 20,
      },
    };
    ctx.persist();
    ctx.render();
  }
  function changePhase(phase) {
    if (!worker() || !ready()) return;
    const g = ctx.state.job.demoGeo || {};
    ctx.state.job.demoGeo = { ...g, phase };
    if (g.sharing && g.expiresAt > Date.now()) startSample();
    else {
      ctx.persist();
      ctx.render();
    }
  }
  function handleClick(event) {
    const target = event.target.closest('[data-geo-action]');
    if (!target) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    switch (target.dataset.geoAction) {
      case 'current':
        consent('current');
        break;
      case 'clear':
        clearLocation();
        break;
      case 'travel':
        changePhase('traveling');
        break;
      case 'arrive':
        changePhase('arrived');
        break;
      case 'share':
        if (!worker()) return;
        if (!['traveling', 'arrived'].includes(ctx.state.job?.demoGeo?.phase)) {
          localMessage = 'needTravel';
          updatePanel();
        } else consent('share');
        break;
      case 'stop':
        if (!worker()) return;
        ctx.state.job.demoGeo = {
          phase: ctx.state.job.demoGeo?.phase || 'not_departed',
          sharing: false,
          sample: true,
        };
        clearLocation();
        ctx.persist();
        ctx.render();
        break;
    }
  }
  function showBars() {
    hidden = false;
    down = 0;
    up = 0;
    applyBars();
  }
  function applyBars() {
    if (window.WinwinNavigation) {
      window.WinwinNavigation.refresh();
      return;
    }
    document.body.classList.toggle('gx-nav-hidden', hidden);
    for (const el of [
      document.getElementById('demo-bar'),
      ctx?.phone.querySelector('.q-top'),
      ctx?.phone.querySelector('.q-nav'),
    ])
      if (el) el.inert = hidden;
  }
  function layout() {
    if (!ctx) return;
    const bar = document.getElementById('demo-bar'),
      top = ctx.phone.querySelector('.q-top');
    document.body.style.setProperty('--gx-demo-bar', bar ? bar.offsetHeight + 'px' : '0px');
    ctx.phone.style.setProperty('--gx-header-height', top ? top.offsetHeight + 'px' : '0px');
  }
  function onScroll(event) {
    if (window.WinwinNavigation) return;
    if (!ctx || ctx.state.view === 'admin') {
      if (hidden) showBars();
      return;
    }
    const y = event.target?.classList?.contains('q-main')
      ? event.target.scrollTop
      : document.scrollingElement?.scrollTop || 0;
    const delta = y - lastY;
    lastY = y;
    const editing = document.activeElement?.matches('input,textarea,[contenteditable="true"]');
    if (
      Date.now() - lastRender < 200 ||
      document.querySelector('dialog[open]') ||
      (editing &&
        [
          document.getElementById('demo-bar'),
          ctx.phone.querySelector('.q-top'),
          ctx.phone.querySelector('.q-nav'),
        ].some((el) => el?.contains(document.activeElement)))
    ) {
      if (hidden) showBars();
      return;
    }
    const next = scrollDecision({ delta, y, down, up, hidden });
    down = next.down;
    up = next.up;
    hidden = next.hidden;
    applyBars();
  }
  function mount(value) {
    ctx = value;
    const contextKey = [ctx.actor(), ctx.state.job?.id || '', ctx.state.page].join(':');
    if (lastContext !== contextKey) {
      clearLocation();
      lastContext = contextKey;
    }
    const job = ctx.state.job;
    if (closed(job) && job?.demoGeo)
      job.demoGeo = { phase: job.demoGeo.phase, sharing: false, sample: true };
    if (job?.demoGeo?.expiresAt <= Date.now())
      job.demoGeo = { phase: job.demoGeo.phase, sharing: false, sample: true };
    const main = ctx.phone.querySelector('.q-main');
    if (!main) return;
    if (['jobs', 'worker-job', 'tracking', 'handoff'].includes(ctx.state.page) && job) {
      const panel = document.createElement('div');
      panel.dataset.geoPanel = 'true';
      panel.innerHTML = panelMarkup();
      const anchor = main.querySelector('.q-top');
      if (anchor) anchor.insertAdjacentElement('afterend', panel);
      else main.prepend(panel);
    }
    if (
      [
        'request',
        'listing-editor',
        'demand-editor',
        'evidence-editor',
        'home',
        'browse',
        'offers',
      ].includes(ctx.state.page)
    ) {
      const place = main.querySelector(
        '[data-field="place"],[data-listing-field="place"],[data-demand-field="place"],[data-evidence-field="location"],[data-search]',
      );
      if (place) {
        const field = document.createElement('div');
        field.dataset.geoField = 'true';
        field.innerHTML = localMarkup();
        place.closest('.q-field,.q-search')?.insertAdjacentElement('afterend', field);
      }
    }
    if (!ctx.phone.dataset.geoBound) {
      ctx.phone.dataset.geoBound = 'true';
      ctx.phone.addEventListener('click', handleClick, true);
    }
    lastRender = Date.now();
    lastY = document.scrollingElement?.scrollTop || 0;
    showBars();
    layout();
    if (expiryTimer) clearTimeout(expiryTimer);
    if (staleTimer) clearTimeout(staleTimer);
    if (job?.demoGeo?.sharing && fresh(job.demoGeo))
      staleTimer = setTimeout(
        updatePanel,
        Math.max(1, job.demoGeo.updatedAt + 120001 - Date.now()),
      );
    if (job?.demoGeo?.sharing)
      expiryTimer = setTimeout(
        () => {
          if (ctx?.state.job === job) {
            job.demoGeo = { phase: job.demoGeo.phase, sharing: false, sample: true };
            ctx.persist();
            updatePanel();
          }
        },
        Math.min(1800000, Math.max(1, job.demoGeo.expiresAt - Date.now())),
      );
  }
  window.addEventListener('scroll', onScroll, { passive: true, capture: true });
  window.addEventListener('resize', layout, { passive: true });
  window.addEventListener('load', layout, { once: true });
  window.addEventListener('pagehide', clearLocation);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearLocation();
  });
  document.addEventListener('keydown', (event) => {
    if (['Tab', 'Escape', 'Home', 'ArrowUp'].includes(event.key)) showBars();
  });
  window.WinwinExperience = {
    mount,
    clearLocation,
    helpers: { distanceMeters, scrollDecision },
    labels,
  };
})();
