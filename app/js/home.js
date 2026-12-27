/* البدر — home + progress (khatma / wird) */
(function (global) {
  'use strict';
  const B = global.B, UI = global.UI;
  const V = UI.V;

  /* ---------- khatma & wird ---------- */
  function khatma() {
    const k = B.store.get('khatma', null);
    if (k) return k;
    const fresh = { start: B.dayKey(), days: UI.settings().khatmaDays || 30, done: [], log: {} };
    B.store.set('khatma', fresh);
    return fresh;
  }
  function khatmaSave(k) { B.store.set('khatma', k); }
  function perDay(k) { return Math.max(1, Math.ceil(30 / (k.days || 30))); }
  function nextJuz(k) {
    for (let j = 1; j <= 30; j++) if (!k.done.includes(j)) return j;
    return 0;
  }
  function todaysWird() {
    const k = khatma();
    const today = B.dayKey();
    const already = k.log[today] || [];
    const need = perDay(k) - already.length;
    const out = [];
    const tmp = Object.assign({}, k, { done: k.done.concat(already) });
    for (let i = 0; i < need; i++) {
      const j = nextJuz(tmp);
      if (!j) break;
      tmp.done.push(j);
      out.push(j);
    }
    return { juzs: out, done: already, total: k.done.length, pct: Math.round(k.done.length / 30 * 100), k };
  }
  function markWird(juz) {
    const k = khatma();
    const today = B.dayKey();
    if (!k.log[today]) k.log[today] = [];
    if (!k.log[today].includes(juz)) k.log[today].push(juz);
    if (!k.done.includes(juz)) k.done.push(juz);
    khatmaSave(k);
  }
  function streak() {
    const k = khatma();
    let n = 0;
    const d = new Date();
    for (let i = 0; i < 400; i++) {
      const key = B.dayKey(d);
      if (k.log[key] && k.log[key].length) { n++; d.setDate(d.getDate() - 1); }
      else if (i === 0) { d.setDate(d.getDate() - 1); }
      else break;
    }
    return n;
  }
  global.PROG = { khatma, khatmaSave, perDay, nextJuz, todaysWird, markWird, streak };

  /* ---------- next prayer ---------- */
  function todayPrayers() {
    const s = UI.settings();
    const now = new Date();
    let p = B.prayerDates(now, s.city.lat, s.city.lon, { method: s.method, asr: s.asr });
    const order = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
    let next = null;
    for (const k of order) { if (p[k] && p[k] > now) { next = { k, at: p[k] }; break; } }
    let tomorrow = false;
    if (!next) {
      const t = new Date(now.getTime() + 86400000);
      const p2 = B.prayerDates(t, s.city.lat, s.city.lon, { method: s.method, asr: s.asr });
      next = { k: 'fajr', at: p2.fajr };
      tomorrow = true;
    }
    return { p, order, next, tomorrow };
  }
  function countdownText(ms) {
    if (ms < 0) ms = 0;
    const m = Math.floor(ms / 60000), h = Math.floor(m / 60);
    const d = Math.floor(h / 24);
    if (d > 0) return B.arNum(d) + ' يوم ' + B.arNum(h % 24) + ' س';
    if (h > 0) return B.arNum(h) + ' س ' + B.arNum(m % 60) + ' د';
    return B.arNum(m) + ' دقيقة';
  }
  function clockOf(d) { return d ? B.fmtTime(d.getHours(), d.getMinutes()) : '—'; }

  /* ---------- home view ---------- */
  let tick = null;
  V.home = function () {
    UI.setBar('البدر', {});
    const s = UI.settings();
    const h = B.hijri(new Date());
    const tp = todayPrayers();
    const w = PROG.todaysWird();
    const last = { s: s.lastSurah || 1, a: s.lastAyah || 1 };
    const su = B.surah(last.s);
    const now = new Date();
    const hour = now.getHours();
    const greet = hour < 5 ? 'طاب سحرك' : hour < 12 ? 'صباح الخير' : hour < 17 ? 'طاب نهارك' : hour < 20 ? 'مساء الخير' : 'طابت ليلتك';

    const wirdHtml = w.juzs.length
      ? '<div class="row" style="justify-content:space-between;align-items:flex-start">' +
      '<div><b>ورد اليوم</b><div class="small muted">' + w.juzs.map(j => 'الجزء ' + B.arNum(j)).join(' و ') + '</div></div>' +
      '<button class="btn gold" id="wirdDone">تم</button></div>'
      : '<div class="row" style="justify-content:space-between"><div><b>ورد اليوم مكتمل</b><div class="small muted">بارك الله فيك</div></div><span class="pill">✓</span></div>';

    UI.view.innerHTML =
      '<div class="card" style="background:linear-gradient(160deg,#15312a,#0f1f1b);border-color:#22463a">' +
      '<div class="spread"><div><div class="small muted">' + greet + '</div>' +
      '<h2 style="font-size:20px;margin-top:2px">' + B.esc(h.label || B.gregLabel(now)) + '</h2></div>' +
      '<div style="text-align:left"><div class="tiny muted">الصلاة القادمة</div>' +
      '<div class="gold" style="font-weight:700;font-size:15px">' + B.PRAYER_NAMES[tp.next.k] + (tp.tomorrow ? ' (غدًا)' : '') + '</div>' +
      '<div class="small muted" id="cd">' + countdownText(tp.next.at - now) + '</div></div></div>' +
      '<div class="row" style="margin-top:14px;justify-content:space-between;border-top:1px solid #22463a;padding-top:12px">' +
      '<span class="small muted">' + B.esc(s.city.name) + '</span>' +
      '<span class="small gold">' + B.PRAYER_NAMES[tp.next.k] + ' ' + clockOf(tp.next.at) + '</span></div></div>' +

      '<div class="card" id="cont">' +
      '<div class="spread"><div><div class="tiny muted">متابعة القراءة</div>' +
      '<b style="font-size:16px">سورة ' + B.esc(su.name) + '</b>' +
      '<div class="small muted">الآية ' + B.arNum(last.a) + ' · الجزء ' + B.arNum(B.juzOf(last.s, last.a)) + '</div></div>' +
      '<span class="pill">اقرأ ›</span></div></div>' +

      '<div class="card">' + wirdHtml +
      '<div class="progress" style="margin-top:12px"><span style="width:' + w.pct + '%"></span></div>' +
      '<div class="spread" style="margin-top:8px"><span class="tiny muted">الختمة ' + B.arNum(w.pct) + '%</span>' +
      '<span class="tiny muted">' + B.arNum(w.total) + ' من ' + B.arNum(30) + ' جزء</span></div></div>' +

      '<div class="grid2" style="margin-top:12px">' +
      tile('#/prayer', 'mosque', 'مواقيت الصلاة', 'اليوم في ' + B.esc(s.city.name)) +
      tile('#/qibla', 'compass', 'القبلة', 'اتجاه الكعبة') +
      tile('#/listen', 'headphones', 'التلاوة', 'استمع للسورة') +
      tile('#/tasbih', 'beads', 'المسبحة', 'عدّ التسبيح') +
      tile('#/names', 'star', 'أسماء الله', 'التسعة والتسعون') +
      '</div>' +

      '<div class="sect">مختصرات</div>' +
      '<div class="list">' +
      '<button class="li" data-go="#/adhkar/1"><span class="n">' + UI.icon('sun') + '</span><span class="t"><b>أذكار الصباح والمساء</b><span>حصن المسلم</span></span><span class="muted">›</span></button>' +
      '<button class="li" data-go="#/adhkar/2"><span class="n">' + UI.icon('moon') + '</span><span class="t"><b>أذكار النوم</b><span>حصن المسلم</span></span><span class="muted">›</span></button>' +
      '<button class="li" data-go="#/bookmarks"><span class="n">' + UI.icon('bookmark') + '</span><span class="t"><b>المحفوظات</b><span>' + B.arNum(UI.bookmarks().length) + ' علامة</span></span><span class="muted">›</span></button>' +
      '<button class="li" data-go="#/search"><span class="n">' + UI.icon('search') + '</span><span class="t"><b>بحث في القرآن</b><span>كلمة أو جزء منها</span></span><span class="muted">›</span></button>' +
      '</div>';

    UI.view.querySelector('#cont').onclick = () => UI.go('#/read/' + last.s + '/' + last.a);
    const wd = UI.view.querySelector('#wirdDone');
    if (wd) wd.onclick = () => { w.juzs.forEach(PROG.markWird); UI.toast('تم تسجيل ورد اليوم'); UI.render(); };
    UI.view.querySelectorAll('[data-go]').forEach(b => b.onclick = () => UI.go(b.dataset.go));

    clearInterval(tick);
    tick = setInterval(() => {
      const cd = document.getElementById('cd');
      if (!cd) { clearInterval(tick); return; }
      cd.textContent = countdownText(tp.next.at - new Date());
    }, 20000);
  };

  function tile(href, icon, title, sub) {
    return '<button class="tile" data-go="' + href + '"><span class="ic">' + UI.icon(icon) + '</span><b>' + title + '</b><span>' + sub + '</span></button>';
  }

  /* ---------- khatma view ---------- */
  V.khatma = function () {
    UI.setBar('الختمة', { back: true });
    const k = PROG.khatma();
    const pct = Math.round(k.done.length / 30 * 100);
    const daysLeft = Math.max(0, k.days - Math.floor((Date.now() - new Date(k.start).getTime()) / 86400000));
    let html = '<div class="card"><div class="spread"><b>ختمة القرآن</b><span class="pill">' + B.arNum(pct) + '%</span></div>' +
      '<div class="progress" style="margin:12px 0 8px"><span style="width:' + pct + '%"></span></div>' +
      '<div class="spread small muted"><span>' + B.arNum(k.done.length) + ' جزء مكتمل</span><span>باقٍ ' + B.arNum(daysLeft) + ' يوم</span></div>' +
      '<div class="row" style="margin-top:12px;gap:8px"><span class="tiny muted">الخطة</span>' +
      '<select id="kd">' + [10, 15, 20, 30, 60].map(n => '<option value="' + n + '"' + (k.days === n ? ' selected' : '') + '>' + B.arNum(n) + ' يوم</option>').join('') + '</select>' +
      '<button class="btn" id="kreset" style="margin-right:auto">بدء ختمة جديدة</button></div></div>';
    html += '<div class="sect">الأجزاء</div><div class="grid2">';
    for (let j = 1; j <= 30; j++) {
      const done = k.done.includes(j);
      html += '<button class="tile jz" data-j="' + j + '" style="' + (done ? 'border-color:rgba(31,111,92,.6);background:rgba(31,111,92,.14)' : '') + '">' +
        '<div class="spread" style="width:100%"><b>الجزء ' + B.arNum(j) + '</b><span class="' + (done ? 'gold' : 'muted') + '">' + (done ? '✓' : '›') + '</span></div></button>';
    }
    html += '</div>';
    UI.view.innerHTML = html;
    UI.view.querySelectorAll('.jz').forEach(b => b.onclick = () => UI.go('#/juz/' + b.dataset.j));
    UI.view.querySelector('#kd').onchange = e => {
      k.days = parseInt(e.target.value, 10); PROG.khatmaSave(k); UI.saveSettings({ khatmaDays: k.days }); UI.render();
    };
    UI.view.querySelector('#kreset').onclick = () => UI.confirmSheet('ختمة جديدة', 'سيتم تصفير كل الأجزاء المكتملة والبدء من جديد.', 'ابدأ', () => {
      PROG.khatmaSave({ start: B.dayKey(), days: k.days, done: [], log: {} }); UI.render();
    });
  };

  /* ---------- bookmarks ---------- */
  V.bookmarks = function () {
    UI.setBar('المحفوظات', { back: true });
    const list = UI.bookmarks();
    const fav = UI.favs();
    let html = '<div class="sect">آيات محفوظة</div>';
    if (!list.length) html += '<div class="empty">لا توجد آيات محفوظة بعد.<br><span class="tiny">اضغط على أي آية في المصحف ثم «حفظ».</span></div>';
    else {
      html += '<div class="list">' + list.map(b => {
        const su = B.surah(b.s);
        return '<button class="li" data-s="' + b.s + '" data-a="' + b.a + '"><span class="n">' + B.arNum(b.s) + '</span>' +
          '<span class="t"><b>' + B.esc(su.name) + ' · ' + B.arNum(b.a) + '</b>' +
          '<span style="font-family:AmiriQuran,serif;font-size:16px">' + B.esc(B.verseText(b.s, b.a).slice(0, 60)) + '…</span></span></button>';
      }).join('') + '</div>';
    }
    if (fav.length) {
      html += '<div class="sect">المفضلة</div><div class="list">' + fav.map(f => {
        if (f.type === 'hadith') return '<button class="li" data-h="' + B.esc(f.id) + '"><span class="n">' + UI.icon('list') + '</span><span class="t"><b>' + B.esc(f.title || 'حديث') + '</b><span>' + B.esc(f.sub || '') + '</span></span></button>';
        if (f.type === 'dhikr') return '<button class="li" data-d="' + B.esc(f.id) + '"><span class="n">' + UI.icon('beads') + '</span><span class="t"><b>' + B.esc(f.title || 'ذكر') + '</b><span>ذكر محفوظ</span></span></button>';
        return '';
      }).join('') + '</div>';
    }
    UI.view.innerHTML = html;
    UI.view.querySelectorAll('[data-s]').forEach(b => b.onclick = () => UI.go('#/read/' + b.dataset.s + '/' + b.dataset.a));
    UI.view.querySelectorAll('[data-h]').forEach(b => b.onclick = () => UI.go(b.dataset.h));
    UI.view.querySelectorAll('[data-d]').forEach(b => b.onclick = () => UI.go(b.dataset.d));
  };
})(window);
