/* البدر — boot: load data, register service worker, reminders */
(function (global) {
  'use strict';
  const B = global.B, UI = global.UI;

  const BOOT_NOTES = {
    quran: 'جارٍ تحميل المصحف…',
    tafsir: 'جارٍ تحميل التفسير الميسر…',
    adhkar: 'جارٍ تحميل الأذكار…',
    nawawi: 'جارٍ تحميل الأحاديث…',
    asma: 'جارٍ تحميل الأسماء الحسنى…',
    cities: 'جارٍ تحميل المدن…',
    bukhari: 'جارٍ تحميل صحيح البخاري…',
    muslim: 'جارٍ تحميل صحيح مسلم…'
  };

  function start() {
    const fill = document.getElementById('bootFill');
    const note = document.getElementById('bootNote');
    B.loadAll((p, key) => {
      if (fill) fill.style.width = Math.round(p * 100) + '%';
      if (note && BOOT_NOTES[key]) note.textContent = BOOT_NOTES[key];
    }).then(() => {
      document.getElementById('boot').hidden = true;
      document.getElementById('app').hidden = false;
      UI.applyFontSize(UI.settings().fontSize);
      document.documentElement.dataset.theme = UI.settings().theme;
      if (!location.hash) location.hash = '#/home';
      UI.render();
      startReminders();
      /* تحميل الصحيحين في الخلفية بعد ظهور الواجهة */
      setTimeout(() => {
        B.loadHadith().then(() => {
          if ((location.hash || '').indexOf('#/hadith') === 0) UI.render();
        }).catch(() => { });
      }, 1500);
      /* إبلاغ الغلاف الأصلي أن التطبيق جاهز فعلاً */
      try {
        if (global.flutter_inappwebview && global.flutter_inappwebview.callHandler) {
          global.flutter_inappwebview.callHandler('badrReady');
        }
      } catch (e) { }
    }).catch(err => {
      if (note) {
        note.innerHTML = 'تعذر تحميل بيانات التطبيق.<br><span style="font-size:11px">' +
          B.esc(err.message) + '</span><br><br>افتح التطبيق مرة واحدة وأنت متصل ليكتمل التحميل.';
      }
      console.error(err);
      try {
        if (global.flutter_inappwebview && global.flutter_inappwebview.callHandler) {
          global.flutter_inappwebview.callHandler('badrBootError', String((err && err.message) || err));
        }
      } catch (e) { }
    });
  }

  /* ---------- service worker ---------- */
  function registerSW() {
    try {
      if (location.protocol === 'file:') return;   /* داخل التطبيق لا حاجة له */
      if (!('serviceWorker' in navigator) || !navigator.serviceWorker) return;
      navigator.serviceWorker.register('./sw.js').catch(() => { });
    } catch (e) { /* sandboxed contexts (embedded viewers) have no service worker */ }
  }

  /* ---------- reminders ---------- */
  function notify(title, body) {
    try {
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
    } catch (e) { return; }
    navigator.serviceWorker.ready.then(reg => {
      reg.showNotification(title, {
        body, icon: './icons/icon-192.png', badge: './icons/icon-192.png',
        tag: 'badr-' + Date.now(), dir: 'rtl', lang: 'ar'
      });
    }).catch(() => { });
  }

  function startReminders() {
    const fired = B.store.get('fired', {});
    const check = () => {
      const s = UI.settings();
      if (!s.reminders) return;
      const now = new Date();
      const hm = B.pad2(now.getHours()) + ':' + B.pad2(now.getMinutes());
      const day = B.dayKey();
      const mark = k => { fired[day + ':' + k] = 1; B.store.set('fired', fired); };
      if (hm === s.adhkarMorning && !fired[day + ':m']) {
        notify('أذكار الصباح', 'حان وقت أذكار الصباح — افتح البدر.');
        mark('m');
      }
      if (hm === s.adhkarEvening && !fired[day + ':e']) {
        notify('أذكار المساء', 'حان وقت أذكار المساء — افتح البدر.');
        mark('e');
      }
      if (s.prayerAlerts) {
        const p = B.prayerDates(now, s.city.lat, s.city.lon, { method: s.method, asr: s.asr });
        ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].forEach(k => {
          const d = p[k];
          if (!d) return;
          if (B.pad2(d.getHours()) + ':' + B.pad2(d.getMinutes()) === hm && !fired[day + ':p' + k]) {
            notify('حان وقت ' + B.PRAYER_NAMES[k], s.city.name + ' — ' + B.fmtTime(d.getHours(), d.getMinutes()));
            mark('p' + k);
          }
        });
      }
      // prune old entries
      const keys = Object.keys(fired);
      if (keys.length > 40) { keys.slice(0, keys.length - 40).forEach(k => delete fired[k]); B.store.set('fired', fired); }
    };
    check();
    setInterval(check, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  }

  registerSW();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})(window);
