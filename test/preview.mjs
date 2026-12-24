import { run } from './cdp.mjs';
const URL = process.env.PREVIEW_URL;
run(async (cdp, { sleep }) => {
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'Africa/Cairo' });
  await cdp.send('Page.navigate', { url: URL });
  await sleep(6000);
  const tree = await cdp.send('Page.getFrameTree');
  const frames = [];
  (function walk(n){ frames.push(n.frame); (n.childFrames||[]).forEach(walk); })(tree.frameTree);
  console.log('FRAMES', frames.map(f => f.url.slice(0,60)).join(' | '));
  const inner = frames.find(f => f.url.includes('index') || f.url.includes('files.instinct.com') && frames.indexOf(f) > 0) || frames[frames.length-1];
  const world = await cdp.send('Page.createIsolatedWorld', { frameId: inner.id, worldName: 'badr' });
  const ctx = world.executionContextId;
  const ev = async (expr) => {
    const r = await cdp.send('Runtime.evaluate', { expression: expr, contextId: ctx, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description));
    return r.result.value;
  };
  const st = await ev(`(() => ({ hasApp: !!document.getElementById('app'), hidden: document.getElementById('app') ? document.getElementById('app').hidden : null, surahs: (window.B && window.B.S && window.B.S.quran) ? window.B.S.quran.surahs.length : null, note: document.getElementById('bootNote') ? document.getElementById('bootNote').textContent : '' }))()`).catch(e => ({ err: String(e) }));
  console.log('STATE', JSON.stringify(st));
  await cdp.shot('45-file-home');
  await ev("location.hash='#/read/36'").catch(e => console.log('nav err', String(e)));
  await sleep(1500); await cdp.shot('46-file-yasin');
  const q = await ev("document.querySelector('.qtext') ? document.querySelector('.qtext').innerText.slice(0,50) : 'none'").catch(e => 'err');
  console.log('QTEXT', q);
  await ev("location.hash='#/adhkar/1'").catch(()=>{});
  await sleep(1200); await cdp.shot('47-file-adhkar');
});
