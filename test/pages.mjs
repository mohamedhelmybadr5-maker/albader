import { run } from './cdp.mjs';
const URL = 'https://mohamedhelmybadr5-maker.github.io/albader/';
run(async (cdp, { sleep }) => {
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'Africa/Cairo' });
  await cdp.send('Page.navigate', { url: URL });
  let ok = false;
  for (let i = 0; i < 40; i++) { await sleep(500); ok = await cdp.eval("!!(document.getElementById('app') && !document.getElementById('app').hidden)"); if (ok) break; }
  console.log('BOOTED', ok);
  console.log('DATA', JSON.stringify(await cdp.eval("(() => ({surahs: window.B.S.quran.surahs.length, ayahs: window.B.S.quran.surahs[1].ayahs.length, tafsir: window.B.S.tafsir.length, bukhari: window.B.S.bukhari.items.length}))()")));
  await cdp.shot('60-pages-home');
  await cdp.eval("location.hash='#/read/18'"); await sleep(900); await cdp.shot('61-pages-kahf');
  const sw = await cdp.eval("(async()=>{const r=await navigator.serviceWorker.ready; const c=await caches.open('badr-v1'); const k=await c.keys(); return {active: !!r.active, cached: k.length};})()");
  console.log('SW', JSON.stringify(sw));
  console.log('ERRORS', JSON.stringify(cdp.errors.slice(0,4)));
});
