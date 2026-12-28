/* البدر — more: tasbih, names, prayer, qibla, settings, about */
(function (global) {
  'use strict';
  const B = global.B, UI = global.UI;
  const buzz = B.buzz;
  const V = UI.V;
  const AR = B.arNum;

  V.more = function () {
    UI.setBar('المزيد', {});
    UI.view.innerHTML =
      '<div class="grid2">' +
      '<button class="tile" data-go="#/listen"><span class="ic">' + UI.icon('headphones') + '</span><b>التلاوة</b><span>اسمع القرآن</span></button>' +
      '<button class="tile" data-go="#/tasbih"><span class="ic">' + UI.icon('beads') + '</span><b>المسبحة</b><span>عدّ التسبيح</span></button>' +
      '<button class="tile" data-go="#/names"><span class="ic">' + UI.icon('star') + '</span><b>أسماء الله الحسنى</b><span>٩٩ اسمًا</span></button>' +
      '<button class="tile" data-go="#/prayer"><span class="ic">' + UI.icon('mosque') + '</span><b>مواقيت الصلاة</b><span>حساب محلي</span></button>' +
      '<button class="tile" data-go="#/qibla"><span class="ic">' + UI.icon('compass') + '</span><b>اتجاه القبلة</b><span>بالبوصلة</span></button>' +
      '<button class="tile" data-go="#/khatma"><span class="ic">' + UI.icon('book') + '</span><b>الختمة</b><span>متابعة الأجزاء</span></button>' +
      '<button class="tile" data-go="#/bookmarks"><span class="ic">' + UI.icon('bookmark') + '</span><b>المحفوظات</b><span>' + AR(UI.bookmarks().length) + ' علامة</span></button>' +
      '</div>' +
      '<div class="sect">التطبيق</div>' +
      '<div class="list">' +
      '<button class="li" data-go="#/settings"><span class="n">' + UI.icon('gear') + '</span><span class="t"><b>الإعدادات</b><span>الخط، المدينة، طريقة الحساب، التنبيهات</span></span><span class="muted">›</span></button>' +
      '<button class="li" data-go="#/about"><span class="n">' + UI.icon('info') + '</span><span class="t"><b>عن التطبيق</b><span>المطوّر والمصادر</span></span><span class="muted">›</span></button>' +
      '</div>';
    UI.view.querySelectorAll('[data-go]').forEach(b => b.onclick = () => UI.go(b.dataset.go));
  };

  /* ---------- tasbih ---------- */
  const DHIKR_LIST = [
    { t: 'سُبْحَانَ اللَّهِ', n: 33 },
    { t: 'الْحَمْدُ لِلَّهِ', n: 33 },
    { t: 'اللَّهُ أَكْبَرُ', n: 34 },
    { t: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', n: 100 },
    { t: 'أَسْتَغْفِرُ اللَّهَ', n: 100 },
    { t: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', n: 100 },
    { t: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ', n: 100 }
  ];
  V.tasbih = function () {
    UI.setBar('المسبحة', {
      back: true, action: {
        icon: UI.icon('refresh'), fn: () => { B.store.set('tasbih', { i: cur.i, c: 0, total: cur.total }); render(); }
      }
    });
    let cur = B.store.get('tasbih', { i: 0, c: 0, total: 0 });
    if (cur.i === undefined) cur.i = 0;
    const box = UI.view;
    function render() {
      const d = DHIKR_LIST[cur.i];
      box.innerHTML =
        '<div class="tasbih">' +
        '<div class="small muted">' + (cur.total ? 'إجمالي اليوم: ' + AR(cur.total) : 'اضغط الدائرة للتسبيح') + '</div>' +
        '<button class="tb-tap" id="tap">' + B.esc(d.t.length > 40 ? d.t.slice(0, 38) + '…' : d.t) + '</button>' +
        '<div class="tb-count" id="cnt">' + AR(cur.c) + ' <span class="small muted" style="font-size:15px">/ ' + AR(d.n) + '</span></div>' +
        '<div class="progress" style="width:70%;max-width:320px"><span id="pb" style="width:' + Math.min(100, cur.c / d.n * 100) + '%"></span></div>' +
        '<div class="tb-row">' + DHIKR_LIST.map((x, i) => '<button class="btn' + (i === cur.i ? ' gold' : '') + '" data-i="' + i + '" style="font-size:12.5px;padding:7px 11px">' +
          B.esc(x.t.length > 22 ? x.t.slice(0, 20) + '…' : x.t) + '</button>').join('') + '</div>' +
        '<button class="btn" id="reset" style="margin-top:6px">تصفير العدّاد</button>' +
        '</div>';
      box.querySelector('#tap').onclick = () => {
        cur.c++; cur.total = (cur.total || 0) + 1;
        if (cur.c >= d.n) {
          buzz([40, 60, 40]);
          UI.toast('أتممت ' + AR(d.n));
          cur.c = 0;
        } else buzz(18);
        B.store.set('tasbih', cur);
        render();
      };
      box.querySelector('#reset').onclick = () => { cur.c = 0; B.store.set('tasbih', cur); render(); };
      box.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { cur.i = +b.dataset.i; cur.c = 0; B.store.set('tasbih', cur); render(); });
    }
    render();
  };

  /* ---------- 99 names ---------- */
  V.names = function () {
    UI.setBar('أسماء الله الحسنى', { back: true });
    UI.view.innerHTML = '<div class="names">' + B.S.asma.map(n =>
      '<button class="name" data-n="' + n.n + '"><b>' + B.esc(n.name) + '</b><span>' + AR(n.n) + '</span></button>').join('') + '</div>' +
      '<div class="credit" style="margin-top:14px">المصدر: أسماء الله الحسنى — سعيد بن علي بن وهف القحطاني.</div>';
    UI.view.querySelectorAll('[data-n]').forEach(b => b.onclick = () => UI.go('#/name/' + b.dataset.n));
  };
  V.name = function (rest) {
    const n = B.S.asma.find(x => x.n === +rest[0]);
    if (!n) { UI.go('#/names'); return; }
    UI.setBar('اسم ' + AR(n.n), { back: true });
    UI.view.innerHTML = '<div class="card" style="text-align:center"><div style="font-family:AmiriQuran,serif;font-size:42px;color:var(--gold2);padding:10px 0">' + B.esc(n.name) + '</div>' +
      '<div class="progress" style="height:1px;background:var(--line);margin:8px 0 14px"></div>' +
      '<p style="margin:0;line-height:2;text-align:right">' + B.esc(n.m) + '</p></div>' +
      '<div class="credit" style="margin-top:12px">المصدر: أسماء الله الحسنى — القحطاني.</div>';
  };

  /* ---------- prayer times ---------- */
  let ptimer = null;
  V.prayer = function () {
    UI.setBar('مواقيت الصلاة', { back: true, action: { icon: UI.icon('gear'), fn: () => UI.go('#/settings') } });
    const s = UI.settings();
    const now = new Date();
    const p = B.prayerDates(now, s.city.lat, s.city.lon, { method: s.method, asr: s.asr });
    const order = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
    let nextK = null, nextAt = null;
    for (const k of order) { if (p[k] && p[k] > now) { nextK = k; nextAt = p[k]; break; } }
    if (!nextK) {
      const t2 = B.prayerDates(new Date(now.getTime() + 86400000), s.city.lat, s.city.lon, { method: s.method, asr: s.asr });
      nextK = 'fajr'; nextAt = t2.fajr;
    }
    const h = B.hijri(now);
    let html = '<div class="card" style="text-align:center">' +
      '<div class="small muted">' + B.esc(s.city.name) + '</div>' +
      '<div class="small gold">' + B.esc(B.gregLabel(now)) + '</div>' +
      '<div class="tiny muted" style="margin-top:2px">' + B.esc(h.label) + '</div>' +
      '<div class="countdown"><div class="big" id="cd" dir="ltr">—</div><div class="small muted">' + 'متبقي على ' + B.PRAYER_NAMES[nextK] + '</div></div></div>';
    html += '<div class="list" style="margin-top:12px">';
    order.forEach(k => {
      const d = p[k];
      html += '<div class="ptime' + (k === nextK ? ' next' : '') + '"><b>' + B.PRAYER_NAMES[k] + '</b>' +
        '<span class="v">' + (d ? B.fmtTime(d.getHours(), d.getMinutes()) : '—') + '</span></div>';
    });
    html += '</div><div class="credit" style="margin-top:12px">الطريقة: ' + B.esc(p.method) + ' · العصر: ' +
      (s.asr === 'hanafi' ? 'الحنفي' : 'الجمهور') + '<br>يُحسب الميقات على الجهاز دون إنترنت.</div>';
    html += '<div class="row" style="margin-top:12px;gap:8px"><button class="btn" id="cityBtn">تغيير المدينة</button>' +
      '<button class="btn" id="gpsBtn">موقعي الحالي</button></div>';
    UI.view.innerHTML = html;
    const cdEl = UI.view.querySelector('#cd');
    const up = () => { cdEl.textContent = countdown(nextAt - new Date()); };
    up();
    clearInterval(ptimer);
    ptimer = setInterval(() => { if (!document.body.contains(cdEl)) { clearInterval(ptimer); return; } up(); }, 1000);
    UI.view.querySelector('#cityBtn').onclick = () => UI.go('#/cities');
    UI.view.querySelector('#gpsBtn').onclick = useGps;
  };
  function countdown(ms) {
    if (ms < 0) ms = 0;
    const t = Math.floor(ms / 1000);
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    return AR(h) + ':' + AR(B.pad2(m)) + ':' + AR(B.pad2(s));
  }
  function useGps() {
    if (!navigator.geolocation) { UI.toast('الجهاز لا يدعم تحديد الموقع'); return; }
    UI.confirmSheet('السماح بالوصول إلى موقعك؟',
      'يُستخدم موقعك التقريبي لاختيار أقرب مدينة وحساب مواقيت الصلاة واتجاه القبلة على جهازك. لا يُرسل موقعك إلى أي مكان. وإن رفضت، يمكنك اختيار المدينة يدويًا.',
      'متابعة', () => {
        UI.toast('جارٍ تحديد موقعك…');
        navigator.geolocation.getCurrentPosition(pos => {
          const lat = pos.coords.latitude, lon = pos.coords.longitude;
          let best = null, bestD = 1e9;
          for (const c of B.S.cities) {
            const d = Math.abs(c[3] - lat) + Math.abs(c[4] - lon);
            if (d < bestD) { bestD = d; best = c; }
          }
          UI.saveSettings({ city: { name: best ? best[2] : 'موقعي', cc: best ? best[0] : '', lat, lon } });
          UI.toast('تم تحديد موقعك');
          UI.render();
        }, () => UI.toast('تعذر تحديد الموقع، اختر المدينة يدويًا'), { timeout: 12000, maximumAge: 600000 });
      });
  }

  /* ---------- city picker ---------- */
  V.cities = function () {
    UI.setBar('اختيار المدينة', { back: true });
    UI.view.innerHTML = '<div class="searchbox"><span class="muted">⌕</span>' +
      '<input id="q" type="search" placeholder="ابحث باسم المدينة" autocomplete="off"></div><div id="res" style="margin-top:12px"></div>';
    const q = UI.view.querySelector('#q'), res = UI.view.querySelector('#res');
    const CC = { EG: 'مصر', SA: 'السعودية', AE: 'الإمارات', QA: 'قطر', KW: 'الكويت', BH: 'البحرين', OM: 'عمان', YE: 'اليمن', JO: 'الأردن', LB: 'لبنان', SY: 'سوريا', IQ: 'العراق', PS: 'فلسطين', LY: 'ليبيا', TN: 'تونس', DZ: 'الجزائر', MA: 'المغرب', SD: 'السودان', MR: 'موريتانيا', SO: 'الصومال', DJ: 'جيبوتي', KM: 'جزر القمر', TR: 'تركيا', GB: 'بريطانيا', US: 'أمريكا', FR: 'فرنسا', DE: 'ألمانيا' };
    const draw = () => {
      const term = B.normalize(q.value.trim());
      let list = B.S.cities;
      if (term) list = list.filter(c => B.normalize(c[2]).includes(term));
      else list = list.filter(c => c[0] === 'EG').concat(list.filter(c => c[0] !== 'EG' && ['SA', 'AE', 'KW', 'QA'].includes(c[0])));
      list = list.slice(0, 200);
      res.innerHTML = list.length ? '<div class="list">' + list.map(c =>
        '<button class="li" data-cc="' + c[0] + '" data-lat="' + c[3] + '" data-lon="' + c[4] + '" data-nm="' + B.esc(c[2]) + '">' +
        '<span class="t"><b>' + B.esc(c[2]) + '</b><span>' + (CC[c[0]] || c[0]) + '</span></span><span class="muted">›</span></button>').join('') + '</div>'
        : '<div class="empty">لا توجد مدينة بهذا الاسم.</div>';
      res.querySelectorAll('[data-nm]').forEach(b => b.onclick = () => {
        UI.saveSettings({ city: { name: b.dataset.nm, cc: b.dataset.cc, lat: +b.dataset.lat, lon: +b.dataset.lon } });
        UI.toast('تم اختيار ' + b.dataset.nm);
        UI.go('#/prayer');
      });
    };
    q.oninput = draw;
    draw();
    q.focus();
  };

  /* ---------- qibla ---------- */
  V.qibla = function () {
    UI.setBar('اتجاه القبلة', { back: true });
    const s = UI.settings();
    const qb = B.qiblaBearing(s.city.lat, s.city.lon);
    const dist = B.distanceToKaaba(s.city.lat, s.city.lon);
    const decl = B.declination(s.city.lat, s.city.lon);
    const declTxt = (decl >= 0 ? '+' : '−') + AR(Math.abs(decl).toFixed(1)) + '°';
    UI.view.innerHTML =
      '<div class="card" style="text-align:center">' +
      '<div class="small muted">' + B.esc(s.city.name) + '</div>' +
      '<div class="compass" id="comp"><div class="dial"></div>' +
      '<div class="needle-wrap" id="needle" style="transform:rotate(' + qb + 'deg)">' +
      '<div class="needle-line"></div><div class="needle-tip">' + UI.icon('kaaba') + '</div></div>' +
      '<div class="north-mark">ش</div><div class="center-dot"></div></div>' +
      '<div style="font-size:26px;font-weight:700" class="gold" id="deg">' + AR(Math.round(qb)) + '°</div>' +
      '<div class="small muted" id="deglbl">من الشمال الحقيقي · المسافة إلى مكة ' + AR(dist) + ' كم</div>' +
      '<button class="btn wide gold" id="start" style="margin-top:14px">تشغيل البوصلة</button>' +
      '<div class="tiny muted" id="hint" style="margin-top:10px">وجّه أعلى الهاتف نحو الشمال ثم اتبع السهم.</div></div>' +
      '<div class="card small"><div class="spread"><span>اتجاه القبلة من الشمال الحقيقي</span><b class="gold">' + AR(qb.toFixed(1)) + '°</b></div>' +
      '<div class="spread" style="margin-top:6px"><span>انحراف الشمال المغناطيسي في ' + B.esc(s.city.name) + '</span><b class="gold">' + declTxt + '</b></div>' +
      '<div class="spread" style="margin-top:6px"><span>اتجاه القبلة على البوصلة المغناطيسية</span><b class="gold">' + AR(B.fixAngle(qb - decl).toFixed(1)) + '°</b></div></div>' +
      '<div class="credit" style="margin-top:12px">الاتجاه محسوب رياضيًا (دائرة عظمى) من إحداثيات مدينتك، ومصحّح بانحراف الشمال المغناطيسي لنموذج WMM 2026، ويعمل دون إنترنت. دقة البوصلة تعتمد على حساس الجهاز؛ ابتعد عن المعادن والأجهزة، وحرّك الهاتف على شكل ∞ إن ظهر انحراف.</div>';
    const needle = UI.view.querySelector('#needle'), degEl = UI.view.querySelector('#deg'), lbl = UI.view.querySelector('#deglbl');
    let handler = null, gotAbsolute = false, raf = 0, last = null, has = false;
    const paint = () => {
      raf = 0;
      if (!has) return;
      const trueHeading = B.fixAngle(last + decl);       /* قراءة مغناطيسية + الانحراف = الشمال الحقيقي */
      const rot = B.fixAngle(qb - trueHeading);
      needle.style.transform = 'rotate(' + rot + 'deg)';
      degEl.textContent = AR(Math.round(rot)) + '°';
      lbl.textContent = 'دوران السهم من أعلى الشاشة · الشمال الحقيقي';
    };
    const onOrient = ev => {
      if (ev.absolute) gotAbsolute = true;
      else if (gotAbsolute) return;                     /* تجاهل الأحداث النسبية إن توفّر المطلق */
      let heading = null;
      if (ev.webkitCompassHeading != null) heading = ev.webkitCompassHeading;
      else if (ev.alpha != null) heading = B.compassHeading(ev.alpha, ev.beta || 0, ev.gamma || 0, (screen.orientation && screen.orientation.angle) || window.orientation || 0);
      if (heading == null) return;
      last = heading; has = true;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const start = async () => {
      try {
        if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
          const r = await DeviceOrientationEvent.requestPermission();
          if (r !== 'granted') { UI.toast('لم يُسمح باستخدام البوصلة'); return; }
        }
      } catch (e) { }
      if (handler) { window.removeEventListener('deviceorientationabsolute', handler, true); window.removeEventListener('deviceorientation', handler, true); }
      handler = onOrient;
      window.addEventListener('deviceorientationabsolute', handler, true);
      window.addEventListener('deviceorientation', handler, true);
      UI.view.querySelector('#start').hidden = true;
      UI.view.querySelector('#hint').textContent = 'حرّك الهاتف على شكل ∞ لمعايرة البوصلة إن لزم.';
      setTimeout(() => {
        if (!has) UI.view.querySelector('#hint').textContent = 'لم يصل قراءة من حساس الاتجاه في هذا الجهاز.';
      }, 2500);
    };
    UI.view.querySelector('#start').onclick = start;
  };

  /* ---------- settings ---------- */
  V.settings = function () {
    UI.setBar('الإعدادات', { back: true });
    const s = UI.settings();
    UI.view.innerHTML =
      '<div class="card"><b>حجم الخط</b><div class="row" style="gap:10px;margin-top:10px">' +
      '<button class="btn" id="fd">أ−</button><div class="gold" id="fv" style="min-width:56px;text-align:center;font-weight:700">' + Math.round(s.fontSize * 100) + '%</div>' +
      '<button class="btn" id="fu">أ+</button></div></div>' +
      '<div class="card"><div class="spread"><div><b>الوضع الليلي</b><div class="small muted">افتراضيًا داكن</div></div>' +
      '<button class="switch' + (s.theme === 'dark' ? ' on' : '') + '" id="th"></button></div></div>' +
      '<div class="card"><b>المدينة</b><div class="spread" style="margin-top:8px"><span class="small muted">' + B.esc(s.city.name) + '</span>' +
      '<button class="btn" id="city">تغيير</button></div></div>' +
      '<div class="card"><b>طريقة حساب المواقيت</b>' +
      '<select id="mth" style="width:100%;margin-top:10px">' +
      Object.keys(B.METHODS).map(k => '<option value="' + k + '"' + (s.method === k ? ' selected' : '') + '>' + B.METHODS[k].name + '</option>').join('') +
      '</select>' +
      '<div class="spread" style="margin-top:12px"><span class="small">مذهب العصر</span>' +
      '<select id="asr"><option value="shafi"' + (s.asr === 'shafi' ? ' selected' : '') + '>الجمهور (شافعي)</option>' +
      '<option value="hanafi"' + (s.asr === 'hanafi' ? ' selected' : '') + '>الحنفي</option></select></div></div>' +
      '<div class="card"><div class="spread"><div><b>تنبيهات الأذكار</b><div class="small muted">صباحًا ومساءً أثناء فتح التطبيق</div></div>' +
      '<button class="switch' + (s.reminders ? ' on' : '') + '" id="rm"></button></div>' +
      '<div class="row" style="gap:10px;margin-top:12px"><label class="small muted">الصباح</label><input type="time" id="tm" value="' + s.adhkarMorning + '">' +
      '<label class="small muted">المساء</label><input type="time" id="te" value="' + s.adhkarEvening + '"></div>' +
      '<button class="btn wide" id="perm" style="margin-top:10px">السماح بالإشعارات</button></div>' +
      '<div class="card"><button class="btn wide" id="reset" style="color:var(--danger)">تصفير كل البيانات</button></div>';
    const bump = d => { UI.saveSettings({ fontSize: Math.min(1.8, Math.max(0.8, +(UI.settings().fontSize + d).toFixed(2))) }); UI.view.querySelector('#fv').textContent = Math.round(UI.settings().fontSize * 100) + '%'; };
    UI.view.querySelector('#fd').onclick = () => bump(-0.1);
    UI.view.querySelector('#fu').onclick = () => bump(0.1);
    UI.view.querySelector('#th').onclick = () => { UI.saveSettings({ theme: UI.settings().theme === 'dark' ? 'light' : 'dark' }); UI.render(); };
    UI.view.querySelector('#city').onclick = () => UI.go('#/cities');
    UI.view.querySelector('#mth').onchange = e => { UI.saveSettings({ method: e.target.value }); UI.toast('تم التغيير'); };
    UI.view.querySelector('#asr').onchange = e => { UI.saveSettings({ asr: e.target.value }); UI.toast('تم التغيير'); };
    UI.view.querySelector('#rm').onclick = () => { UI.saveSettings({ reminders: !UI.settings().reminders }); UI.render(); };
    UI.view.querySelector('#tm').onchange = e => UI.saveSettings({ adhkarMorning: e.target.value });
    UI.view.querySelector('#te').onchange = e => UI.saveSettings({ adhkarEvening: e.target.value });
    UI.view.querySelector('#perm').onclick = () => {
      if (!('Notification' in window)) { UI.toast('الإشعارات غير مدعومة هنا'); return; }
      Notification.requestPermission().then(p => UI.toast(p === 'granted' ? 'تم السماح بالإشعارات' : 'لم يُسمح بالإشعارات'));
    };
    UI.view.querySelector('#reset').onclick = () => UI.confirmSheet('تصفير البيانات', 'سيتم حذف المحفوظات والعدادات وإعداداتك.', 'امسح', () => {
      Object.keys(localStorage).filter(k => k.indexOf('badr:') === 0).forEach(k => localStorage.removeItem(k));
      location.reload();
    });
  };

  /* ---------- about ---------- */
  V.about = function () {
    UI.setBar('عن التطبيق', { back: true });
    UI.view.innerHTML =
      '<div class="card" style="text-align:center">' +
      '<div style="font-family:AmiriQuran,serif;font-size:40px;color:var(--gold2)">البدر</div>' +
      '<div class="small muted" style="margin-top:4px">تطبيق إسلامي يعمل دون إنترنت</div>' +
      '<div class="progress" style="height:1px;background:var(--line);margin:16px 0"></div>' +
      '<div class="small">المطوّر</div><b>محمد بدر</b>' +
      '<div class="small" style="margin-top:10px">للتواصل</div>' +
      '<a href="tel:01040982518" class="gold" style="font-size:18px;font-weight:700">01040982518</a>' +
      '</div>' +
      '<div class="card"><b>المصادر</b><div class="credit" style="margin-top:8px">' +
      '• نص القرآن الكريم: مشروع تنزيل (tanzil.net)، برواية حفص عن عاصم بالرسم العثماني، بترخيص CC-BY.' +
      '<br>• التفسير الميسر: مجمع الملك فهد لطباعة المصحف الشريف.' +
      '<br>• الأذكار: حصن المسلم — سعيد بن علي بن وهف القحطاني.' +
      '<br>• الحديث: الأربعون النووية، صحيح البخاري، صحيح مسلم.' +
      '<br>• أسماء الله الحسنى: سعيد بن علي بن وهف القحطاني.' +
      '<br>• إحداثيات المدن: GeoNames.' +
      '<br>• التلاوة: مشاري راشد العفاسي — تُنزَّل من المصدر الرسمي mp3quran.net (واجهة v3، رواية حفص عن عاصم) وتُحفظ داخل التطبيق للاستماع دون إنترنت.' +
      '<br>• الخطوط: Amiri Quran و Cairo (رخصة OFL).' +
      '</div></div>' +
      '<div class="card"><b>ملاحظات</b><div class="credit" style="margin-top:8px">' +
      'المواقيت تُحسب على الجهاز بمعادلات فلكية، وقد تختلف دقائق عن تقويم مسجدك. تحقّق دائمًا من أذان المسجد.' +
      '<br>تنبيهات الأذكار تعمل والتطبيق مفتوح أو في الخلفية القريبة؛ لا يعتمد التطبيق على خادم أو إنترنت.' +
      '</div></div>' +
      '<div class="card"><b>الأذونات</b><div class="credit" style="margin-top:8px">' +
      '• الموقع التقريبي: لتحديد أقرب مدينة لمواقيت الصلاة والقبلة، ويُطلب عند الضغط على «موقعي الحالي» فقط. لا يخرج موقعك من جهازك.' +
      '<br>• منع السكون والتشغيل في المقدمة (WAKE_LOCK / FOREGROUND_SERVICE / MEDIA_PLAYBACK): لاستمرار التلاوة والشاشة مغلقة، مع إشعار ظاهر في شريط الإشعارات.' +
      '<br>• الإنترنت: لتنزيل التلاوة مرة واحدة من mp3quran.net فقط، ثم يعمل التطبيق دون إنترنت.' +
      '</div></div>' +
      '<div class="credit" style="text-align:center;margin-top:14px">الإصدار ١.١</div>';
  };
})(window);
