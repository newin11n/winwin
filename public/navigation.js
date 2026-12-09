(() => {
  'use strict';
  function scrollDecision({ delta, y, down = 0, up = 0, hidden = false, locked = false }) {
    if (locked || y < 24) return { down: 0, up: 0, hidden: false };
    if (delta > 0) {
      down += delta;
      up = 0;
    } else if (delta < 0) {
      up -= delta;
      down = 0;
    }
    return { down, up, hidden: up >= 5 ? false : down >= 14 ? true : hidden };
  }
  let surfaces = [],
    intent = { down: 0, up: 0, hidden: false },
    scheduled = false,
    keyboard = false;
  const positions = new WeakMap(),
    nativeGroups = new Map();
  const editing = () =>
    document.activeElement?.matches(
      'input,textarea,select,[contenteditable]:not([contenteditable="false"])',
    );
  const protectedInteraction = () =>
    editing() ||
    [
      ...document.querySelectorAll(
        'dialog[open],[aria-modal="true"],.q-language-panel,[aria-haspopup="menu"][aria-expanded="true"],[role="menu"]',
      ),
    ].some((el) => !el.closest('[hidden],[inert]') && el.getClientRects().length > 0) ||
    (keyboard && surfaces.some((el) => el.contains(document.activeElement)));
  function apply() {
    document.body.classList.toggle('ww-nav-hidden', intent.hidden);
    for (const el of surfaces) el.inert = intent.hidden;
  }
  function show() {
    intent = { down: 0, up: 0, hidden: false };
    apply();
  }
  function nativeGroup(header) {
    const anchor = header.closest('.phone,.admin-shell');
    if (!anchor) return;
    const group = document.createElement('div');
    group.className = 'ww-auto-top';
    header.before(group);
    group.append(header);
    for (const nav of anchor.querySelectorAll('.market > nav.market-tabs,.admin-tabs'))
      group.append(nav);
    const space = document.createElement('div');
    space.className = 'ww-nav-space-top';
    space.setAttribute('aria-hidden', 'true');
    group.after(space);
    nativeGroups.set(group, { anchor, space, top: true });
  }
  function bottomGroup(el) {
    if (nativeGroups.has(el)) return;
    const anchor = el.closest('.phone,.admin-shell');
    if (!anchor) return;
    el.classList.add('ww-auto-bottom');
    const space = document.createElement('div');
    space.className = 'ww-nav-space-bottom';
    space.setAttribute('aria-hidden', 'true');
    el.before(space);
    nativeGroups.set(el, { anchor, space, top: false });
  }
  function layout() {
    for (const [el, info] of nativeGroups) {
      if (!el.isConnected) {
        nativeGroups.delete(el);
        continue;
      }
      const rect = info.anchor.getBoundingClientRect(),
        border = parseFloat(window.getComputedStyle(info.anchor).borderLeftWidth) || 0;
      el.style.left = rect.left + border + 'px';
      el.style.width = Math.max(0, rect.width - border * 2) + 'px';
      const offset = info.top
        ? Math.max(0, rect.top)
        : Math.max(0, window.innerHeight - rect.bottom);
      el.style[info.top ? 'top' : 'bottom'] = offset + 'px';
      el.style.setProperty('--ww-edge-offset', offset + 'px');
      const height = el.getBoundingClientRect().height;
      if (info.space.style.height !== height + 'px') info.space.style.height = height + 'px';
    }
  }
  function hydrate() {
    scheduled = false;
    for (const h of document.querySelectorAll('.app-header'))
      if (!h.closest('.ww-auto-top')) nativeGroup(h);
    // Navigation is replaced when a page is rendered; move new tab rows into the existing header group.
    for (const [group, info] of nativeGroups)
      if (info.top && group.isConnected)
        for (const nav of info.anchor.querySelectorAll('.market > nav.market-tabs,.admin-tabs'))
          if (nav.parentElement !== group) group.append(nav);
    for (const el of document.querySelectorAll('.ww-market-dock,.admin-shell > footer'))
      bottomGroup(el);
    const next = [
      ...document.querySelectorAll(
        '#demo-bar,#wq-phone .q-top,#wq-phone .q-nav,.ww-auto-top,.ww-auto-bottom',
      ),
    ].filter((el) => el.isConnected && !el.closest('[hidden]'));
    const changed = next.length !== surfaces.length || next.some((el, i) => el !== surfaces[i]);
    surfaces = next;
    if (changed) {
      positions.set(document, document.scrollingElement?.scrollTop || 0);
      show();
    } else if (protectedInteraction()) show();
    layout();
  }
  function refresh() {
    if (!scheduled) {
      scheduled = true;
      window.requestAnimationFrame(hydrate);
    }
  }
  function onScroll(event) {
    const target = event.target;
    let source = document,
      y = document.scrollingElement?.scrollTop || 0;
    if (target && target !== document && target !== window) {
      if (
        target.matches?.('input,textarea,select') ||
        target.scrollHeight <= target.clientHeight + 1
      )
        return;
      source = target;
      y = target.scrollTop;
    }
    const last = positions.get(source) || 0;
    positions.set(source, Math.max(0, y));
    intent = scrollDecision({ ...intent, delta: y - last, y, locked: !!protectedInteraction() });
    apply();
    layout();
  }
  window.WinwinNavigation = { refresh, show, helpers: { scrollDecision } };
  if (typeof MutationObserver !== 'function' || !document.querySelectorAll) return;
  function boot() {
    document.body.classList.remove('gx-nav-hidden');
    hydrate();
    new MutationObserver(refresh).observe(document.body, { subtree: true, childList: true });
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => {
        layout();
      });
      observer.observe(document.body);
    }
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener(
      'resize',
      () => {
        show();
        layout();
      },
      { passive: true },
    );
    window.visualViewport?.addEventListener(
      'resize',
      () => {
        show();
        layout();
      },
      { passive: true },
    );
    document.addEventListener('focusin', show);
    document.addEventListener(
      'pointerdown',
      () => {
        keyboard = false;
      },
      { passive: true, capture: true },
    );
    document.addEventListener(
      'keydown',
      (e) => {
        if (['Tab', 'Escape', 'Home', 'ArrowUp', 'PageUp'].includes(e.key)) {
          keyboard = true;
          show();
        }
      },
      true,
    );
  }
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
