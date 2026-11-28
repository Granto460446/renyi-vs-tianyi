(() => {
  'use strict';

  const VERSION = '1.0.2';
  const VISITOR_KEY = 'ryztty.anonymousVisitor.v1';
  const DEBOUNCE_MS = 2000;
  const providers = new Set(['quark', 'baidu', 'pan123']);
  const lastClickAt = new Map();
  let memoryVisitorId;
  let toastTimer;

  function uuid() {
    if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
    if (!globalThis.crypto?.getRandomValues) return null;
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, value => value.toString(16).padStart(2, '0'));
    return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10).join('')}`;
  }

  function visitorId() {
    if (memoryVisitorId) return memoryVisitorId;
    try {
      const saved = localStorage.getItem(VISITOR_KEY);
      if (/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(saved || '')) {
        memoryVisitorId = saved;
        return saved;
      }
    } catch (_) { /* Private browsing can disable storage. */ }
    memoryVisitorId = uuid();
    if (memoryVisitorId) {
      try { localStorage.setItem(VISITOR_KEY, memoryVisitorId); } catch (_) { /* Session-only ID remains usable. */ }
    }
    return memoryVisitorId;
  }

  function trackClick(provider) {
    // A local preview without an API is deliberately untracked.
    const base = String(window.SITE_CONFIG?.apiBase || '').trim().replace(/\/+$/, '');
    if (!base || !providers.has(provider)) return;
    let endpoint;
    try {
      endpoint = new URL(`${base}/track`, window.location.href);
      if (!['https:', 'http:'].includes(endpoint.protocol)) return;
    } catch (_) { return; }
    const now = Date.now();
    if (lastClickAt.has(provider) && now - lastClickAt.get(provider) < DEBOUNCE_MS) return;
    lastClickAt.set(provider, now);

    const eventId = uuid();
    const visitor = visitorId();
    if (!eventId || !visitor) return;
    const payload = JSON.stringify({ provider, eventId, visitorId: visitor, version: VERSION });
    try {
      void fetch(endpoint.href, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
        credentials: 'omit',
        mode: 'cors'
      }).catch(() => {});
    } catch (_) { /* A statistics failure must never interrupt the download link. */ }
  }

  function notify(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add('is-visible');
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2600);
  }

  document.querySelectorAll('a[data-provider]').forEach(link => {
    link.addEventListener('click', () => trackClick(link.dataset.provider));
    link.addEventListener('auxclick', event => {
      if (event.button === 1) trackClick(link.dataset.provider);
    });
  });

  document.querySelectorAll('[data-copy]').forEach(button => {
    let buttonTimer;
    button.addEventListener('click', async () => {
      const code = button.dataset.copy;
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(code);
        clearTimeout(buttonTimer);
        button.querySelector('span').textContent = '已复制';
        button.classList.add('is-copied');
        notify(`提取码 ${code} 已复制`);
        buttonTimer = setTimeout(() => {
          button.querySelector('span').textContent = '复制';
          button.classList.remove('is-copied');
        }, 2400);
      } catch (_) {
        const codeElement = button.closest('.extraction')?.querySelector('code');
        if (codeElement && window.getSelection) {
          const range = document.createRange();
          range.selectNodeContents(codeElement);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
        }
        notify(`请手动复制提取码：${code}`);
      }
    });
  });
})();
