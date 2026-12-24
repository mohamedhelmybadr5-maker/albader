import { run } from './cdp.mjs';

const results = [];
const ok = (name, cond, extra) => { results.push({ name, pass: !!cond, extra }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); };

run(async (cdp, { APP, sleep }) => {
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'Africa/Cairo' });
  await cdp.send('Page.navigate', { url: APP });
  // wait for boot
  let ready = false;
  for (let i = 0; i < 60; i++) {
    await sleep(500);
    ready = await cdp.eval("!!(document.getElementById('app') && !document.getElementById('app').hidden)");
    if (ready) break;
  }
  ok('app boots and shows', ready);
  await sleep(600);
  await cdp.shot('01-home');

  // ---- data integrity ----
  const data = await cdp.eval(`(() => {
    const S = window.B.S;
    let ayahs = 0; S.quran.surahs.forEach(s => ayahs += s.ayahs.length);
    return {
      surahs: S.quran.surahs.length,
      ayahs,
      juz: S.quran.juz.length,
      tafsir: S.tafsir.length,
      tafsirEmpty: S.tafsir.filter(t => !t || !t.trim()).length,
      adhkarCats: S.adhkar.cats.length,
      nawawi: S.nawawi.hadiths.length,
      bukhari: S.bukhari.items.length,
      muslim: S.muslim.items.length,
      asma: S.asma.length,
      cities: S.cities.length,
      first: S.quran.surahs[0].ayahs[0],
      name2: S.quran.surahs[1].name,
      last: S.quran.surahs[113].ayahs[5],
      bakara: S.quran.surahs[1].ayahs.length
    };
  })()`);
  console.log('DATA', JSON.stringify(data, null, 1));
  ok('114 surahs', data.surahs === 114);
  ok('6236 ayahs', data.ayahs === 6236);
  ok('30 juz', data.juz === 30);
  ok('tafsir complete', data.tafsir === 6236 && data.tafsirEmpty === 0, data.tafsirEmpty);
  ok('99 names', data.asma === 99);
  ok('adhkar loaded', data.adhkarCats >= 100, data.adhkarCats);
  ok('bukhari+muslim loaded', data.bukhari > 7000 && data.muslim > 7000, [data.bukhari, data.muslim]);

  // ---- prayer times ----
  const pt = await cdp.eval(`(() => {
    const s = window.UI.settings();
    const d = new Date();
    const p = window.B.prayerDates(d, s.city.lat, s.city.lon, {method:s.method, asr:s.asr});
    const f = x => x ? String(x.getHours()).padStart(2,'0')+':'+String(x.getMinutes()).padStart(2,'0') : null;
    return { city: s.city.name, fajr:f(p.fajr), sunrise:f(p.sunrise), dhuhr:f(p.dhuhr), asr:f(p.asr), maghrib:f(p.maghrib), isha:f(p.isha) };
  })()`);
  console.log('PRAYER', JSON.stringify(pt));
  ok('prayer times computed', !!(pt.fajr && pt.dhuhr && pt.maghrib));
  const REF = { fajr:'05:15', sunrise:'06:48', dhuhr:'11:55', asr:'14:42', maghrib:'17:01', isha:'18:24' };
  const mins = t => t ? (+t.slice(0,2))*60 + (+t.slice(3,5)) : null;
  const diffs = {}; let worst = 0;
  for (const k in REF) { const d = Math.abs(mins(pt[k]) - mins(REF[k])); diffs[k] = d; worst = Math.max(worst, d); }
  console.log('PRAYER DIFF vs aladhan (min)', JSON.stringify(diffs));
  ok('prayer times match reference within 3 min', worst <= 3, diffs);

  // ---- qibla ----
  const qb = await cdp.eval(`(() => {
    const s = window.UI.settings();
    return { bearing: Math.round(window.B.qiblaBearing(s.city.lat, s.city.lon)*10)/10, km: window.B.distanceToKaaba(s.city.lat, s.city.lon) };
  })()`);
  console.log('QIBLA', JSON.stringify(qb));
  ok('qibla bearing for Cairo ~136deg', qb.bearing > 130 && qb.bearing < 142, qb);

  // ---- search ----
  const sr = await cdp.eval(`(() => { const r = window.B.searchVerses('الصبر', 20); return { n: r.length, first: r[0] ? r[0].s+':'+r[0].a : null }; })()`);
  ok('verse search finds results', sr.n > 0, sr);

  // ---- navigation screenshots ----
  const views = [
    ['#/quran', '02-quran'],
    ['#/read/2', '03-read-baqara'],
    ['#/read/1', '04-read-fatiha'],
    ['#/juz/1', '05-juz1'],
    ['#/adhkar', '06-adhkar'],
    ['#/adhkar/1', '07-adhkar-morning'],
    ['#/hadith', '08-hadith'],
    ['#/hadith/nawawi/1', '09-nawawi1'],
    ['#/names', '10-names'],
    ['#/tasbih', '11-tasbih'],
    ['#/prayer', '12-prayer'],
    ['#/qibla', '13-qibla'],
    ['#/more', '14-more'],
    ['#/settings', '15-settings'],
    ['#/about', '16-about'],
    ['#/khatma', '17-khatma'],
    ['#/cities', '18-cities']
  ];
  for (const [hash, name] of views) {
    await cdp.eval(`location.hash = '${hash}'`);
    await sleep(450);
    const txt = await cdp.eval("document.getElementById('view').innerText.slice(0,120).replace(/\\s+/g,' ')");
    ok('view ' + hash, txt && txt.length > 3, txt);
    await cdp.shot(name);
  }

  // ---- interactions ----
  await cdp.eval("location.hash='#/read/2'"); await sleep(400);
  const bm = await cdp.eval(`(() => {
    const el = document.querySelector('.ayah[data-a="5"]'); el.click();
    return !!document.getElementById('sheetCard').innerText.includes('الآية');
  })()`);
  ok('ayah sheet opens', bm);
  await cdp.shot('19-ayah-sheet');
  const marked = await cdp.eval(`(() => {
    document.querySelector('#sBm').click();
    return window.UI.isBookmarked(2,5);
  })()`);
  ok('bookmark saved', marked);

  await cdp.eval("location.hash='#/tasbih'"); await sleep(350);
  const tas = await cdp.eval(`(() => {
    const before = +document.getElementById('cnt').innerText.split(' ')[0].replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    document.getElementById('tap').click(); document.getElementById('tap').click();
    const after = +document.getElementById('cnt').innerText.split(' ')[0].replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    return { before, after };
  })()`);
  ok('tasbih increments', tas.after === tas.before + 2, tas);

  await cdp.eval("location.hash='#/adhkar/1'"); await sleep(400);
  const dh = await cdp.eval(`(() => {
    const b = document.querySelector('.counter'); const before = b.innerText;
    b.click(); const after = b.innerText;
    return { before, after };
  })()`);
  ok('dhikr counter works', dh.before !== dh.after, dh);

  const errs = cdp.errors.slice(0, 10);
  ok('no console errors', cdp.errors.length === 0, errs);

  // ---- offline ----
  await cdp.eval("location.hash='#/home'"); await sleep(400);
  const swReady = await cdp.eval(`(async () => { const r = await navigator.serviceWorker.ready; return !!r.active; })()`);
  ok('service worker active', swReady);
  await sleep(1500);
  const cacheInfo = await cdp.eval(`(async () => {
    const names = await caches.keys();
    const c = await caches.open(names[0]);
    const keys = await c.keys();
    return { names, count: keys.length, sample: keys.slice(0,5).map(r => new URL(r.url).pathname) };
  })()`);
  console.log('CACHE', JSON.stringify(cacheInfo));
  ok('all assets cached', cacheInfo.count >= 23, cacheInfo.count);

  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await cdp.send('Page.navigate', { url: APP });
  await sleep(2500);
  let offlineReady = false;
  for (let i = 0; i < 40; i++) {
    offlineReady = await cdp.eval("!!(document.getElementById('app') && !document.getElementById('app').hidden)");
    if (offlineReady) break;
    await sleep(500);
  }
  ok('boots with network OFF', offlineReady);
  const offData = await cdp.eval("(() => ({surahs: window.B.S.quran.surahs.length, ayahs: window.B.S.quran.surahs[1].ayahs.length}))()");
  ok('data present offline', offData.surahs === 114 && offData.ayahs === 286, offData);
  await cdp.eval("location.hash='#/read/36'"); await sleep(600);
  await cdp.shot('20-offline-yasin');
  const offlineTxt = await cdp.eval("document.querySelector('.qtext') ? document.querySelector('.qtext').innerText.slice(0,80) : ''");
  ok('surah renders offline', offlineTxt.length > 20, offlineTxt.slice(0, 40));

  // wide + narrow layout
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await cdp.setSize(320, 720); await cdp.eval("location.hash='#/home'"); await sleep(500); await cdp.shot('21-home-320');
  await cdp.setSize(1280, 900); await sleep(500); await cdp.shot('22-home-1280');
  await cdp.setSize(390, 844); await cdp.eval("location.hash='#/read/18'"); await sleep(500); await cdp.shot('23-kahf');

  const failed = results.filter(r => !r.pass);
  console.log('\n==== SUMMARY: ' + (results.length - failed.length) + '/' + results.length + ' passed ====');
  if (failed.length) console.log('FAILURES: ' + JSON.stringify(failed, null, 1));
}).catch(e => { console.error('TEST ERROR', e); process.exit(1); });
