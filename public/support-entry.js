(() => {
  const demo = location.pathname.startsWith('/demo'),
    staff = location.pathname.includes('/admin'),
    inside = location.pathname === '/support' || location.pathname === '/demo/support';
  const print = document.createElement('header');
  print.className = 'ww-print-brand';
  print.innerHTML =
    '<span class="ww-print-art"><img src="/winwin-logo.jpg" alt="Winwin" width="1703" height="487"></span>';
  document.body.prepend(print);
  if (inside) return;
  let pending = false;
  function place() {
    pending = false;
    const top = document.querySelector('.q-top-actions'),
      language = document.querySelector('.app-header .language,.venue-header .language'),
      support = document.querySelector('.support-header');
    const target = top || language?.parentElement || support;
    if (!target) return;
    const a = document.createElement('a');
    a.className = 'ww-help-icon';
    a.href = (demo ? '/demo/support' : '/support') + (staff ? '?staff=1' : '');
    const lang = target.closest('[lang]')?.lang || document.documentElement.lang || 'th',
      label = lang === 'en' ? 'Contact support' : lang.startsWith('zh') ? '联系客服' : 'ติดต่อผู้ดูแล';
    const previous = target.querySelector('.ww-help-icon');
    if (previous) {
      previous.setAttribute('aria-label', label);
      previous.title = label;
      return;
    }
    a.setAttribute('aria-label', label);
    a.title = label;
    a.innerHTML =
      '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 14v-3a8 8 0 0 1 16 0v3M4 12H3v7h4v-7H4Zm16 0h1v7h-4v-7h3Zm0 7c0 2-3 3-7 3"/></svg>';
    if (top) {
      const l = top.querySelector('.q-language');
      l ? l.after(a) : top.prepend(a);
    } else if (language) language.after(a);
    else target.append(a);
  }
  const observer = new MutationObserver(() => {
    if (!pending) {
      pending = true;
      queueMicrotask(place);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
  place();
})();
