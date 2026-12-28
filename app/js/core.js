/* البدر — core: data, storage, time, prayer, qibla, search */
(function (global) {
  'use strict';

  const DATA = './data/';
  const store = {
    get(k, d) {
      try { const v = localStorage.getItem('badr:' + k); return v === null ? d : JSON.parse(v); }
      catch (e) { return d; }
    },
    set(k, v) { try { localStorage.setItem('badr:' + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem('badr:' + k); } catch (e) {} }
  };

  const S = {
    quran: null, tafsir: null, adhkar: null, nawawi: null,
    bukhari: null, muslim: null, asma: null, cities: null,
    norm: null, meta: null
  };

  /* ---------- arabic text helpers ---------- */
  const TASHKEEL = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  function stripDiacritics(s) { return (s || '').replace(TASHKEEL, ''); }
  function normalize(s) {
    return stripDiacritics(s)
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '')
      .replace(/[^\u0600-\u06FF\s]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function arNum(n) {
    return String(n).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtTime(h, m) {
    const ap = h < 12 ? 'ص' : 'م';
    let hh = h % 12; if (hh === 0) hh = 12;
    return arNum(hh + ':' + pad2(m)) + ' ' + ap;
  }
  function buzz(pattern) {
    try {
      if (!navigator.vibrate) return;
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      navigator.vibrate(pattern);
    } catch (e) { }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ---------- data loading ---------- */
  function xhrJson(url) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('GET', url, true);
      x.onload = () => {
        if (x.status && x.status !== 200) { reject(new Error('data ' + url + ' ' + x.status)); return; }
        try { resolve(x.responseText); } catch (e) { reject(e); }
      };
      x.onerror = () => reject(new Error('data ' + url + ' (xhr)'));
      x.send();
    });
  }
  async function loadJson(name, onEach) {
    const url = DATA + name;
    /* داخل التطبيق (file://) قد لا يعمل fetch مع الملفات المحلية — نستخدم XHR */
    if (location.protocol === 'file:') {
      let t;
      try {
        t = await xhrJson(url);
      } catch (e) {
        /* احتياط: بعض نسخ WebView تسمح بـfetch ولا تسمح بـXHR على file:// */
        const r = await fetch(url);
        if (!r.ok) throw e;
        t = await r.text();
      }
      if (onEach) onEach();
      return JSON.parse(t);
    }
    const r = await fetch(url);
    if (!r.ok) throw new Error('data ' + name + ' ' + r.status);
    const t = await r.text();
    if (onEach) onEach();
    return JSON.parse(t);
  }

  function buildIndex() {
    const norm = new Array(6236);
    let i = 0;
    S.flat = [];
    for (const su of S.quran.surahs) {
      for (let a = 1; a <= su.ayahs.length; a++) {
        norm[i] = normalize(su.ayahs[a - 1]);
        S.flat.push({ s: su.n, a: a, g: i });
        i++;
      }
    }
    S.norm = norm;
    S.meta = buildMeta();
    stripBasmala();
  }

  async function loadAll(onProgress) {
    if (global.BADR_DATA) {
      const d = global.BADR_DATA;
      S.quran = d.quran; S.tafsir = d.tafsir; S.adhkar = d.adhkar;
      S.nawawi = d.nawawi; S.asma = d.asma; S.cities = d.cities;
      S.bukhari = d.bukhari || null; S.muslim = d.muslim || null;
      buildIndex();
      if (onProgress) onProgress(1, 'quran');
      return S;
    }
    /* الصحيحان (١٥ ميجا) يُحمّلان بعد فتح التطبيق، لا قبله */
    const steps = [
      ['quran.json', 'quran'], ['tafsir.json', 'tafsir'], ['adhkar.json', 'adhkar'],
      ['nawawi.json', 'nawawi'], ['asma.json', 'asma'], ['cities.json', 'cities']
    ];
    let done = 0;
    for (const [file, key] of steps) {
      S[key] = await loadJson(file, () => { });
      done++;
      if (onProgress) onProgress(done / steps.length, key);
    }
    buildIndex();
    return S;
  }

  let hadithLoading = null;
  function loadHadith() {
    if (S.bukhari && S.muslim) return Promise.resolve(S);
    if (hadithLoading) return hadithLoading;
    hadithLoading = (async () => {
      if (!S.bukhari) S.bukhari = await loadJson('bukhari.json');
      if (!S.muslim) S.muslim = await loadJson('muslim.json');
      return S;
    })().catch(e => { hadithLoading = null; throw e; });
    return hadithLoading;
  }

  function stripBasmala() {
    const b = S.quran.surahs[0].ayahs[0];
    S.quran.surahs.forEach(su => {
      if (su.n === 1) return;
      if (su.ayahs[0] && su.ayahs[0].indexOf(b) === 0) su.ayahs[0] = su.ayahs[0].slice(b.length).trim();
    });
    // rebuild normalized index + flat list after the strip
    let i = 0;
    S.flat = [];
    for (const su of S.quran.surahs) {
      for (let a = 1; a <= su.ayahs.length; a++) { S.norm[i] = normalize(su.ayahs[a - 1]); S.flat.push({ s: su.n, a: a, g: i }); i++; }
    }
  }

  /* ---------- verse addressing ---------- */
  function surah(n) { return S.quran.surahs[n - 1]; }
  function globalIndex(s, a) {
    let base = 0;
    for (let i = 0; i < s - 1; i++) base += S.quran.surahs[i].ayahs.length;
    return base + (a - 1);
  }
  function verseText(s, a) { const su = surah(s); return su ? su.ayahs[a - 1] : ''; }
  function tafsir(s, a) { return S.tafsir ? S.tafsir[globalIndex(s, a)] : ''; }
  function juzOf(s, a) {
    const g = globalIndex(s, a);
    let j = 1;
    for (const jz of S.quran.juz) {
      if (globalIndex(jz.s, jz.a) <= g) j = jz.n; else break;
    }
    return j;
  }
  function buildMeta() {
    // cumulative ayah counts, juz starts as global index
    const starts = S.quran.juz.map(j => ({ n: j.n, g: globalIndex(j.s, j.a), s: j.s, a: j.a }));
    return { juzStarts: starts, total: 6236 };
  }
  function juzRange(n) {
    const st = S.meta.juzStarts.find(j => j.n === n);
    const nx = S.meta.juzStarts.find(j => j.n === n + 1);
    return { from: st.g, to: nx ? nx.g - 1 : 6235, sura: st.s, aya: st.a };
  }
  function fromGlobal(g) { return S.flat[g]; }

  /* ---------- search ---------- */
  function searchVerses(q, limit) {
    const nq = normalize(q);
    if (nq.length < 2) return [];
    const out = [];
    const words = nq.split(' ').filter(w => w.length > 1);
    for (let i = 0; i < S.norm.length; i++) {
      const t = S.norm[i];
      let ok = true;
      for (const w of words) { if (t.indexOf(w) === -1) { ok = false; break; } }
      if (ok) {
        const v = S.flat[i];
        out.push({ s: v.s, a: v.a, text: verseText(v.s, v.a) });
        if (out.length >= (limit || 60)) break;
      }
    }
    return out;
  }

  /* ---------- hijri ---------- */
  const HIJRI_MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
  function hijri(d) {
    try {
      const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
      const parts = f.formatToParts(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12)));
      const get = t => parseInt((parts.find(p => p.type === t) || {}).value, 10);
      const day = get('day'), month = get('month'), year = get('year');
      return { day, month, year, label: arNum(day) + ' ' + (HIJRI_MONTHS[month - 1] || '') + ' ' + arNum(year) + ' هـ' };
    } catch (e) {
      return { day: 0, month: 0, year: 0, label: '' };
    }
  }
  const AR_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function gregLabel(d) {
    return AR_DAYS[d.getDay()] + ' ' + arNum(d.getDate()) + ' ' + AR_MONTHS[d.getMonth()] + ' ' + arNum(d.getFullYear());
  }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }

  /* ---------- prayer times ---------- */
  const METHODS = {
    egypt: { name: 'الهيئة المصرية العامة للمساحة', fajr: 19.5, isha: 17.5 },
    mwl: { name: 'رابطة العالم الإسلامي', fajr: 18, isha: 17 },
    umm: { name: 'أم القرى (مكة المكرمة)', fajr: 18.5, isha: 90, ishaMinutes: true },
    isna: { name: 'الجمعية الإسلامية لأمريكا الشمالية', fajr: 15, isha: 15 },
    karachi: { name: 'جامعة العلوم الإسلامية بكراتشي', fajr: 18, isha: 18 },
    dubai: { name: 'دبي', fajr: 18.2, isha: 18.2 }
  };

  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  function fixAngle(a) { a = a - 360 * Math.floor(a / 360); return a < 0 ? a + 360 : a; }
  function fixHour(h) { h = h - 24 * Math.floor(h / 24); return h < 0 ? h + 24 : h; }

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function sunPosition(jd) {
    const D = jd - 2451545.0;
    const g = fixAngle(357.529 + 0.98560028 * D);
    const q = fixAngle(280.459 + 0.98564736 * D);
    const L = fixAngle(q + 1.915 * Math.sin(g * D2R) + 0.020 * Math.sin(2 * g * D2R));
    const e = 23.439 - 0.00000036 * D;
    const RA = fixAngle(Math.atan2(Math.cos(e * D2R) * Math.sin(L * D2R), Math.cos(L * D2R)) * R2D) / 15;
    const decl = Math.asin(Math.sin(e * D2R) * Math.sin(L * D2R)) * R2D;
    const eqt = q / 15 - RA;
    return { decl, eqt: fixHour(eqt + 12) - 12 };
  }
  function midDay(jd, lon) {
    const p = sunPosition(jd);
    return { dhuhr: fixHour(12 - p.eqt - lon / 15), decl: p.decl };
  }
  function timeForAngle(jd, lat, lon, angle, dir) {
    const md = midDay(jd, lon);
    const decl = md.decl;
    const cosH = (Math.sin(-angle * D2R) - Math.sin(decl * D2R) * Math.sin(lat * D2R)) /
      (Math.cos(decl * D2R) * Math.cos(lat * D2R));
    if (cosH > 1 || cosH < -1) return null;
    const H = Math.acos(cosH) * R2D / 15;
    return dir === 'ccw' ? md.dhuhr - H : md.dhuhr + H;
  }
  function asrTime(jd, lat, lon, shadowFactor) {
    const md = midDay(jd, lon);
    const decl = md.decl;
    const angle = -Math.atan(1 / (shadowFactor + Math.tan(Math.abs(lat - decl) * D2R))) * R2D;
    const cosH = (Math.sin(-angle * D2R) - Math.sin(decl * D2R) * Math.sin(lat * D2R)) /
      (Math.cos(decl * D2R) * Math.cos(lat * D2R));
    if (cosH > 1 || cosH < -1) return null;
    const H = Math.acos(cosH) * R2D / 15;
    return md.dhuhr + H;
  }
  function prayerTimes(date, lat, lon, opts) {
    opts = opts || {};
    const method = METHODS[opts.method] || METHODS.egypt;
    const asrFactor = opts.asr === 'hanafi' ? 2 : 1;
    const jd = julian(date.getFullYear(), date.getMonth() + 1, date.getDate()) - lon / (15 * 24);
    const dhuhr = midDay(jd, lon).dhuhr;
    const sunrise = timeForAngle(jd, lat, lon, 0.833, 'ccw');
    const sunset = timeForAngle(jd, lat, lon, 0.833, 'cw');
    let fajr = timeForAngle(jd, lat, lon, method.fajr, 'ccw');
    let isha = method.ishaMinutes ? (sunset != null ? sunset + method.isha / 60 : null)
      : timeForAngle(jd, lat, lon, method.isha, 'cw');
    const asr = asrTime(jd, lat, lon, asrFactor);
    const fix = t => t == null ? null : fixHour(t);
    return {
      fajr: fix(fajr), sunrise: fix(sunrise), dhuhr: fix(dhuhr), asr: fix(asr),
      maghrib: fix(sunset), isha: fix(isha), method: method.name
    };
  }
  function tzOffsetMinutes(d) { return -d.getTimezoneOffset(); }
  function toClock(t) {
    // t is local solar hours for the given date/location (no tz applied yet)
    if (t == null) return null;
    const mins = Math.round(t * 60);
    return { h: Math.floor(fixHour(mins / 60)), m: ((mins % 60) + 60) % 60, mins: mins };
  }
  /** Returns times as Date objects on that local day, using device timezone. */
  function prayerDates(date, lat, lon, opts) {
    const t = prayerTimes(date, lat, lon, opts);
    const out = {};
    for (const k in t) {
      if (k === 'method') continue;
      const c = toClock(t[k]);
      if (!c) { out[k] = null; continue; }
      const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
      d.setMinutes(c.mins + (-date.getTimezoneOffset()));
      out[k] = d;
    }
    out.method = t.method;
    return out;
  }
  const PRAYER_NAMES = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };

  /* ---------- qibla ---------- */
  const KAABA = { lat: 21.4225, lon: 39.8262 };
  function qiblaBearing(lat, lon) {
    const dL = (KAABA.lon - lon) * D2R;
    const y = Math.sin(dL);
    const x = Math.cos(lat * D2R) * Math.tan(KAABA.lat * D2R) - Math.sin(lat * D2R) * Math.cos(dL);
    return fixAngle(Math.atan2(y, x) * R2D);
  }
  /* انحراف الشمال المغناطيسي (WMM 2026.0) — استيفاء ثنائي من شبكة 5 درجات */
  function declination(lat, lon) {
    const D = global.BADR_DECL;
    if (!D || !D.v) return 0;
    if (!D._n) D._n = D.v.split(',').map(Number);
    const la = Math.max(D.lat0, Math.min(85, lat));
    const lo = ((lon + 180) % 360 + 360) % 360 - 180;
    const fi = (la - D.lat0) / D.step, fj = (lo - D.lon0) / D.step;
    let i0 = Math.floor(fi), j0 = Math.floor(fj);
    i0 = Math.max(0, Math.min(D.rows - 1, i0)); j0 = Math.max(0, Math.min(D.cols - 1, j0));
    const i1 = Math.min(D.rows - 1, i0 + 1), j1 = Math.min(D.cols - 1, j0 + 1);
    const ti = Math.min(1, Math.max(0, fi - i0)), tj = Math.min(1, Math.max(0, fj - j0));
    const g = (i, j) => D._n[i * D.cols + j] / 10;
    return g(i0, j0) * (1 - ti) * (1 - tj) + g(i1, j0) * ti * (1 - tj) + g(i0, j1) * (1 - ti) * tj + g(i1, j1) * ti * tj;
  }
  /* اتجاه أعلى الشاشة بالدرجات من الشمال المغناطيسي، من زوايا الجهاز (W3C) */
  function compassHeading(alpha, beta, gamma, orient) {
    const a = alpha * D2R, b = beta * D2R, c = gamma * D2R;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(c), sg = Math.sin(c);
    const Yx = -sa * cb, Yy = ca * cb;                    /* محور أعلى الجهاز */
    const Xx = ca * cg - sa * sb * sg, Xy = sa * cg + ca * sb * sg;  /* محور يمين الجهاز */
    let h;
    const o = fixAngle(orient || 0);
    if (Math.abs(cb) < 0.25) {          /* الهاتف عمودي: خُذ اتجاه ظهر الجهاز (-z) */
      h = Math.atan2(-sa * sb, ca * sb);
    } else if (o === 90) h = Math.atan2(Xx, Xy);
    else if (o === 180) h = Math.atan2(-Yx, -Yy);
    else if (o === 270) h = Math.atan2(-Xx, -Xy);
    else h = Math.atan2(Yx, Yy);
    return fixAngle(h * R2D);
  }
  function distanceToKaaba(lat, lon) {
    const R = 6371;
    const dLat = (KAABA.lat - lat) * D2R, dLon = (KAABA.lon - lon) * D2R;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat * D2R) * Math.cos(KAABA.lat * D2R) * Math.sin(dLon / 2) ** 2;
    return Math.round(2 * R * Math.asin(Math.sqrt(a)));
  }

  global.B = {
    S, store, normalize, stripDiacritics, arNum, pad2, fmtTime, esc,
    loadAll, loadHadith, surah, verseText, tafsir, globalIndex, juzOf, juzRange, fromGlobal, searchVerses,
    hijri, gregLabel, dayKey, AR_DAYS, AR_MONTHS, HIJRI_MONTHS,
    prayerTimes, prayerDates, PRAYER_NAMES, METHODS, qiblaBearing, distanceToKaaba, declination, compassHeading, fixAngle, toClock,
    fixHour, buzz
  };
})(window);
