(() => {
  const copy = {
    experience: ['เล่าประสบการณ์การใช้บริการ', 'Share your experience', '分享服务体验'],
    placeholder: [
      'ความตรงต่อเวลา การสื่อสาร และการส่งต่อคิว',
      'Punctuality, communication and handover',
      '准时、沟通及交接',
    ],
    submit: ['ส่งรีวิว', 'Submit review', '提交评价'],
    reviewed: ['คุณรีวิวงานนี้แล้ว', 'You reviewed this booking', '您已评价此预约'],
    photo: ['รูปโปรไฟล์', 'Profile photo', '头像'],
    choose: ['เพิ่ม / เปลี่ยนรูป', 'Add / change photo', '添加 / 更换头像'],
    remove: ['ลบรูป', 'Remove photo', '删除头像'],
    hint: [
      'JPG, PNG หรือ WebP ไม่เกิน 5 MB · รูปนี้แสดงบนโปรไฟล์ ไม่ใช่หลักฐานยืนยันตัวตน',
      'JPG, PNG or WebP up to 5 MB. Public profile photo, not identity verification.',
      'JPG、PNG 或 WebP，最大 5 MB。公开头像，不用于身份认证。',
    ],
    saved: ['บันทึกรูปแล้ว', 'Photo saved', '头像已保存'],
    removed: ['ลบรูปแล้ว', 'Photo removed', '头像已删除'],
    error: ['บันทึกไม่สำเร็จ กรุณาลองใหม่', 'Could not save. Please retry.', '保存失败，请重试。'],
    invalid: [
      'เลือกรูป JPG, PNG หรือ WebP ขนาดไม่เกิน 5 MB',
      'Choose JPG, PNG or WebP up to 5 MB.',
      '请选择不超过 5 MB 的 JPG、PNG 或 WebP。',
    ],
    demo: [
      'รูปในโหมดตัวอย่างบันทึกเฉพาะเบราว์เซอร์นี้',
      'Demo photos are saved only in this browser.',
      '示例头像仅保存在此浏览器。',
    ],
    stars: ['เลือกคะแนน 1 ถึง 5 ดาว', 'Choose 1 to 5 stars', '选择 1 至 5 星'],
    score: ['ดาว', 'stars', '星'],
  };
  const t = (k, lang = 'th') => copy[k][{ th: 0, en: 1, zh: 2 }[lang] ?? 0],
    esc = (v) =>
      String(v ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
      );
  const photoCache = new Map();
  const key = (id) => 'winwin-demo-photo-v1:' + id;
  function stored(id) {
    try {
      const v = localStorage.getItem(key(id));
      return /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(v || '') ? v : null;
    } catch {
      return null;
    }
  }
  function safeUrl(url) {
    return typeof url === 'string' &&
      (/^\/api\/profiles\/[A-Za-z0-9_-]+\/photo(?:\?v=\d+)?$/.test(url) ||
        /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(url))
      ? url
      : null;
  }
  function photo(id, url, editable = false, lang = 'th', demo = false) {
    const src = safeUrl(demo ? stored(id) : photoCache.has(id) ? photoCache.get(id) : url);
    return `<div class="ww-photo" data-profile-photo="${esc(id)}" data-photo-lang="${esc(lang)}" data-photo-demo="${demo ? '1' : '0'}"><div class="ww-photo-image">${src ? `<img src="${esc(src)}" alt="${t('photo', lang)}" width="88" height="88">` : '<span aria-hidden="true">👤</span>'}</div>${editable ? `<div class="ww-photo-tools"><label class="ww-photo-picker">📷 ${t('choose', lang)}<input type="file" data-photo-file accept="image/jpeg,image/png,image/webp" aria-label="${t('photo', lang)}"></label><button type="button" data-photo-remove ${src ? '' : 'hidden'}>${t('remove', lang)}</button></div><p class="ww-photo-hint">${t('hint', lang)}${demo ? ' · ' + t('demo', lang) : ''}</p><p class="ww-photo-status" role="status"></p>` : ''}</div>`;
  }
  function stars(lang = 'th') {
    return `<fieldset class="ww-stars"><legend>${t('stars', lang)}</legend><div>${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="stars" value="${n}" required aria-label="${n} ${t('score', lang)}"><span aria-hidden="true">★</span></label>`).join('')}</div></fieldset>`;
  }
  function reviewForm(lang) {
    return (
      '<form class="ww-review-form" data-demo-review>' +
      stars(lang) +
      '<label>' +
      t('experience', lang) +
      '<textarea name="body" minlength="5" maxlength="1000" required placeholder="' +
      t('placeholder', lang) +
      '"></textarea></label><button type="submit">' +
      t('submit', lang) +
      '</button><p role="status" data-review-status></p></form>'
    );
  }
  async function convert(file) {
    if (
      !file ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    )
      throw new Error('invalid');
    const image = await createImageBitmap(file);
    try {
      if (!image.width || !image.height) throw new Error('invalid');
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      const ctx = canvas.getContext('2d'),
        size = Math.min(image.width, image.height);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 256, 256);
      ctx.drawImage(
        image,
        (image.width - size) / 2,
        (image.height - size) / 2,
        size,
        size,
        0,
        0,
        256,
        256,
      );
      return canvas.toDataURL('image/png');
    } finally {
      image.close();
    }
  }
  async function update(box, file, remove = false) {
    const lang = box.dataset.photoLang,
      status = box.querySelector('.ww-photo-status'),
      id = box.dataset.profilePhoto,
      demo = box.dataset.photoDemo === '1';
    if (box.dataset.saving === '1') return;
    box.dataset.saving = '1';
    box.querySelectorAll('button,input').forEach((n) => (n.disabled = true));
    try {
      let url = null;
      const data = remove ? null : await convert(file);
      if (demo) {
        if (remove) localStorage.removeItem(key(id));
        else localStorage.setItem(key(id), data);
        url = data;
      } else {
        const res = await fetch('/api/account/photo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Winwin-Request': '1' },
          body: JSON.stringify(remove ? { remove: true } : { data }),
        });
        if (!res.ok) throw new Error('save');
        url = (await res.json()).photoUrl;
      }
      if (!demo) photoCache.set(id, url);
      document.querySelectorAll('[data-profile-photo]').forEach((other) => {
        if (other.dataset.profilePhoto !== id || other.dataset.photoDemo !== box.dataset.photoDemo)
          return;
        const image = other.querySelector('.ww-photo-image');
        image.innerHTML = url
          ? `<img src="${esc(url)}" alt="${t('photo', lang)}" width="88" height="88">`
          : '<span aria-hidden="true">👤</span>';
        const button = other.querySelector('[data-photo-remove]');
        if (button) button.hidden = !url;
      });
      status.textContent = t(remove ? 'removed' : 'saved', lang);
    } catch (error) {
      status.textContent = t(error.message === 'invalid' ? 'invalid' : 'error', lang);
    } finally {
      box.dataset.saving = '0';
      box.querySelectorAll('button,input').forEach((n) => (n.disabled = false));
      const input = box.querySelector('input');
      if (input) input.value = '';
    }
  }
  document.addEventListener(
    'change',
    (e) => {
      if (e.target.matches('[data-photo-file]')) {
        e.stopPropagation();
        update(e.target.closest('[data-profile-photo]'), e.target.files[0]);
      }
      if (e.target.matches('.ww-stars input')) {
        const value = Number(e.target.value);
        e.target
          .closest('.ww-stars')
          .querySelectorAll('label')
          .forEach((l, i) => l.classList.toggle('selected', i < value));
      }
    },
    true,
  );
  document.addEventListener(
    'click',
    (e) => {
      const button = e.target.closest('[data-photo-remove]');
      if (button) {
        e.preventDefault();
        e.stopPropagation();
        update(button.closest('[data-profile-photo]'), null, true);
      }
    },
    true,
  );
  let demoContext;
  function mountDemo(context) {
    demoContext = context;
    const { phone, state: s, actor, workerAccount } = context;
    if (s.page === 'profile') {
      const target = workerAccount(s.person),
        avatar = phone.querySelector('.q-profile .q-avatar');
      if (avatar) avatar.outerHTML = photo(target, null, target === actor(), s.lang, true);
    }
    if (['account', 'customer-profile', 'profile'].includes(s.page)) {
      const id =
        s.page === 'account'
          ? actor()
          : s.page === 'profile'
            ? workerAccount(s.person)
            : s.selectedAccount;
      const rows = (s.verifiedReviews || []).filter((r) => r.to === id);
      const section = document.createElement('section');
      section.className = 'ww-review-summary';
      const avg = rows.length
        ? (rows.reduce((n, r) => n + r.stars, 0) / rows.length).toFixed(1)
        : '—';
      section.innerHTML =
        `<h3>${esc({ th: 'คะแนนและรีวิว', en: 'Ratings & reviews', zh: '评分与评价' }[s.lang] || 'คะแนนและรีวิว')}</h3><strong class="ww-score">★ ${avg} <small>(${rows.length})</small></strong>` +
        rows
          .slice(-10)
          .reverse()
          .map(
            (r) =>
              `<article><strong aria-label="${r.stars} / 5">${'★'.repeat(r.stars)}${'☆'.repeat(5 - r.stars)}</strong><p>${esc(r.note || '')}</p><small>${esc(s.users?.find((u) => u.id === r.from)?.name || 'Winwin')}</small></article>`,
          )
          .join('');
      phone.querySelector('.q-main')?.append(section);
    }
  }
  document.addEventListener(
    'submit',
    (e) => {
      if (!e.target.matches('[data-demo-review]')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const { state: s, actor, workerAccount, render, persist } = demoContext || {},
        form = e.target,
        status = form.querySelector('[data-review-status]'),
        job = s?.job,
        user = actor?.(),
        d = new FormData(form),
        rating = Number(d.get('stars')),
        body = String(d.get('body') || '').trim();
      if (
        !job ||
        job.status !== 'done' ||
        job.payment?.status !== 'paid' ||
        !s.bookingHistory.some((j) => j.id === job.id) ||
        ![job.customerId, workerAccount(job.workerId)].includes(user) ||
        s.verifiedReviews.some((r) => r.jobId === job.id && r.from === user)
      ) {
        status.textContent = 'รีวิวได้ครั้งเดียวหลังจบงานเท่านั้น';
        return;
      }
      if (
        !Number.isInteger(rating) ||
        rating < 1 ||
        rating > 5 ||
        body.length < 5 ||
        body.length > 1000
      ) {
        status.textContent = 'เลือกดาวและเขียนรีวิวอย่างน้อย 5 ตัวอักษร';
        return;
      }
      s.verifiedReviews.push({
        id: 'V' + crypto.randomUUID(),
        jobId: job.id,
        from: user,
        to: user === job.customerId ? workerAccount(job.workerId) : job.customerId,
        stars: rating,
        note: body,
        at: new Date().toISOString(),
      });
      s.toast = 'ขอบคุณ บันทึกรีวิวแล้ว';
      persist();
      render();
    },
    true,
  );
  window.WinwinProfileUI = { photo, stars, mountDemo, reviewForm };
})();
