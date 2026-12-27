/* البدر — ui shell: router, sheet, toast */
(function (global) {
  'use strict';
  const B = global.B;
  const V = B.views = {};
  const el = id => document.getElementById(id);
  const app = el('app'), view = el('view'), barTitle = el('barTitle'),
    backBtn = el('backBtn'), barAction = el('barAction'), tabs = el('tabs');

  let current = '#/home';
  const history = [];

  function go(hash, replace) {
    if (!hash) return;
    if (hash === current && !replace) return;
    if (!replace) history.push(current);
    current = hash;
    location.hash = hash;
    render();
  }
  function back() {
    const prev = history.pop();
    if (prev) { current = prev; location.hash = prev; render(); }
    else go('#/home', true);
  }

  function setBar(title, opts) {
    opts = opts || {};
    barTitle.textContent = title;
    backBtn.hidden = !opts.back;
    barAction.hidden = !opts.action;
    if (opts.action) { barAction.innerHTML = opts.action.icon; barAction.onclick = opts.action.fn; }
  }
  function setTab(name) {
    [...tabs.children].forEach(b => b.classList.toggle('on', b.dataset.go === '#/' + name));
  }

  function render() {
    const [route, ...rest] = current.replace(/^#\//, '').split('/');
    let fn = V[route] || V.home;
    if (rest.length) {
      if (route === 'adhkar' && V.adhkarCat) fn = V.adhkarCat;
      else if (route === 'hadith' && rest.length >= 2 && V.hadithDetail) fn = V.hadithDetail;
    }
    view.scrollTop = 0;
    window.scrollTo(0, 0);
    setTab(['quran', 'adhkar', 'hadith', 'more'].includes(route) ? route : (route === 'home' ? 'home' : ''));
    try { fn(rest); } catch (e) {
      view.innerHTML = '<div class="empty">حدث خطأ في العرض<br><span class="tiny">' + B.esc(e.message) + '</span></div>';
      console.error(e);
    }
  }

  /* ---------- sheet ---------- */
  function sheet(html) {
    const sh = el('sheet'), card = el('sheetCard');
    card.innerHTML = html;
    sh.hidden = false;
    sh.onclick = e => { if (e.target === sh) closeSheet(); };
    return card;
  }
  function closeSheet() { el('sheet').hidden = true; }

  /* ---------- toast ---------- */
  let toastT = null;
  function toast(msg) {
    const t = el('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(() => { t.hidden = true; }, 1900);
  }

  function confirmSheet(title, text, okLabel, onOk) {
    const card = sheet(
      '<h3>' + B.esc(title) + '</h3>' +
      (text ? '<p class="small muted" style="margin:0 0 14px">' + B.esc(text) + '</p>' : '') +
      '<button class="btn wide gold" id="cfOk">' + B.esc(okLabel) + '</button>' +
      '<button class="btn wide" id="cfNo" style="margin-top:8px">إلغاء</button>'
    );
    card.querySelector('#cfOk').onclick = () => { closeSheet(); onOk(); };
    card.querySelector('#cfNo').onclick = closeSheet;
  }


  /* ---------- inline icons (no font dependency) ---------- */
  const ICONS = {
    home: '<path d="M3 10.7 12 3l9 7.7V20a1 1 0 0 1-1 1h-5.2v-6.2H9.2V21H4a1 1 0 0 1-1-1z"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>',
    beads: '<circle cx="12" cy="4.2" r="1.7"/><circle cx="18.4" cy="8.4" r="1.7"/><circle cx="17.6" cy="16.4" r="1.7"/><circle cx="9.4" cy="19.6" r="1.7"/><circle cx="4.6" cy="13.4" r="1.7"/><path d="M12 5.9v3.2a4.5 4.5 0 0 0 4.6 1.2M9.6 9.1l-2.4 2.6"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r="1.2"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="4.5" cy="18" r="1.2"/>',
    dots: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.1 4.9-4.9 2.1 2.1-4.9z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.4 2"/>',
    star: '<path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9L3.5 9.8l5.9-.8z"/>',
    bookmark: '<path d="M6.5 3h11a1 1 0 0 1 1 1v17l-6.5-4.4L5.5 21V4a1 1 0 0 1 1-1z"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 14.6a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.2a1.6 1.6 0 0 0-2.8-1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0-1.1-2.7H3a2 2 0 1 1 0-4h.2a1.6 1.6 0 0 0 1-2.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 2.7-1.1V3a2 2 0 1 1 4 0v.2a1.6 1.6 0 0 0 2.8 1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7H21a2 2 0 1 1 0 4h-.2a1.6 1.6 0 0 0-1.4 1z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8v.4"/>',
    chevron: '<path d="m9.5 5.5 7 6.5-7 6.5"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6"/>',
    moon: '<path d="M20.5 13.4A8.6 8.6 0 1 1 10.6 3.5a7 7 0 0 0 9.9 9.9z"/>',
    mosque: '<path d="M4 21v-7.5c0-2.4 1.8-4.4 4-4.4h8c2.2 0 4 2 4 4.4V21"/><path d="M12 9.1V5.4c1.6 1 2.4 2.2 2.4 3.7"/><path d="M4 21h16"/><path d="M10 21v-4.6a2 2 0 0 1 4 0V21"/>',
    kaaba: '<path d="m12 3 8 4.2v9.6L12 21l-8-4.2V7.2z"/><path d="M4 7.2 12 11.4l8-4.2M12 11.4V21"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4.2h-4.2"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M6 15H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v1"/>',
    bookmarkOpen: '<path d="M6.5 3h11a1 1 0 0 1 1 1v17l-6.5-4.4L5.5 21V4a1 1 0 0 1 1-1z"/>',
    arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z"/>'
  };
  function icon(name, cls) {
    const p = ICONS[name] || '';
    return '<svg class="ic-svg' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }
  function hydrateIcons(root) {
    (root || document).querySelectorAll('[data-icon]').forEach(el => {
      el.innerHTML = icon(el.dataset.icon);
    });
  }

  /* ---------- settings ---------- */
  const DEFAULTS = {
    fontSize: 1, theme: 'dark', method: 'egypt', asr: 'shafi',
    city: { name: 'القاهرة', cc: 'EG', lat: 30.0626, lon: 31.2497 },
    reminders: false, adhkarMorning: '06:00', adhkarEvening: '18:00', prayerAlerts: true,
    lastSurah: 1, lastAyah: 1, khatmaDays: 30
  };
  function settings() {
    const s = B.store.get('settings', {});
    const out = Object.assign({}, DEFAULTS, s);
    out.city = Object.assign({}, DEFAULTS.city, s.city || {});
    return out;
  }
  function saveSettings(patch) {
    const s = Object.assign(settings(), patch);
    B.store.set('settings', s);
    applyFontSize(s.fontSize);
    document.documentElement.dataset.theme = s.theme;
    return s;
  }
  function applyFontSize(v) {
    document.documentElement.style.setProperty('--fs', String(v));
  }

  /* ---------- bookmarks & favourites ---------- */
  function bookmarks() { return B.store.get('bookmarks', []); }
  function isBookmarked(s, a) { return bookmarks().some(b => b.s === s && b.a === a); }
  function toggleBookmark(s, a) {
    const list = bookmarks();
    const i = list.findIndex(b => b.s === s && b.a === a);
    if (i >= 0) { list.splice(i, 1); B.store.set('bookmarks', list); return false; }
    list.unshift({ s, a, ts: Date.now() });
    B.store.set('bookmarks', list);
    return true;
  }
  function favs() { return B.store.get('favs', []); }
  function isFav(type, id) { return favs().some(f => f.type === type && f.id === id); }
  function toggleFav(type, id, extra) {
    const list = favs();
    const i = list.findIndex(f => f.type === type && f.id === id);
    if (i >= 0) { list.splice(i, 1); B.store.set('favs', list); return false; }
    list.unshift(Object.assign({ type, id, ts: Date.now() }, extra || {}));
    B.store.set('favs', list);
    return true;
  }

  global.UI = {
    go, back, setBar, render, sheet, closeSheet, toast, confirmSheet, icon, hydrateIcons,
    settings, saveSettings, applyFontSize, bookmarks, isBookmarked, toggleBookmark,
    favs, isFav, toggleFav, V, el, view
  };

  hydrateIcons(document);
  backBtn.innerHTML = icon('chevron');

  tabs.addEventListener('click', e => {
    const b = e.target.closest('.tab');
    if (b) { history.length = 0; go(b.dataset.go); }
  });
  backBtn.addEventListener('click', back);
  window.addEventListener('hashchange', () => {
    if (location.hash && location.hash !== current) { current = location.hash; render(); }
  });
})(window);
