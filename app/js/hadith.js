/* البدر — hadith: Nawawi 40, Bukhari, Muslim */
(function (global) {
  'use strict';
  const B = global.B, UI = global.UI;
  const V = UI.V;

  let tab = 'nawawi';
  const idxCache = {};

  function normIndex(key) {
    if (idxCache[key]) return idxCache[key];
    const src = key === 'bukhari' ? B.S.bukhari : B.S.muslim;
    idxCache[key] = src.items.map(it => B.normalize(it[2]));
    return idxCache[key];
  }

  V.hadith = function () {
    UI.setBar('الحديث', {});
    let html = '<div class="row" style="gap:8px;margin-bottom:14px">' +
      ['nawawi', 'bukhari', 'muslim'].map(k => {
        const label = k === 'nawawi' ? 'الأربعون' : k === 'bukhari' ? 'البخاري' : 'مسلم';
        return '<button class="btn' + (tab === k ? ' gold' : '') + '" data-t="' + k + '">' + label + '</button>';
      }).join('') +
      '<button class="btn" id="hSearch" style="margin-right:auto">' + UI.icon('search') + '</button></div>';

    if (tab === 'nawawi') {
      html += '<div class="list">' + B.S.nawawi.hadiths.map(h => {
        const plain = B.stripDiacritics(h.t);
        return '<button class="li" data-n="' + h.n + '"><span class="n">' + B.arNum(h.n) + '</span>' +
          '<span class="t"><b>' + B.esc(plain.slice(0, 62)) + '…</b><span>الحديث ' + B.arNum(h.n) + ' من الأربعين النووية</span></span></button>';
      }).join('') + '</div>';
    } else if (!(tab === 'bukhari' ? B.S.bukhari : B.S.muslim)) {
      B.loadHadith().then(() => UI.render()).catch(() => { });
      html += '<div class="empty">النص الكامل لصحيح ' + (tab === 'bukhari' ? 'البخاري' : 'مسلم') +
        ' مضمَّن في نسخة التطبيق المثبَّتة على الهاتف (٢٠ ميجابايت).<br><span class="tiny">هذه الصفحة تحمل المصحف والتفسير والأذكار والأربعين النووية.</span></div>';
    } else {
      const src = tab === 'bukhari' ? B.S.bukhari : B.S.muslim;
      html += '<div class="list">' + src.books.map((b, i) => {
        const n = src.items.filter(it => it[0] === i).length;
        return '<button class="li" data-b="' + i + '"><span class="n">' + B.arNum(i + 1) + '</span>' +
          '<span class="t"><b>' + B.esc(b.name) + '</b><span>' + B.arNum(n) + ' حديث</span></span><span class="muted">›</span></button>';
      }).join('') + '</div>';
    }
    html += '<div class="credit" style="margin-top:14px">المصادر: الأربعون النووية، صحيح البخاري، صحيح مسلم — النص العربي الكامل.</div>';
    UI.view.innerHTML = html;
    UI.view.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; UI.render(); });
    UI.view.querySelector('#hSearch').onclick = () => UI.go('#/hsearch');
    UI.view.querySelectorAll('[data-n]').forEach(b => b.onclick = () => UI.go('#/hadith/nawawi/' + b.dataset.n));
    UI.view.querySelectorAll('[data-b]').forEach(b => b.onclick = () => UI.go('#/hbook/' + tab + '/' + b.dataset.b));
  };

  V.hbook = function (rest) {
    const key = rest[0], bi = parseInt(rest[1], 10);
    const src = key === 'bukhari' ? B.S.bukhari : B.S.muslim;
    const book = src.books[bi];
    if (!book) { UI.go('#/hadith'); return; }
    UI.setBar(book.name, { back: true });
    const items = src.items.filter(it => it[0] === bi);
    UI.view.innerHTML = '<div class="tiny muted" style="margin-bottom:8px">' + B.arNum(items.length) + ' حديث</div><div class="list">' +
      items.map(it => {
        const plain = B.stripDiacritics(it[2]);
        return '<button class="li" data-n="' + it[1] + '"><span class="n">' + B.arNum(it[1]) + '</span>' +
          '<span class="t"><b>' + B.esc(plain.slice(0, 70)) + '…</b><span>حديث ' + B.arNum(it[1]) + '</span></span></button>';
      }).join('') + '</div>';
    UI.view.querySelectorAll('[data-n]').forEach(b => b.onclick = () => UI.go('#/hadith/' + key + '/' + b.dataset.n));
  };

  V.hadithDetail = function (rest) {
    const key = rest[0], num = parseInt(rest[1], 10);
    let text = '', title = '', sub = '';
    if (key === 'nawawi') {
      const h = B.S.nawawi.hadiths.find(x => x.n === num);
      if (!h) { UI.go('#/hadith'); return; }
      text = h.t; title = 'الحديث ' + B.arNum(h.n); sub = 'الأربعون النووية';
    } else {
      const src = key === 'bukhari' ? B.S.bukhari : B.S.muslim;
      const it = src.items.find(x => x[1] === num && (rest[2] === undefined || x[0] === +rest[2]));
      const found = it || src.items.find(x => x[1] === num);
      if (!found) { UI.go('#/hadith'); return; }
      const book = src.books[found[0]];
      text = found[2];
      title = 'حديث ' + B.arNum(found[1]);
      sub = (key === 'bukhari' ? 'صحيح البخاري' : 'صحيح مسلم') + ' — ' + (book ? book.name : '');
    }
    const id = '#/hadith/' + key + '/' + num;
    const fav = UI.isFav('hadith', id);
    UI.setBar(title, { back: true, action: { icon: UI.icon('star', fav ? 'faved' : ''), fn: () => { UI.toggleFav('hadith', id, { title, sub }); UI.render(); } } });
    UI.view.innerHTML =
      '<div class="card"><div class="tiny muted" style="margin-bottom:8px">' + B.esc(sub) + '</div>' +
      '<div style="font-family:AmiriQuran,serif;font-size:22px;line-height:2.1;text-align:justify">' + B.esc(text) + '</div></div>' +
      '<div class="row" style="margin-top:12px;gap:8px">' +
      '<button class="btn" id="copy">' + UI.icon('copy') + ' نسخ</button>' +
      '<button class="btn" id="fav">' + (fav ? '★ في المفضلة' : '☆ أضف للمفضلة') + '</button></div>' +
      '<div class="credit" style="margin-top:12px">المصدر: ' + B.esc(sub) + ' · رقم الحديث ' + B.arNum(num) + '</div>';
    UI.view.querySelector('#copy').onclick = () => {
      const txt = text + '\n[' + sub + ' — حديث ' + num + ']';
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => UI.toast('تم النسخ'), () => UI.toast('تعذر النسخ'));
      else UI.toast('النسخ غير متاح');
    };
    UI.view.querySelector('#fav').onclick = () => { UI.toggleFav('hadith', id, { title, sub }); UI.render(); };
  };

  /* ---------- search across collections ---------- */
  V.hsearch = function () {
    UI.setBar('بحث في الحديث', { back: true });
    UI.view.innerHTML = '<div class="searchbox"><span class="muted">' + UI.icon('search') + '</span>' +
      '<input id="q" type="search" placeholder="اكتب كلمة في متن الحديث" autocomplete="off"></div>' +
      '<div class="tiny muted" style="margin:10px 0">يشمل الأربعين النووية وصحيحي البخاري ومسلم.</div><div id="res"></div>';
    const input = UI.view.querySelector('#q'), res = UI.view.querySelector('#res');
    let t = null;
    const run = () => {
      const q = B.normalize(input.value.trim());
      if (q.length < 3) { res.innerHTML = '<div class="empty">اكتب ٣ أحرف على الأقل.</div>'; return; }
      const out = [];
      B.S.nawawi.hadiths.forEach(h => {
        if (B.normalize(h.t).includes(q)) out.push({ key: 'nawawi', n: h.n, text: h.t, sub: 'الأربعون النووية' });
      });
      ['bukhari', 'muslim'].forEach(key => {
        const src = key === 'bukhari' ? B.S.bukhari : B.S.muslim;
        if (!src) return;
        const idx = normIndex(key);
        for (let i = 0; i < idx.length && out.length < 60; i++) {
          if (idx[i].includes(q)) {
            const it = src.items[i];
            out.push({ key, n: it[1], b: it[0], text: it[2], sub: (key === 'bukhari' ? 'البخاري' : 'مسلم') + ' — ' + src.books[it[0]].name });
            if (out.length >= 60) break;
          }
        }
      });
      if (!out.length) { res.innerHTML = '<div class="empty">لا توجد نتائج.</div>'; return; }
      res.innerHTML = '<div class="tiny muted" style="margin-bottom:8px">' + B.arNum(out.length) + ' نتيجة</div><div class="list">' +
        out.map((o, i) => '<button class="hit" data-i="' + i + '"><div class="ref">' + B.esc(o.sub) + ' · ' + B.arNum(o.n) + '</div>' +
          '<div style="font-family:AmiriQuran,serif;font-size:17px;line-height:1.9">' + B.esc(B.stripDiacritics(o.text).slice(0, 140)) + '…</div></button>').join('') + '</div>';
      res.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
        const o = out[+b.dataset.i];
        UI.go('#/hadith/' + o.key + '/' + o.n + (o.b !== undefined ? '/' + o.b : ''));
      });
    };
    input.oninput = () => { clearTimeout(t); t = setTimeout(run, 200); };
    input.focus();
  };
})(window);
