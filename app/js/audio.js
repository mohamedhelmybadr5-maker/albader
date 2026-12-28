/* البدر — مشغل التلاوة */
(function (global) {
  'use strict';
  const B = global.B, UI = global.UI;

  const NATIVE = !!(window.flutter_inappwebview && window.flutter_inappwebview.callHandler);

  function nativeCall(op, n) {
    try { window.flutter_inappwebview.callHandler('badrAudio', { op: op, n: n || 0 }); } catch (e) { }
  }
  window.BADR_NATIVE = function (st) {
    A.cur = st.cur || A.cur;
    A.playing = !!st.playing;
    A.nativePos = (st.position || 0) / 1000;
    A.nativeDur = (st.duration || 0) / 1000;
    if (st.repeat !== undefined) A.repeat = !!st.repeat;
    if (A.cur) savePos(A.cur, A.nativePos);
    paint();
  };
  window.BADR_AUDIO_ERROR = function (msg) {
    UI.toast('تعذر تشغيل التلاوة');
    A.playing = false;
    paint();
  };

  const A = {
    el: null,
    bar: null,
    cur: 0,
    playing: false,
    repeat: false,
    rate: 1,
    timer: null,
    missing: {}
  };

  function audioEl() {
    if (!A.el) {
      const el = document.createElement('audio');
      el.preload = 'metadata';
      el.setAttribute('playsinline', '');
      el.addEventListener('timeupdate', onTime);
      el.addEventListener('ended', onEnded);
      el.addEventListener('play', () => { A.playing = true; paint(); });
      el.addEventListener('pause', () => { A.playing = false; paint(); });
      el.addEventListener('error', onError);
      el.style.display = 'none';
      document.body.appendChild(el);
      A.el = el;
    }
    return A.el;
  }

  function src(n) { return './audio/' + String(n).padStart(3, '0') + '.ogg'; }
  function fmt(t) {
    if (!isFinite(t)) return '٠:٠٠';
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return B.arNum(m + ':' + (s < 10 ? '0' + s : s));
  }

  function savedPos(n) {
    const st = B.store.get('audioPos', {});
    return st[n] || 0;
  }
  function savePos(n, t) {
    if (!n || !isFinite(t) || t < 1) return;
    const st = B.store.get('audioPos', {});
    st[n] = Math.floor(t);
    B.store.set('audioPos', st);
  }

  function play(n, startAt) {
    if (NATIVE) {
      A.cur = n;
      UI.saveSettings({ lastAudio: n });
      nativeCall('play', n);
      paint();
      return;
    }
    const el = audioEl();
    const su = B.surah(n);
    if (!su) return;
    if (A.cur !== n) {
      savePos(A.cur, el.currentTime);
      A.cur = n;
      el.src = src(n);
      const pos = (startAt != null) ? startAt : savedPos(n);
      if (pos > 3) {
        el.addEventListener('loadedmetadata', function once() {
          el.removeEventListener('loadedmetadata', once);
          try { el.currentTime = Math.min(pos, (el.duration || pos) - 2); } catch (e) { }
        });
      }
    } else if (startAt != null) {
      try { el.currentTime = startAt; } catch (e) { }
    }
    el.playbackRate = A.rate;
    el.play().then(() => { A.playing = true; paint(); }).catch(() => {
      UI.toast('تعذر تشغيل التلاوة');
    });
    mediaSession(n);
    UI.saveSettings({ lastAudio: n });
    paint();
  }

  function toggle() {
    if (NATIVE) {
      if (!A.cur) { UI.go('#/listen'); return; }
      nativeCall(A.playing ? 'pause' : 'resume');
      return;
    }
    const el = audioEl();
    if (!A.cur) { UI.go('#/listen'); return; }
    if (el.paused) play(A.cur); else el.pause();
  }

  function stop() {
    if (NATIVE) { nativeCall('stop'); A.playing = false; paint(); return; }
    const el = audioEl();
    savePos(A.cur, el.currentTime);
    el.pause();
    A.playing = false;
    paint();
  }

  function next() {
    if (NATIVE) { nativeCall('next'); return; }
    const n = A.cur < 114 ? A.cur + 1 : 1;
    play(n, 0);
  }
  function prev() {
    if (NATIVE) { nativeCall('prev'); return; }
    const n = A.cur > 1 ? A.cur - 1 : 114;
    play(n, 0);
  }

  function onTime() {
    paint();
    if (A.el && A.cur && Math.floor(A.el.currentTime) % 10 === 0) savePos(A.cur, A.el.currentTime);
  }
  function onEnded() {
    savePos(A.cur, 0);
    if (A.repeat) { play(A.cur, 0); return; }
    if (A.cur < 114) play(A.cur + 1, 0);
    else { A.playing = false; paint(); }
  }
  function onError() {
    const n = A.cur;
    A.missing[n] = true;
    A.playing = false;
    paint();
    UI.toast('ملف السورة غير متاح في هذه النسخة');
  }

  function mediaSession(n) {
    if (!('mediaSession' in navigator)) return;
    const su = B.surah(n);
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: 'سورة ' + su.name,
        artist: 'مشاري راشد العفاسي',
        album: 'القرآن الكريم — البدر',
        artwork: [
          { src: './icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: './icons/icon-512.png', sizes: '512x512', type: 'image/png' }
        ]
      });
      navigator.mediaSession.setActionHandler('play', () => play(A.cur));
      navigator.mediaSession.setActionHandler('pause', () => stop());
      navigator.mediaSession.setActionHandler('nexttrack', next);
      navigator.mediaSession.setActionHandler('previoustrack', prev);
    } catch (e) { }
  }

  /* ---------- bar ---------- */
  function ensureBar() {
    if (A.bar) return A.bar;
    const bar = document.createElement('div');
    bar.className = 'player';
    bar.hidden = true;
    document.body.appendChild(bar);
    A.bar = bar;
    bar.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'toggle') toggle();
      else if (act === 'next') next();
      else if (act === 'prev') prev();
      else if (act === 'repeat') {
        if (NATIVE) { nativeCall('repeat'); }
        A.repeat = !A.repeat; paint();
        UI.toast(A.repeat ? 'تكرار السورة: مفعّل' : 'تكرار السورة: متوقف');
      }
      else if (act === 'close') { stop(); A.cur = 0; paint(); }
      else if (act === 'open') UI.go('#/read/' + A.cur);
    });
    bar.addEventListener('input', e => {
      if (e.target.id === 'pseek') {
        if (NATIVE) {
          const dur = A.nativeDur || 0;
          nativeCall('seek', Math.round((e.target.value / 1000) * dur * 1000));
        } else if (A.el && isFinite(A.el.duration) && A.el.duration > 0) {
          A.el.currentTime = (e.target.value / 1000) * A.el.duration;
        }
      }
    });
    return bar;
  }

  /* مدد التلاوة بالثواني (من المصدر الأصلي) — تُستخدم إن لم يبلّغ المتصفح عن المدة */
  var DURS = [52,7576,4725,4797,3781,4350,4995,1838,3625,2713,2786,2525,1231,1227,955,2544,1997,2010,1283,1628,1585,1772,1500,1841,1102,1847,1572,1904,1285,1171,715,524,1757,1143,1057,1060,1464,1070,1630,1582,1160,1170,1228,591,650,957,738,722,515,560,545,485,461,483,679,717,823,613,627,451,293,214,258,325,361,372,455,456,406,318,281,335,244,324,212,315,299,292,256,220,158,137,310,160,198,100,108,134,213,120,84,112,65,43,65,95,45,126,60,70,63,63,27,58,49,43,58,25,54,35,42,22,33,50];
  function paint() {
    const bar = ensureBar();
    if (!A.cur) { bar.hidden = true; return; }
    bar.hidden = false;
    const su = B.surah(A.cur);
    let dur = 0, cur = 0;
    if (NATIVE) { dur = A.nativeDur || 0; cur = A.nativePos || 0; }
    else { const el = audioEl(); dur = el.duration || 0; cur = el.currentTime || 0; if (!isFinite(dur) || dur <= 0) dur = DURS[A.cur - 1] || 0; }
    const pct = dur ? (cur / dur) * 1000 : 0;
    bar.innerHTML =
      '<div class="player-row">' +
      '<button class="pbtn" data-act="toggle" aria-label="تشغيل">' + (A.playing ? '❚❚' : '▶') + '</button>' +
      '<button class="pbtn sm" data-act="prev" aria-label="السابقة">⏮</button>' +
      '<button class="pbtn sm" data-act="next" aria-label="التالية">⏭</button>' +
      '<button class="pbtn sm' + (A.repeat ? ' on' : '') + '" data-act="repeat" aria-label="تكرار">↻</button>' +
      '<button class="pname" data-act="open"><b>سورة ' + B.esc(su.name) + '</b>' +
      '<span>' + fmt(cur) + ' / ' + fmt(dur) + '</span></button>' +
      '<button class="pbtn sm" data-act="close" aria-label="إغلاق">✕</button>' +
      '</div>' +
      '<input id="pseek" class="pseek" type="range" min="0" max="1000" value="' + pct + '">';
  }

  /* ---------- listen page ---------- */
  /* ---------- تنزيل التلاوة سورة سورة ---------- */
  const DL = { manifest: false, total: 0, doneBytes: 0, busy: false, paused: false, error: null, state: {}, progress: {} };

  function nativeDl(op, n) {
    try { window.flutter_inappwebview.callHandler('badrDl', { op: op, n: n || 0 }); } catch (e) { }
  }
  function dlCount() {
    let done = 0;
    for (let n = 1; n <= 114; n++) if (DL.state[n] === 'done') done++;
    return done;
  }
  function mb(b) { return B.arNum((b / 1048576).toFixed(b > 104857600 ? 0 : 1)); }
  function dlBadge(n) {
    const st = DL.state[n] || 'none';
    if (st === 'done') return '<span class="dl done" data-dl="' + n + '">✓</span>';
    if (st === 'downloading') return '<span class="dl run">' + B.arNum(Math.round((DL.progress[n] || 0) * 100)) + '٪</span>';
    if (st === 'queued') return '<span class="dl run">بالانتظار</span>';
    if (st === 'error') return '<span class="dl err" data-dl="' + n + '">إعادة</span>';
    return '<span class="dl" data-dl="' + n + '">⬇</span>';
  }
  function dlHeader() {
    const done = dlCount(), pct = Math.round((done / 114) * 100);
    const bytes = DL.total ? mb(DL.doneBytes) + ' / ' + mb(DL.total) + ' م.ب' : mb(DL.doneBytes) + ' م.ب';
    let btn;
    if (DL.busy) btn = '<button class="btn" id="dlPause">إيقاف مؤقت</button>';
    else if (done < 114) btn = '<button class="btn gold" id="dlAll">حمّل الكل</button>';
    else btn = '<span class="pill">مكتملة ✓</span>';
    return '<div class="card"><div class="spread"><div><div class="tiny muted">القارئ</div>' +
      '<b>مشاري راشد العفاسي</b><div class="small muted">' + B.arNum(done) + ' من ١١٤ سورة منزّلة · ' + bytes + '</div>' +
      '<div class="tiny muted" style="margin-top:4px">المصدر: mp3quran.net (تلاوة حفص عن عاصم)</div></div>' + btn + '</div>' +
      '<div class="progress" style="margin-top:12px"><span id="dlFill" style="width:' + pct + '%"></span></div>' +
      (DL.error ? '<div class="tiny" style="color:#e08b7a;margin-top:8px">تعذر تنزيل بعض السور — تحقق من الاتصال وأعد المحاولة.</div>' : '') +
      '</div>';
  }
  function bindDl(root) {
    const all = root.querySelector('#dlAll');
    if (all) all.onclick = () => { nativeDl('all'); UI.toast('بدأ تنزيل التلاوة'); };
    const pz = root.querySelector('#dlPause');
    if (pz) pz.onclick = () => nativeDl('pause');
    root.querySelectorAll('[data-dl]').forEach(el => {
      el.onclick = ev => {
        ev.stopPropagation();
        const n = +el.dataset.dl;
        if (DL.state[n] === 'done') { play(n); UI.go('#/read/' + n); return; }
        if (DL.state[n] === 'downloading' || DL.state[n] === 'queued') return;
        nativeDl('one', n);
      };
    });
  }
  function refreshDl() {
    if ((location.hash || '').indexOf('#/listen') !== 0) return;
    const head = document.getElementById('dlHead');
    if (head) { head.innerHTML = dlHeader(); bindDl(head); }
    document.querySelectorAll('[data-n]').forEach(row => {
      const n = +row.dataset.n;
      const badge = row.querySelector('.dl');
      if (!badge) return;
      const tmp = document.createElement('div');
      tmp.innerHTML = dlBadge(n);
      badge.replaceWith(tmp.firstChild);
      bindDl(row);
    });
  }
  window.BADR_DL = function (st) {
    if (!st) return;
    Object.assign(DL, st);
    DL.state = st.state || {};
    DL.progress = st.progress || {};
    refreshDl();
  };
  window.BADR_DL_NEEDED = function (n) {
    if (!DL.state) DL.state = {};
    DL.state[n] = 'downloading';
    refreshDl();
  };

  UI.V.listen = function () {
    UI.setBar('التلاوة', { back: true });
    if (A.available === false) {
      UI.view.innerHTML = '<div class="empty">التلاوة الكاملة مضمَّنة في نسخة التطبيق المثبَّتة على الهاتف (APK).<br>' +
        '<span class="tiny">هذه الصفحة على الويب تحمل النص والتفسير والأذكار بدون ملفات الصوت.</span></div>';
      return;
    }
    const last = UI.settings().lastAudio || 0;
    let html = '<div id="dlHead">' + dlHeader() + '</div>';
    if (last) html += '<div class="card" id="resume"><div class="spread"><div><div class="tiny muted">متابعة الاستماع</div>' +
      '<b>سورة ' + B.esc(B.surah(last).name) + '</b></div><span class="pill">استكمل ›</span></div></div>';
    html += '<div class="list">';
    B.S.quran.surahs.forEach(su => {
      html += '<button class="li" data-n="' + su.n + '"><span class="n">' + B.arNum(su.n) + '</span>' +
        '<span class="t"><b>سورة ' + B.esc(su.name) + '</b><span>' + B.arNum(su.ayahs.length) + ' آية</span></span>' +
        dlBadge(su.n) + '</button>';
    });
    html += '</div>';
    UI.view.innerHTML = html;
    bindDl(UI.view);
    const r = UI.view.querySelector('#resume');
    if (r) r.onclick = () => play(last);
    UI.view.querySelectorAll('[data-n]').forEach(b => b.onclick = () => {
      const n = +b.dataset.n;
      if (DL.state[n] && DL.state[n] !== 'done') { nativeDl('one', n); return; }
      play(n);
      UI.go('#/read/' + n);
    });
  };

  /* هل ملفات الصوت موجودة في هذه النسخة؟ (نسخة الويب بدون صوت) */
  A.available = null;
  function probe() {
    if (NATIVE) { A.available = true; return Promise.resolve(true); }
    return fetch('./audio/001.ogg', { method: 'HEAD' })
      .then(r => { A.available = r.ok; return r.ok; })
      .catch(() => { A.available = false; return false; });
  }
  window.BADR_AUDIO_PROBE = probe;

  global.AUDIO = { play, toggle, stop, next, prev, get cur() { return A.cur; }, get playing() { return A.playing; }, paint };
})(window);
