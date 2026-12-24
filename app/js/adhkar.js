/* البدر — adhkar (Hisn al-Muslim) */
(function (global) {
  'use strict';
  const B = global.B, UI = global.UI;
  const buzz = B.buzz;
  const V = UI.V;

  const PINNED = [1, 2, 27];

  function counts() { return B.store.get('dhikr', {}); }
  function setCount(cat, idx, n) {
    const all = counts();
    const day = B.dayKey();
    if (!all[day]) all[day] = {};
    if (!all[day][cat]) all[day][cat] = {};
    all[day][cat][idx] = n;
    // keep only today + yesterday
    const keys = Object.keys(all).sort();
    while (keys.length > 2) { delete all[keys.shift()]; }
    B.store.set('dhikr', all);
  }
  function countOf(cat, idx) {
    const all = counts();
    const day = all[B.dayKey()] || {};
    return (day[cat] || {})[idx] || 0;
  }
  function catDone(cat) {
    const c = B.S.adhkar.cats.find(x => x.id === cat);
    if (!c) return 0;
    let done = 0;
    c.items.forEach((it, i) => { if (countOf(cat, i) >= (it.c || 1)) done++; });
    return done;
  }

  V.adhkar = function () {
    UI.setBar('الأذكار', {});
    const cats = B.S.adhkar.cats;
    const pinned = PINNED.map(id => cats.find(c => c.id === id)).filter(Boolean);
    let html = '<div class="sect" style="margin-top:4px">الأقسام الأساسية</div><div class="list">';
    pinned.forEach(c => {
      const done = catDone(c.id);
      html += '<button class="li" data-c="' + c.id + '"><span class="n">' + (c.id === 1 ? '☀' : c.id === 2 ? '☾' : '🕌') + '</span>' +
        '<span class="t"><b>' + B.esc(c.name) + '</b><span>' + B.arNum(c.items.length) + ' ذكر · ' + B.arNum(done) + ' مكتمل</span></span>' +
        '<span class="muted">›</span></button>';
    });
    html += '</div><div class="sect">كل الأذكار</div><div class="list">';
    cats.filter(c => !PINNED.includes(c.id)).forEach(c => {
      html += '<button class="li" data-c="' + c.id + '"><span class="n">' + B.arNum(c.id) + '</span>' +
        '<span class="t"><b>' + B.esc(c.name) + '</b><span>' + B.arNum(c.items.length) + ' ذكر</span></span>' +
        '<span class="muted">›</span></button>';
    });
    html += '</div><div class="credit" style="margin-top:14px">المصدر: حصن المسلم للقحطاني.</div>';
    UI.view.innerHTML = html;
    UI.view.querySelectorAll('[data-c]').forEach(b => b.onclick = () => UI.go('#/adhkar/' + b.dataset.c));
  };

  V.adhkarCat = function (rest) {
    const id = parseInt(rest[0] || 1, 10) || 1;
    const c = B.S.adhkar.cats.find(x => x.id === id);
    if (!c) { UI.go('#/adhkar'); return; }
    UI.setBar(c.name, {
      back: true, action: {
        icon: UI.icon('refresh'), fn: () => UI.confirmSheet('تصفير العدادات', 'سيتم تصفير عدادات هذا القسم.', 'صفّر', () => {
          c.items.forEach((it, i) => setCount(id, i, 0)); UI.render();
        })
      }
    });
    let html = '';
    c.items.forEach((it, i) => {
      const cur = Math.min(countOf(id, i), it.c || 1);
      const done = cur >= (it.c || 1);
      html += '<div class="dhikr"><div class="body">' + B.esc(it.t) + '</div>' +
        '<div class="foot"><span class="tiny muted">' + (it.c > 1 ? 'يُقال ' + B.arNum(it.c) + ' مرة' : 'مرة واحدة') + '</span>' +
        '<button class="counter' + (done ? ' done' : '') + '" data-i="' + i + '">' +
        (done ? '✓ تم' : B.arNum(cur) + ' / ' + B.arNum(it.c || 1)) + '</button></div></div>';
    });
    html += '<div class="credit">المصدر: حصن المسلم — سعيد بن علي بن وهف القحطاني.</div>';
    UI.view.innerHTML = html;
    UI.view.querySelectorAll('.counter').forEach(btn => {
      btn.onclick = () => {
        const i = +btn.dataset.i;
        const it = c.items[i];
        const target = it.c || 1;
        let cur = countOf(id, i);
        cur = Math.min(cur + 1, target);
        setCount(id, i, cur);
        const done = cur >= target;
        btn.classList.toggle('done', done);
        btn.textContent = done ? '✓ تم' : B.arNum(cur) + ' / ' + B.arNum(target);
        if (done) buzz(35);
      };
    });
  };
})(window);
