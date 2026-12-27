/* البدر — Quran: index, juz, reader, search */
(function (global) {
  'use strict';
  const B = global.B, UI = global.UI;
  const V = UI.V;
  const AR_ORD = n => B.arNum(n);

  /* ---------- index ---------- */
  let idxTab = 'surah';
  V.quran = function () {
    UI.setBar('القرآن الكريم', { action: { icon: UI.icon('search'), fn: () => UI.go('#/search') } });
    const s = UI.settings();
    const su = B.surah(s.lastSurah || 1);
    let html = '<div class="card" id="cont" style="border-color:#22463a">' +
      '<div class="spread"><div><div class="tiny muted">متابعة القراءة</div>' +
      '<b>سورة ' + B.esc(su.name) + ' · ' + AR_ORD(s.lastAyah || 1) + '</b></div><span class="pill">اقرأ ›</span></div></div>' +
      '<div class="row" style="margin:16px 0 10px;gap:8px">' +
      '<button class="btn' + (idxTab === 'surah' ? ' gold' : '') + '" id="tS">السور</button>' +
      '<button class="btn' + (idxTab === 'juz' ? ' gold' : '') + '" id="tJ">الأجزاء</button>' +
      '<button class="btn" id="tB" style="margin-right:auto">المحفوظات</button></div>';

    if (idxTab === 'surah') {
      html += '<div class="list">';
      B.S.quran.surahs.forEach(su2 => {
        html += '<button class="li" data-s="' + su2.n + '"><span class="n">' + AR_ORD(su2.n) + '</span>' +
          '<span class="t"><b>سورة ' + B.esc(su2.name) + '</b><span>' +
          (su2.type === 'Meccan' ? 'مكية' : 'مدنية') + ' · ' + AR_ORD(su2.ayahs.length) + ' آية</span></span>' +
          '<span class="tiny muted">' + AR_ORD(B.juzOf(su2.n, 1)) + '</span></button>';
      });
      html += '</div>';
    } else {
      html += '<div class="grid2">';
      B.S.quran.juz.forEach(j => {
        const su2 = B.surah(j.s);
        html += '<button class="tile" data-j="' + j.n + '"><div class="spread" style="width:100%">' +
          '<b>الجزء ' + AR_ORD(j.n) + '</b><span class="tiny muted">›</span></div>' +
          '<span>يبدأ من ' + B.esc(su2.name) + ' ' + AR_ORD(j.a) + '</span></button>';
      });
      html += '</div>';
    }
    UI.view.innerHTML = html;
    const c = UI.view.querySelector('#cont'); if (c) c.onclick = () => UI.go('#/read/' + s.lastSurah + '/' + (s.lastAyah || 1));
    UI.view.querySelector('#tS').onclick = () => { idxTab = 'surah'; UI.render(); };
    UI.view.querySelector('#tJ').onclick = () => { idxTab = 'juz'; UI.render(); };
    UI.view.querySelector('#tB').onclick = () => UI.go('#/bookmarks');
    UI.view.querySelectorAll('[data-s]').forEach(b => b.onclick = () => UI.go('#/read/' + b.dataset.s));
    UI.view.querySelectorAll('[data-j]').forEach(b => b.onclick = () => UI.go('#/juz/' + b.dataset.j));
  };

  /* ---------- helpers ---------- */
  function ayahHtml(s, a, marked) {
    const t = B.verseText(s, a);
    const bm = UI.isBookmarked(s, a);
    return '<span class="ayah' + (bm ? ' bookmarked' : '') + '" data-s="' + s + '" data-a="' + a + '">' +
      B.esc(t) + '<span class="num">' + AR_ORD(a) + '</span></span> ';
  }
  function saveLast(s, a) {
    const st = UI.settings();
    if (st.lastSurah === s && st.lastAyah === a) return;
    UI.saveSettings({ lastSurah: s, lastAyah: a });
  }

  /* ---------- reader: single surah ---------- */
  V.read = function (rest) {
    const s = parseInt(rest[0] || 1, 10) || 1;
    const a = parseInt(rest[1] || 0, 10) || 0;
    const su = B.surah(s);
    if (!su) { UI.go('#/quran'); return; }
    UI.setBar('سورة ' + su.name, { back: true, action: { icon: '▶', fn: () => global.AUDIO.play(s) } });
    let html = '<div class="surah-head"><h2>سورة ' + B.esc(su.name) + '</h2>' +
      '<div class="meta">' + (su.type === 'Meccan' ? 'مكية' : 'مدنية') + ' · ' + AR_ORD(su.ayahs.length) + ' آية · الجزء ' + AR_ORD(B.juzOf(s, 1)) + '</div></div>';
    if (s !== 1 && s !== 9) html += '<div class="basmala">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>';
    html += '<div class="qtext" id="qt">';
    for (let i = 1; i <= su.ayahs.length; i++) html += ayahHtml(s, i);
    html += '</div>';
    html += '<div class="readbar"><button class="btn" id="listenBtn">▶ اسمع</button>' +
      '<button class="btn" id="bmk">حفظ الموضع</button>' +
      '<button class="btn" id="nextS">السورة التالية</button></div>';
    UI.view.classList.add('flush');
    UI.view.innerHTML = html;

    UI.view.querySelector('#listenBtn').onclick = () => { global.AUDIO.play(s); };
    UI.view.querySelector('#nextS').onclick = () => s < 114 && UI.go('#/read/' + (s + 1));
    UI.view.querySelector('#bmk').onclick = () => {
      const on = UI.toggleBookmark(s, a || 1);
      UI.toast(on ? 'تم حفظ الموضع' : 'تم إزالة الموضع');
      UI.render();
    };
    bindAyahs();
    if (a) {
      const t = UI.view.querySelector('.ayah[data-a="' + a + '"]');
      if (t) { t.classList.add('on'); setTimeout(() => t.scrollIntoView({ block: 'center' }), 60); }
      saveLast(s, a);
    }
    observePosition();
  };

  /* ---------- reader: whole juz ---------- */
  V.juz = function (rest) {
    const n = parseInt(rest[0] || 1, 10) || 1;
    const r = B.juzRange(n);
    UI.setBar('الجزء ' + AR_ORD(n), { back: true, action: { icon: 'A', fn: fontSheet } });
    let html = '<div class="surah-head"><h2>الجزء ' + AR_ORD(n) + '</h2>' +
      '<div class="meta">من ' + B.esc(B.surah(B.fromGlobal(r.from).s).name) + ' ' + AR_ORD(B.fromGlobal(r.from).a) +
      ' إلى ' + B.esc(B.surah(B.fromGlobal(r.to).s).name) + ' ' + AR_ORD(B.fromGlobal(r.to).a) + '</div></div><div class="qtext">';
    let lastS = 0;
    for (let g = r.from; g <= r.to; g++) {
      const v = B.fromGlobal(g);
      if (v.s !== lastS) {
        const su = B.surah(v.s);
        html += '</div><div class="surahsep">سورة ' + B.esc(su.name) + '</div>';
        if (v.s !== 1 && v.s !== 9) html += '<div class="basmala">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>';
        html += '<div class="qtext">';
        lastS = v.s;
      }
      html += ayahHtml(v.s, v.a);
    }
    html += '</div><div class="readbar"><button class="btn" id="prevJ">الجزء السابق</button>' +
      '<button class="btn" id="nextJ">الجزء التالي</button></div>';
    UI.view.classList.add('flush');
    UI.view.innerHTML = html;
    UI.view.querySelector('#prevJ').onclick = () => n > 1 && UI.go('#/juz/' + (n - 1));
    UI.view.querySelector('#nextJ').onclick = () => n < 30 && UI.go('#/juz/' + (n + 1));
    bindAyahs();
    observePosition();
  };

  function observePosition() {
    const nodes = UI.view.querySelectorAll('.ayah');
    if (!nodes.length || !('IntersectionObserver' in window)) return;
    let best = null;
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) best = en.target; });
      if (best) saveLast(+best.dataset.s, +best.dataset.a);
    }, { rootMargin: '-45% 0px -45% 0px' });
    nodes.forEach(n => io.observe(n));
    // clean up when the view is replaced
    const kill = new MutationObserver(() => {
      if (!document.body.contains(nodes[0])) { io.disconnect(); kill.disconnect(); }
    });
    kill.observe(UI.view, { childList: true });
  }

  function bindAyahs() {
    UI.view.querySelectorAll('.ayah').forEach(node => {
      node.onclick = () => {
        const s = +node.dataset.s, a = +node.dataset.a;
        const su = B.surah(s);
        const bm = UI.isBookmarked(s, a);
        const card = UI.sheet(
          '<h3>سورة ' + B.esc(su.name) + ' · الآية ' + AR_ORD(a) + '</h3>' +
          '<div style="font-family:AmiriQuran,serif;font-size:21px;line-height:2;margin-bottom:14px">' + B.esc(B.verseText(s, a)) + '</div>' +
          '<button class="sheet-item" id="sTaf">' + UI.icon('book') + ' التفسير الميسر</button>' +
          '<button class="sheet-item" id="sBm">' + UI.icon('bookmark') + (bm ? ' إزالة الحفظ' : ' حفظ الآية') + '</button>' +
          '<button class="sheet-item" id="sCopy">' + UI.icon('copy') + ' نسخ الآية</button>' +
          '<button class="sheet-item" id="sGo">' + UI.icon('arrow') + ' اقرأ من هنا</button>'
        );
        card.querySelector('#sTaf').onclick = () => { UI.closeSheet(); UI.go('#/tafsir/' + s + '/' + a); };
        card.querySelector('#sBm').onclick = () => {
          const on = UI.toggleBookmark(s, a);
          UI.closeSheet(); UI.toast(on ? 'تم الحفظ' : 'تمت الإزالة'); UI.render();
        };
        card.querySelector('#sCopy').onclick = () => {
          const txt = B.verseText(s, a) + ' [سورة ' + su.name + ': ' + a + ']';
          if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => UI.toast('تم النسخ'), () => UI.toast('تعذر النسخ'));
          else UI.toast('النسخ غير متاح');
          UI.closeSheet();
        };
        card.querySelector('#sGo').onclick = () => { UI.closeSheet(); UI.go('#/read/' + s + '/' + a); };
      };
    });
  }

  function fontSheet() {
    const s = UI.settings();
    const card = UI.sheet(
      '<h3>حجم خط المصحف</h3>' +
      '<div class="row" style="gap:10px;justify-content:center;padding:8px 0 16px">' +
      '<button class="btn" id="fDown">أ−</button>' +
      '<div class="gold" style="font-weight:700;font-size:18px" id="fVal">' + Math.round(s.fontSize * 100) + '%</div>' +
      '<button class="btn" id="fUp">أ+</button></div>' +
      '<button class="sheet-item" id="fTheme">' + (s.theme === 'dark' ? '☀ الوضع الفاتح' : '☾ الوضع الليلي') + '</button>'
    );
    const upd = () => {
      const cur = UI.settings().fontSize;
      card.querySelector('#fVal').textContent = Math.round(cur * 100) + '%';
    };
    card.querySelector('#fDown').onclick = () => { UI.saveSettings({ fontSize: Math.max(0.8, +(UI.settings().fontSize - 0.1).toFixed(2)) }); upd(); };
    card.querySelector('#fUp').onclick = () => { UI.saveSettings({ fontSize: Math.min(1.8, +(UI.settings().fontSize + 0.1).toFixed(2)) }); upd(); };
    card.querySelector('#fTheme').onclick = () => {
      const t = UI.settings().theme === 'dark' ? 'light' : 'dark';
      UI.saveSettings({ theme: t }); UI.closeSheet(); UI.toast(t === 'dark' ? 'الوضع الليلي' : 'الوضع الفاتح');
    };
  }

  /* ---------- tafsir ---------- */
  V.tafsir = function (rest) {
    const s = +rest[0], a = +rest[1];
    const su = B.surah(s);
    UI.setBar('التفسير الميسر', { back: true });
    const t = B.tafsir(s, a);
    UI.view.innerHTML =
      '<div class="card"><div class="tiny muted">سورة ' + B.esc(su.name) + ' · الآية ' + AR_ORD(a) + '</div>' +
      '<div style="font-family:AmiriQuran,serif;font-size:23px;line-height:2.05;margin:10px 0 14px">' + B.esc(B.verseText(s, a)) + '</div>' +
      '<div class="progress" style="height:1px;background:var(--line)"></div>' +
      '<p style="margin:14px 0 0;line-height:2">' + B.esc(t || 'لا يوجد تفسير لهذه الآية في المصدر.') + '</p></div>' +
      '<div class="credit" style="margin-top:12px">المصدر: التفسير الميسر، مجمع الملك فهد لطباعة المصحف الشريف.</div>' +
      '<div class="row" style="margin-top:14px;gap:8px"><button class="btn" id="prevA">الآية السابقة</button>' +
      '<button class="btn" id="nextA">الآية التالية</button></div>';
    UI.view.querySelector('#prevA').onclick = () => {
      if (a > 1) UI.go('#/tafsir/' + s + '/' + (a - 1));
      else if (s > 1) UI.go('#/tafsir/' + (s - 1) + '/' + B.surah(s - 1).ayahs.length);
    };
    UI.view.querySelector('#nextA').onclick = () => {
      if (a < su.ayahs.length) UI.go('#/tafsir/' + s + '/' + (a + 1));
      else if (s < 114) UI.go('#/tafsir/' + (s + 1) + '/1');
    };
  };

  /* ---------- search ---------- */
  V.search = function () {
    UI.setBar('بحث في القرآن', { back: true });
    UI.view.innerHTML =
      '<div class="searchbox"><span class="muted">' + UI.icon('search') + '</span><input id="q" type="search" placeholder="اكتب كلمة، مثل: الصبر" autocomplete="off"></div>' +
      '<div id="res" style="margin-top:14px"></div>';
    const input = UI.view.querySelector('#q');
    const res = UI.view.querySelector('#res');
    let t = null;
    const run = () => {
      const q = input.value.trim();
      if (q.length < 2) { res.innerHTML = '<div class="empty">اكتب حرفين على الأقل.</div>'; return; }
      const hits = B.searchVerses(q, 80);
      if (!hits.length) { res.innerHTML = '<div class="empty">لا توجد نتائج مطابقة.</div>'; return; }
      res.innerHTML = '<div class="tiny muted" style="margin-bottom:8px">' + B.arNum(hits.length) + ' نتيجة</div><div class="list">' +
        hits.map(h => {
          const su = B.surah(h.s);
          return '<button class="hit" data-s="' + h.s + '" data-a="' + h.a + '">' +
            '<div class="ref">سورة ' + B.esc(su.name) + ' · ' + B.arNum(h.a) + '</div>' +
            '<div class="txt">' + highlight(h.text, q) + '</div></button>';
        }).join('') + '</div>';
      res.querySelectorAll('[data-s]').forEach(b => b.onclick = () => UI.go('#/read/' + b.dataset.s + '/' + b.dataset.a));
    };
    input.oninput = () => { clearTimeout(t); t = setTimeout(run, 180); };
    input.focus();
    run();
  };

  function highlight(text, q) {
    const nq = B.normalize(q);
    if (!nq) return B.esc(text);
    const words = nq.split(' ').filter(Boolean);
    let out = B.esc(text);
    words.forEach(w => {
      if (w.length < 2) return;
      // naive but effective: match on the diacritic-free form
      const plain = B.stripDiacritics(text);
      const idx = B.normalize(plain).indexOf(w);
      if (idx > -1) {
        const m = plain.slice(idx, idx + w.length);
        if (m && out.indexOf(B.esc(m)) > -1) out = out.replace(B.esc(m), '<mark>' + B.esc(m) + '</mark>');
      }
    });
    return out;
  }
})(window);
