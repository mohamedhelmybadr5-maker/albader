import { run } from './cdp.mjs';
run(async (cdp, { APP, sleep }) => {
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'Africa/Cairo' });
  await cdp.send('Page.navigate', { url: APP });
  for (let i=0;i<40;i++){ await sleep(500); if (await cdp.eval("!!(document.getElementById('app')&&!document.getElementById('app').hidden)")) break; }
  await cdp.eval("location.hash='#/qibla'"); await sleep(600); await cdp.shot('30-qibla-fixed');
  await cdp.eval("location.hash='#/hadith'"); await sleep(500); await cdp.shot('31-hadith');
  await cdp.eval("location.hash='#/read/55'"); await sleep(600); await cdp.shot('32-rahman');
  console.log('errors', JSON.stringify(cdp.errors.slice(0,5)));
});
