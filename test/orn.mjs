import { run } from './cdp.mjs';
run(async (cdp, { sleep }) => {
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8099/index.html' });
  await sleep(400); await cdp.shot('80-splash');
  for (let i=0;i<40;i++){ await sleep(400); if (await cdp.eval("!!(document.getElementById('app')&&!document.getElementById('app').hidden)")) break; }
  await sleep(500); await cdp.shot('81-home');
  await cdp.eval("location.hash='#/read/36'"); await sleep(800); await cdp.shot('82-reader');
  await cdp.eval("location.hash='#/more'"); await sleep(500); await cdp.shot('83-more');
  console.log('errors', JSON.stringify(cdp.errors.slice(0,4)));
});
