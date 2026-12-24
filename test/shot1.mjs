import { run } from './cdp.mjs';
run(async (cdp, { sleep }) => {
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'Africa/Cairo' });
  await cdp.send('Page.navigate', { url: process.env.PREVIEW_URL });
  await sleep(6500);
  await cdp.shot('50-file');
  console.log('done');
});
