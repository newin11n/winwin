(() => {
  const words = {
    title: ['แชตและติดตามหน้างาน', 'Chat & on-site updates', '聊天与现场动态'],
    gps: ['ตำแหน่งผู้รับงาน', 'Partner location', '接单者位置'],
    privacy: [
      'ผู้รับงานเลือกเวลาแชร์เอง แชร์ได้ 30 นาทีขณะเปิดหน้านี้ ซ่อนแอปหรือออกจากหน้านี้จะหยุดแชร์',
      'The partner chooses when to share, for up to 30 minutes while this page is open. Hiding or leaving the page stops sharing.',
      '接单者自行选择共享时间，页面开启时最长 30 分钟；隐藏或离开页面即停止共享。',
    ],
    not_departed: ['ยังไม่เริ่มเดินทาง', 'Not departed', '尚未出发'],
    traveling: ['กำลังเดินทาง', 'Travelling', '正在前往'],
    arrived: ['ถึงหน้างานแล้ว', 'Arrived', '已到现场'],
    selfReported: ['สถานะที่ผู้รับงานแจ้ง', 'Partner-reported status', '接单者自行报告的状态'],
    depart: ['แจ้งกำลังเดินทาง', 'Report travelling', '报告正在前往'],
    arrive: ['แจ้งถึงหน้างาน', 'Report arrival', '报告已到现场'],
    share: ['เปิดแชร์ตำแหน่ง', 'Share location', '共享位置'],
    stop: ['หยุดแชร์ตำแหน่ง', 'Stop sharing', '停止共享'],
    off: ['ยังไม่แชร์ตำแหน่ง', 'Location is not shared', '尚未共享位置'],
    live: ['กำลังแชร์ตำแหน่ง', 'Location shared', '正在共享位置'],
    stale: [
      'ตำแหน่งไม่อัปเดตแล้ว อย่าใช้เป็นจุดปัจจุบัน',
      'Location is out of date; do not treat it as current.',
      '位置已过期，请勿视为当前位置。',
    ],
    waiting: ['รอตำแหน่งล่าสุด', 'Waiting for a current position', '等待最新位置'],
    accuracy: ['ความคลาดเคลื่อนประมาณ', 'Approximate accuracy', '预计误差'],
    meters: ['เมตร', 'metres', '米'],
    updated: ['อัปเดตเมื่อ', 'Updated', '更新时间'],
    directions: ['เปิดเส้นทางไปหาผู้รับงาน', 'Directions to partner', '导航至接单者'],
    consent: [
      'อนุญาตใช้ตำแหน่งปัจจุบันและแชร์ให้ลูกค้าในงานนี้หรือไม่? ระบบจะส่งพิกัดต่อเนื่องระหว่างเปิดหน้านี้ กดหยุดได้ตลอด',
      'Allow your current location to be shared with this booking’s customer? Coordinates update while this page is open; you can stop at any time.',
      '是否允许向本预约客户共享当前位置？页面开启时会持续更新，可随时停止。',
    ],
    allow: ['อนุญาตและเริ่มแชร์', 'Allow & start sharing', '允许并开始共享'],
    cancel: ['ยกเลิก', 'Cancel', '取消'],
    chat: ['แชตในงานนี้', 'Booking chat', '本预约聊天'],
    unread: ['ข้อความยังไม่อ่าน', 'unread messages', '条未读消息'],
    markRead: ['อ่านถึงข้อความล่าสุดแล้ว', 'Mark through latest as read', '标记已读至最新消息'],
    older: ['โหลดข้อความก่อนหน้า', 'Load earlier messages', '加载较早消息'],
    message: ['พิมพ์ข้อความ', 'Write a message', '输入消息'],
    send: ['ส่งข้อความ', 'Send message', '发送消息'],
    empty: [
      'ยังไม่มีข้อความ เริ่มคุยจุดนัดพบได้เลย',
      'No messages yet. Discuss your meeting point here.',
      '暂无消息，可在此沟通集合地点。',
    ],
    mine: ['คุณ', 'You', '你'],
    other: ['คู่สัญญา', 'Other participant', '对方'],
    read: ['อ่านแล้ว', 'Read', '已读'],
    photo: ['ส่งรูปในแชต', 'Send a chat photo', '发送聊天图片'],
    evidence: ['หลักฐานหน้างาน', 'On-site evidence', '现场凭证'],
    kind: ['ประเภทภาพ', 'Image purpose', '图片用途'],
    chatImage: ['ภาพในแชต', 'Chat image', '聊天图片'],
    arrival: ['ถึงหน้างาน', 'Arrival', '到达现场'],
    queue: ['สภาพคิว', 'Queue', '排队情况'],
    handover: ['จุดส่งต่อคิว', 'Handover point', '交接地点'],
    issue: ['ปัญหาหน้างาน', 'On-site issue', '现场问题'],
    caption: ['รายละเอียดภาพ / จุดนัดพบ', 'Image details / meeting point', '图片详情 / 集合点'],
    choose: ['เลือกรูปภาพ', 'Choose an image', '选择图片'],
    attach: ['ส่งรูปภาพ', 'Upload image', '上传图片'],
    remove: ['ยกเลิกรูปที่เลือก', 'Remove selected image', '移除已选图片'],
    ready: ['เลือกภาพแล้ว พร้อมส่ง', 'Image ready to upload', '图片已准备上传'],
    imageHint: [
      'ระบบย่อรูปและลบข้อมูลแฝงในไฟล์ ภาพหลักฐานแสดงเวลาที่ส่ง ไม่ใช่การรับรองตำแหน่งอัตโนมัติ',
      'Images are resized and metadata is removed. Evidence shows upload time; it does not automatically certify location.',
      '图片会缩小并移除元数据；凭证显示上传时间，不会自动证明位置。',
    ],
    noEvidence: ['ยังไม่มีภาพหลักฐาน', 'No evidence photos yet.', '暂无凭证图片。'],
    image: ['ภาพแนบในงาน', 'Booking image', '预约附件图片'],
    readOnly: [
      'งานปิดแล้ว อ่านข้อความและหลักฐานเดิมได้',
      'This job is closed. Existing chat and evidence remain readable.',
      '工作已结束，仍可查看既有聊天及凭证。',
    ],
    refresh: ['อัปเดตล่าสุด', 'Refresh', '刷新'],
    sync: [
      'อัปเดตอัตโนมัติขณะเปิดหน้านี้',
      'Updates automatically while this page is open',
      '页面开启时自动更新',
    ],
    failed: [
      'ติดต่อระบบไม่สำเร็จ กดอัปเดตเพื่อลองใหม่',
      'Could not reach the service. Refresh to retry.',
      '无法连接服务，请刷新重试。',
    ],
    geoDenied: [
      'ไม่ได้รับอนุญาตใช้ตำแหน่ง กรุณาตรวจการตั้งค่าเบราว์เซอร์',
      'Location permission denied. Check browser settings.',
      '定位权限被拒绝，请检查浏览器设置。',
    ],
    geoUnavailable: [
      'ยังอ่านตำแหน่งไม่ได้ ลองใหม่ในบริเวณที่สัญญาณชัด',
      'Position unavailable. Retry where reception is better.',
      '暂时无法定位，请在信号较好处重试。',
    ],
    geoUnsupported: [
      'อุปกรณ์นี้ไม่รองรับการอ่านตำแหน่ง',
      'This device does not support location.',
      '此设备不支持定位。',
    ],
    stopPending: [
      'หยุดอ่านตำแหน่งในเครื่องแล้ว แต่ติดต่อเซิร์ฟเวอร์ไม่ได้ ตำแหน่งล่าสุดจะเก่าใน 2 นาทีและหมดอายุตามเวลาการแชร์',
      'Local tracking stopped, but the server is unreachable. The last point becomes stale in 2 minutes and expires with the share.',
      '本机定位已停止，但服务器暂不可达；最后位置会在 2 分钟后过期，并随共享期限失效。',
    ],
    MEDIA_INVALID: [
      'อ่านรูปไม่ได้หรือขนาดใหญ่เกินไป กรุณาเลือกรูปใหม่',
      'Image unreadable or too large. Choose another.',
      '图片无法读取或过大，请重新选择。',
    ],
    MEDIA_LIMIT: [
      'งานนี้มีภาพครบจำนวนที่รองรับแล้ว',
      'This job reached its image limit.',
      '本工作图片数量已达上限。',
    ],
    CHAT_READ_ONLY: [
      'งานปิดแล้ว ไม่สามารถส่งข้อความหรือรูปเพิ่มได้',
      'This job is closed; no new messages or images can be added.',
      '工作已结束，无法添加消息或图片。',
    ],
    CHAT_INVALID: [
      'ตรวจข้อความหรือรายละเอียดภาพก่อนส่ง',
      'Check the message or image details.',
      '请检查消息或图片资料。',
    ],
    LOCATION_TRAVEL_REQUIRED: [
      'แจ้งกำลังเดินทางหรือถึงหน้างานก่อนแชร์ตำแหน่ง',
      'Report travelling or arrival before sharing location.',
      '请先报告正在前往或已到现场，再共享位置。',
    ],
    LOCATION_SHARING_OFF: [
      'การแชร์หยุดแล้ว กรุณาเลือกเปิดใหม่หากต้องการ',
      'Sharing is off. Start a new share if needed.',
      '共享已停止，如需共享请重新开启。',
    ],
    preview: [
      'ตัวอย่างข้อมูล ไม่ใช่ตำแหน่งหรือแชตจริง',
      'Fictional preview, not real chat or GPS',
      '虚构预览，并非真实聊天或位置',
    ],
  };
  Object.assign(words, {
    QUICK_DRAFT_FULL: [
      'ข้อความยาวเกินกำหนด กรุณาย่อร่างเดิมก่อนเพิ่ม',
      'Draft is too long. Shorten it before adding a reply.',
      '草稿过长，请缩短后再添加。',
    ],
  });
  const esc = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  let ctx = null,
    host = null,
    timer = null,
    generation = 0,
    watch = null,
    shareId = null,
    lastSend = 0,
    updating = false,
    busy = false,
    preview = false,
    chat = { messages: [] },
    evidence = [],
    geo = {},
    error = '',
    textDraft = '',
    captionDraft = '',
    imageData = null,
    category = 'chat',
    consenting = false,
    sendNonce = null,
    imageNonce = null,
    quickSelected = null,
    quickKey = '',
    quickAdded = false;
  const t = (k) => (words[k] || words.failed)[{ th: 0, en: 1, zh: 2 }[ctx?.lang] ?? 0];
  const active = () =>
      ['accepted', 'waiting', 'near', 'handoff', 'disputed'].includes(ctx?.data?.booking?.status),
    geoActive = () =>
      ['accepted', 'waiting', 'near', 'handoff'].includes(ctx?.data?.booking?.status);
  const time = (v) =>
    new Date(v).toLocaleString(
      ctx?.lang === 'th' ? 'th-TH' : ctx?.lang === 'zh' ? 'zh-CN' : 'en-GB',
    );
  const action = (label, a) =>
    `<button type="button" class="secondary" data-live-action="${a}" ${busy ? 'disabled' : ''}>${t(label)}</button>`;
  const mediaUrl = (id) =>
    preview && id === 'sample-proof'
      ? '/demo-evidence.svg'
      : '/api/jobs/' + encodeURIComponent(ctx.data.booking.id) + '/media/' + encodeURIComponent(id);
  function quickReplies() {
    return (
      window.WinwinQuickReplies?.get(
        ctx.data.booking.role,
        ctx.data.booking.status,
        ctx.lang,
        ctx.data.post?.category,
      ) || []
    );
  }
  function paintQuick() {
    const root = host.querySelector('[data-live-quick-list]');
    if (!root) return;
    const api = window.WinwinQuickReplies;
    if (!api) {
      root.hidden = true;
      return;
    }
    const labels = api.labels(ctx.lang),
      items = quickReplies(),
      key = [
        ctx.lang,
        ctx.data.booking.role,
        ctx.data.booking.status,
        ctx.data.post?.category,
      ].join(':');
    root.hidden = !items.length;
    if (key !== quickKey) {
      quickKey = key;
      const chips = (list) =>
        list
          .map(
            (item) =>
              `<button type="button" data-live-quick="${item.id}" title="${esc(item.text)}" aria-pressed="false"><span aria-hidden="true">${item.icon}</span><span>${esc(item.label)}</span></button>`,
          )
          .join('');
      root.innerHTML = `<div class="live-quick-heading"><strong>💬 ${esc(labels.title)}</strong><span>${esc(ctx.data.booking.role === 'worker' ? labels.worker : labels.client)}</span></div><p>${esc(labels.help)}</p><div class="live-quick-grid" role="group" aria-label="${esc(labels.title)}">${chips(items.slice(0, 6))}</div>${items.length > 6 ? `<details class="quick-more"><summary>${esc(labels.more)}</summary><div class="live-quick-grid">${chips(items.slice(6))}</div></details>` : ''}<small data-live-quick-status role="status"></small>`;
    }
    for (const button of root.querySelectorAll?.('[data-live-quick]') || [])
      button.setAttribute('aria-pressed', String(button.dataset.liveQuick === quickSelected));
    const status = root.querySelector?.('[data-live-quick-status]');
    if (status) status.textContent = quickAdded ? labels.added : '';
  }
  function chooseQuick(id) {
    if (!active() || busy) return;
    const item = quickReplies().find((x) => x.id === id);
    if (!item) return;
    const result = window.WinwinQuickReplies.addToDraft(textDraft, item.text);
    if (result.error) {
      error = result.error;
      paint();
      return;
    }
    textDraft = result.value;
    sendNonce = null;
    quickSelected = id;
    quickAdded = true;
    error = '';
    const input = host.querySelector('[name="liveText"]');
    input.value = textDraft;
    input.focus?.({ preventScroll: true });
    paint();
  }
  function paint() {
    if (!host?.isConnected) return;
    const mine = ctx.data.booking.role === 'worker';
    host.querySelector('[data-live-status]').textContent = error
      ? t(error)
      : preview
        ? t('preview')
        : t('sync');
    paintQuick();
    const point = geo.point,
      fresh =
        point &&
        !geo.stale &&
        (!geo.expiresAt || geo.expiresAt > Date.now()) &&
        Date.now() - point.capturedAt <= 120000;
    host.querySelector('[data-live-geo]').innerHTML =
      `<p><span class="badge">${t(geo.phase || 'not_departed')}</span> <small>${t('selfReported')}</small></p><p>${t(geo.sharing ? (fresh ? 'live' : geo.stale ? 'stale' : 'waiting') : 'off')}</p>${fresh ? `<div class="live-location-pin" aria-hidden="true">⌖</div><p>${Number(point.latitude).toFixed(5)}, ${Number(point.longitude).toFixed(5)}</p><small>${t('accuracy')} ${Math.round(point.accuracy)} ${t('meters')} · ${t('updated')} ${esc(time(point.capturedAt))}</small><a class="primary" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(point.latitude + ',' + point.longitude)}" target="_blank" rel="noopener noreferrer">${t('directions')}</a>` : ''}${mine && geoActive() ? `<div class="live-buttons">${action('depart', 'phase-traveling')}${action('arrive', 'phase-arrived')}${geo.sharing ? action('stop', 'stop') : action('share', 'consent')}</div>` : ''}${consenting ? `<div class="notice"><p>${t('consent')}</p>${action('allow', 'start')}${action('cancel', 'cancel-consent')}</div>` : ''}`;
    host.querySelector('[data-live-count]').textContent = (chat.unread || 0) + ' ' + t('unread');
    host.querySelector('[data-live-messages]').innerHTML =
      (chat.messages || [])
        .map(
          (m) =>
            `<article class="live-bubble ${m.author_id === ctx.userId ? 'own' : ''}"><strong>${m.author_id === ctx.userId ? t('mine') : t('other')}</strong>${m.media_id ? `<a href="${mediaUrl(m.media_id)}" target="_blank" rel="noopener noreferrer"><img src="${mediaUrl(m.media_id)}" loading="lazy" alt="${t('image')}"></a>` : ''}<p class="market-pre">${esc(m.text)}</p><small>${esc(time(m.created_at))}${m.author_id === ctx.userId && m.id <= chat.otherReadThrough ? ' · ' + t('read') : ''}</small></article>`,
        )
        .join('') || `<p>${t('empty')}</p>`;
    host.querySelector('[data-live-older]').hidden = !chat.hasOlder;
    host.querySelector('[data-live-evidence]').innerHTML =
      evidence
        .map(
          (m) =>
            `<figure><a href="${mediaUrl(m.id)}" target="_blank" rel="noopener noreferrer"><img src="${mediaUrl(m.id)}" loading="lazy" alt="${t('image')}"></a><figcaption><strong>${t(m.category)}</strong><p>${esc(m.caption)}</p><small>${esc(time(m.created_at))}</small></figcaption></figure>`,
        )
        .join('') || `<p>${t('noEvidence')}</p>`;
    host.querySelector('[data-live-write]').hidden = !active();
    host.querySelector('[data-live-readonly]').hidden = active();
    host.querySelector('[data-live-selected]').textContent = imageData ? t('ready') : '';
    host.querySelector('[data-live-upload]').disabled = busy || !imageData;
  }
  function scaffold() {
    quickKey = '';
    host.innerHTML = `<section class="market-card live-card"><h2>${t('title')}</h2><p data-live-status role="status"></p><details open><summary>${t('gps')}</summary><p class="footnote">${t('privacy')}</p><div data-live-geo></div></details><section><h3>${t('chat')}</h3><p data-live-count></p><div class="live-buttons"><span data-live-older>${action('older', 'older')}</span>${action('markRead', 'read')}${action('refresh', 'refresh')}</div><div class="live-messages" data-live-messages aria-live="polite"></div></section><div data-live-readonly class="notice">${t('readOnly')}</div><div data-live-write><section class="live-quick" data-live-quick-list></section><form data-live-form="message"><label class="field"><span>${t('message')}</span><textarea name="liveText" maxlength="2000" required>${esc(textDraft)}</textarea></label><button class="primary" ${busy ? 'disabled' : ''}>${t('send')}</button></form><details><summary>${t('photo')} / ${t('evidence')}</summary><form data-live-form="image"><label class="field"><span>${t('kind')}</span><select name="liveCategory">${['chat', 'arrival', 'queue', 'handover', 'issue'].map((k) => `<option value="${k}" ${k === category ? 'selected' : ''}>${t(k === 'chat' ? 'chatImage' : k)}</option>`).join('')}</select></label><label class="field"><span>${t('caption')}</span><textarea name="liveCaption" maxlength="600">${esc(captionDraft)}</textarea></label><label class="field"><span>${t('choose')}</span><input name="liveImage" type="file" accept="image/*"></label><p data-live-selected></p>${action('remove', 'remove-image')}<p class="footnote">${t('imageHint')}</p><button class="primary" data-live-upload disabled>${t('attach')}</button></form></details></div><h3>${t('evidence')}</h3><div class="live-evidence" data-live-evidence></div></section>`;
    paint();
  }
  async function poll(older = false) {
    if (!ctx || (preview && ctx.previewApi === undefined)) return;
    const token = generation,
      id = ctx.data.booking.id,
      api = ctx.api;
    try {
      const [messages, photos, position, booking] = await Promise.all([
        api(
          'jobs/' +
            id +
            '/messages' +
            (older && chat.messages[0] ? '?before=' + chat.messages[0].id : ''),
        ),
        api('jobs/' + id + '/evidence'),
        geoActive()
          ? api('jobs/' + id + '/location').catch((e) => {
              if (e.code === 'LOCATION_JOB_INACTIVE')
                return { phase: 'not_departed', sharing: false };
              throw e;
            })
          : Promise.resolve({ phase: 'not_departed', sharing: false }),
        api('market/bookings/' + id),
      ]);
      if (token !== generation) return;
      if (booking.booking.status !== ctx.data.booking.status) {
        ctx.data = booking;
        if (!geoActive()) await stop(false);
      }
      const merged = new Map((chat.messages || []).map((m) => [m.id, m]));
      for (const m of messages.messages) merged.set(m.id, m);
      const ordered = [...merged.values()].sort((a, b) => a.id - b.id);
      chat = {
        ...messages,
        messages: ordered.slice(-200),
        hasOlder: older
          ? messages.hasOlder
          : ordered.length > 50
            ? chat.hasOlder
            : messages.hasOlder,
      };
      evidence = photos.evidence;
      geo = position;
      if (shareId && (!position.sharing || position.expiresAt <= Date.now())) await stop(false);
      window.WinwinMarket?.syncBooking?.(booking);
      window.WinwinTimeUI?.updatePanel?.(booking, ctx.lang);
      error = '';
      paint();
    } catch (e) {
      if (token !== generation) return;
      error = words[e.code] ? e.code : 'failed';
      if (
        [
          'LOGIN_REQUIRED',
          'PIN_REQUIRED',
          'ACCOUNT_SUSPENDED',
          'MARKET_NOT_FOUND',
          'PHONE_REQUIRED',
          'EMAIL_REQUIRED',
        ].includes(e.code)
      ) {
        await stop(true);
        chat = { messages: [] };
        evidence = [];
        geo = {};
      }
      paint();
    }
  }
  async function stop(remote = true) {
    if (watch !== null && navigator.geolocation) navigator.geolocation.clearWatch(watch);
    watch = null;
    const id = shareId;
    shareId = null;
    updating = false;
    lastSend = 0;
    if (remote && id && ctx) {
      try {
        await ctx.api('jobs/' + id + '/location/stop', {});
        geo = { ...geo, sharing: false, point: null };
      } catch {
        error = 'stopPending';
      }
    }
  }
  async function start() {
    if (preview) {
      error = 'preview';
      paint();
      return;
    }
    if (!navigator.geolocation) throw { code: 'geoUnsupported' };
    const token = generation,
      id = ctx.data.booking.id,
      api = ctx.api;
    const initial = await new Promise((resolve, reject) =>
      navigator.geolocation.getCurrentPosition(
        resolve,
        (e) => reject({ code: e.code === 1 ? 'geoDenied' : 'geoUnavailable' }),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
      ),
    );
    if (token !== generation || document.hidden) return;
    await stop(true);
    const status = await api('jobs/' + id + '/location/start', { consent: true });
    if (token !== generation || document.hidden) {
      await api('jobs/' + id + '/location/stop', {});
      return;
    }
    shareId = id;
    geo = { ...geo, sharing: true, expiresAt: status.expiresAt };
    consenting = false;
    const update = async (position) => {
      if (
        token !== generation ||
        shareId !== id ||
        document.hidden ||
        updating ||
        Date.now() - lastSend < 10000
      )
        return;
      updating = true;
      try {
        await api('jobs/' + id + '/location/update', {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          capturedAt: position.timestamp,
        });
        lastSend = Date.now();
        geo = {
          ...geo,
          sharing: true,
          stale: false,
          point: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            capturedAt: position.timestamp,
          },
        };
      } catch (e) {
        error = words[e.code] ? e.code : 'failed';
        await stop(true);
      } finally {
        updating = false;
        paint();
      }
    };
    await update(initial);
    if (shareId === id)
      watch = navigator.geolocation.watchPosition(
        update,
        (e) => {
          error = e.code === 1 ? 'geoDenied' : 'geoUnavailable';
          stop(true).then(paint);
        },
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 },
      );
    paint();
  }
  async function run(fn) {
    if (busy) return;
    busy = true;
    error = '';
    try {
      await fn();
    } catch (e) {
      error = words[e.code] ? e.code : 'failed';
    } finally {
      busy = false;
      paint();
    }
  }
  async function prepare(file) {
    if (!file || !file.type.startsWith('image/') || file.size > 15 * 1024 * 1024)
      throw { code: 'MEDIA_INVALID' };
    let bitmap;
    try {
      bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      let scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
      for (let n = 0; n < 4; n++) {
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL('image/png');
        if (data.length <= 2800000) {
          bitmap.close();
          return data;
        }
        scale *= 0.7;
      }
    } catch {}
    bitmap?.close();
    throw { code: 'MEDIA_INVALID' };
  }
  async function mount(value) {
    const same = ctx?.data?.booking?.id === value.data.booking.id && ctx.userId === value.userId;
    if (!same) {
      await unmount();
      ctx = value;
      host = value.el;
      preview = !!value.preview;
      generation++;
      chat = { messages: [] };
      evidence = [];
      geo = {};
      error = '';
      textDraft = '';
      captionDraft = '';
      imageData = null;
      category = 'chat';
      sendNonce = null;
      imageNonce = null;
      consenting = false;
      quickSelected = null;
      quickAdded = false;
      quickKey = '';
    } else {
      ctx = value;
      host = value.el;
      preview = !!value.preview;
    }
    scaffold();
    if (!host.dataset.liveBound) {
      host.dataset.liveBound = '1';
      host.addEventListener('input', (e) => {
        if (e.target.name === 'liveText') {
          textDraft = e.target.value;
          sendNonce = null;
          quickSelected = null;
          quickAdded = false;
          paintQuick();
        }
        if (e.target.name === 'liveCaption') {
          captionDraft = e.target.value;
          imageNonce = null;
        }
      });
      host.addEventListener('change', (e) => {
        if (e.target.name === 'liveCategory') {
          category = e.target.value;
          imageNonce = null;
        }
        if (e.target.name === 'liveImage') {
          const token = generation;
          run(async () => {
            const result = await prepare(e.target.files[0]);
            if (token === generation) {
              imageData = result;
              imageNonce = null;
            }
          });
        }
      });
      host.addEventListener('click', (e) => {
        const quick = e.target.closest('[data-live-quick]')?.dataset.liveQuick;
        if (quick) {
          chooseQuick(quick);
          return;
        }
        const a = e.target.closest('[data-live-action]')?.dataset.liveAction;
        if (!a) return;
        run(async () => {
          if (a === 'refresh') await poll();
          if (a === 'older') await poll(true);
          if (a === 'read' && chat.messages.length) {
            await ctx.api('jobs/' + ctx.data.booking.id + '/read', {
              lastId: chat.messages.at(-1).id,
            });
            await poll();
          }
          if (a === 'consent') consenting = true;
          if (a === 'cancel-consent') consenting = false;
          if (a === 'start') await start();
          if (a === 'stop') {
            if (preview) {
              error = 'preview';
              return;
            }
            await stop(true);
            await poll();
          }
          if (a.startsWith('phase-')) {
            await ctx.api('jobs/' + ctx.data.booking.id + '/location/phase', { phase: a.slice(6) });
            await poll();
          }
          if (a === 'remove-image') {
            imageData = null;
            host.querySelector('[name="liveImage"]').value = '';
          }
        });
      });
      host.addEventListener('submit', (e) => {
        if (!e.target.dataset.liveForm) return;
        e.preventDefault();
        e.stopPropagation();
        run(async () => {
          const id = ctx.data.booking.id;
          if (e.target.dataset.liveForm === 'message') {
            sendNonce ||= crypto.randomUUID();
            await ctx.api('jobs/' + id + '/messages', { text: textDraft, nonce: sendNonce });
            textDraft = '';
            sendNonce = null;
            quickSelected = null;
            quickAdded = false;
            host.querySelector('[name="liveText"]').value = '';
          } else {
            if (!imageData) throw { code: 'MEDIA_INVALID' };
            imageNonce ||= crypto.randomUUID();
            await ctx.api('jobs/' + id + '/upload', {
              data: imageData,
              kind: category === 'chat' ? 'chat' : 'evidence',
              category,
              caption: captionDraft,
              nonce: imageNonce,
            });
            imageData = null;
            imageNonce = null;
            captionDraft = '';
            host.querySelector('[name="liveCaption"]').value = '';
            host.querySelector('[name="liveImage"]').value = '';
          }
          await poll();
        });
      });
    }
    if (!timer)
      timer = setInterval(() => {
        if (!document.hidden && !busy) poll();
      }, 5000);
    await poll();
  }
  async function unmount() {
    generation++;
    if (timer) clearInterval(timer);
    timer = null;
    await stop(true);
    ctx = null;
    host = null;
    chat = { messages: [] };
    evidence = [];
    imageData = null;
    imageNonce = null;
    sendNonce = null;
    textDraft = '';
    captionDraft = '';
    quickSelected = null;
    quickAdded = false;
    quickKey = '';
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      generation++;
      stop(true).then(paint);
    } else if (ctx) poll();
  });
  window.addEventListener('pagehide', () => {
    if (watch !== null) navigator.geolocation?.clearWatch(watch);
    watch = null;
    if (shareId && !preview)
      fetch('/api/jobs/' + shareId + '/location/stop', {
        method: 'POST',
        credentials: 'same-origin',
        keepalive: true,
        headers: { 'Content-Type': 'application/json', 'X-Winwin-Request': '1' },
        body: '{}',
      }).catch(() => {});
    shareId = null;
  });
  window.WinwinLive = { mount, unmount };
})();
