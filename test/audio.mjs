import { run } from './cdp.mjs';
run(async (cdp, { sleep }) => {
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8099/index.html' });
  for (let i=0;i<40;i++){ await sleep(500); if (await cdp.eval("!!(document.getElementById('app')&&!document.getElementById('app').hidden)")) break; }
  await cdp.eval("location.hash='#/listen'"); await sleep(600);
  await cdp.shot('70-listen');
  const st = await cdp.eval(`(async () => {
    window.AUDIO.play(1);
    await new Promise(r => setTimeout(r, 2500));
    const el = document.querySelector('audio');
    return { cur: window.AUDIO.cur, playing: window.AUDIO.playing, paused: el ? el.paused : null,
             dur: el ? Math.round(el.duration) : null, t: el ? Math.round(el.currentTime) : null,
             src: el ? el.currentSrc.split('/').pop() : null, bar: !!document.querySelector('.player') };
  })()`);
  console.log('PLAYER', JSON.stringify(st));
  await sleep(1500); await cdp.shot('71-playing');
  const errs = cdp.errors.slice(0,5);
  console.log('ERRORS', JSON.stringify(errs));
});
