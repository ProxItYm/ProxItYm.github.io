'use strict';

/* Download page: say plainly what runs here before anyone clicks a button. */

(function () {
  const $ = (id) => document.getElementById(id);

  function detect() {
    const ua = navigator.userAgent || '';
    const platform = navigator.platform || '';
    const touch = (navigator.maxTouchPoints || 0) > 1;

    if (/iPad/.test(ua) || (platform === 'MacIntel' && touch)) return 'ipados';
    if (/iPhone|iPod/.test(ua)) return 'ios';
    if (/Android/.test(ua)) return 'android';
    if (/CrOS/.test(ua)) return 'chromeos';
    if (/Windows/.test(ua) || /Win/.test(platform)) return 'windows';
    if (/Macintosh|Mac OS X/.test(ua) || /Mac/.test(platform)) return 'macos';
    if (/Linux|X11/.test(ua) || /Linux/.test(platform)) return 'linux';
    return 'unknown';
  }

  const COPY = {
    windows: {
      state: 'ok',
      title: "You're on Windows — the download below will work",
      text: 'Pick the installer for a normal install, or the portable file if you would rather not install anything.',
      icon: '<svg viewBox="0 0 24 24"><path d="M3 5.4l8-1.1v7.4H3z"/><path d="M12.4 4.1L21 3v8.7h-8.6z"/><path d="M3 12.9h8v7.5l-8-1.1z"/><path d="M12.4 12.9H21V21l-8.6-1.1z"/></svg>'
    },
    ipados: {
      state: 'nope',
      title: 'This is an iPad — there is no download for it',
      text: '3cUE Browser is a Windows desktop app on Chromium. iPads cannot install it: iOS only runs apps from the App Store, and there is no iPad build there.',
      icon: '<svg viewBox="0 0 24 24"><rect x="5" y="2.5" width="14" height="19" rx="2.2"/><path d="M10.4 18.6h3.2"/></svg>'
    },
    ios: {
      state: 'nope',
      title: 'This is an iPhone — there is no download for it',
      text: '3cUE Browser is a Windows desktop app on Chromium. iPhones cannot install it: iOS only runs apps from the App Store, and there is no iOS build there.',
      icon: '<svg viewBox="0 0 24 24"><rect x="6.5" y="2.5" width="11" height="19" rx="2.4"/><path d="M10.6 18.8h2.8"/></svg>'
    },
    android: {
      state: 'nope',
      title: 'This is Android — there is no download for it',
      text: '3cUE Browser is a Windows desktop app on Chromium, and there is no Android build. Nothing will download here, and no button is missing.',
      icon: '<svg viewBox="0 0 24 24"><rect x="5" y="7" width="14" height="13" rx="2.4"/><path d="M8 4l1.4 2.6M16 4l-1.4 2.6"/></svg>'
    },
    macos: {
      state: 'nope',
      title: 'This is a Mac — there is no download for it',
      text: '3cUE Browser ships for Windows only. There is no macOS build, so no file will start here.',
      icon: '<svg viewBox="0 0 24 24"><rect x="2.6" y="4" width="18.8" height="12" rx="2"/><path d="M8 20h8"/><path d="M12 16v4"/></svg>'
    },
    linux: {
      state: 'nope',
      title: 'This is Linux — there is no download for it',
      text: '3cUE Browser ships for Windows only. There is no Linux build, so no file will start here.',
      icon: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12.4" rx="2"/><path d="M7 20h10"/><path d="M12 16.4V20"/></svg>'
    },
    chromeos: {
      state: 'nope',
      title: 'This is a Chromebook — there is no download for it',
      text: '3cUE Browser is a Windows desktop app. ChromeOS cannot run Windows installers, and there is no ChromeOS build.',
      icon: '<svg viewBox="0 0 24 24"><rect x="2.6" y="4" width="18.8" height="12" rx="2"/><path d="M2.6 16h18.8"/></svg>'
    },
    unknown: {
      state: 'nope',
      title: 'We cannot tell what device this is',
      text: '3cUE Browser runs on Windows 10 and 11. If you are on Windows and the buttons below stay hidden, the files are still here — scroll down.',
      icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 114.2 2.2c-.9.7-1.8 1.2-1.8 2.6"/><circle cx="12" cy="17.6" r=".7" fill="currentColor" stroke="none"/></svg>'
    }
  };

  function setState(key) {
    const info = COPY[key] || COPY.unknown;
    const banner = $('platform');
    banner.dataset.state = info.state;
    $('pfIcon').innerHTML = info.icon;
    $('pfTitle').textContent = info.title;
    $('pfText').textContent = info.text;

    const actions = $('pfActions');
    actions.textContent = '';

    const files = $('dlFiles');
    const help = $('help');

    if (key === 'windows') {
      files.hidden = false;
      const jump = document.createElement('a');
      jump.className = 'btn btn-primary';
      jump.href = '#dlFiles';
      jump.textContent = 'Show the files';
      actions.append(jump);
    } else if (key === 'unknown') {
      files.hidden = false;
    } else {
      files.hidden = true;
      if (help) help.hidden = true;
      const back = document.createElement('a');
      back.className = 'btn btn-ghost';
      back.href = './';
      back.textContent = 'Back to the site';
      actions.append(back);
    }

    const other = $('otherText');
    if (other && key !== 'windows' && key !== 'unknown') {
      other.textContent = `${info.title.replace(/^This is (an? )?/, 'You are on ').replace(/ —.*$/, '')}: `
        + '3cUE Browser is built on Chromium and ships for Windows only. That is why no file starts when you click — there is nothing here built for this device.';
    }
  }

  function wireDownload(buttonId, statusId, filename, size) {
    const button = $(buttonId);
    const status = $(statusId);
    if (!button || !status) return;

    button.addEventListener('click', () => {
      button.classList.add('is-busy');
      status.hidden = false;
      status.dataset.tone = 'ok';
      status.textContent = `Starting ${filename} (${size}). It saves to your Downloads folder — `
        + 'some browsers do not open a window, so check there in a second.';

      setTimeout(() => {
        button.classList.remove('is-busy');
        status.textContent = `${filename} should be in Downloads. If it is not, the steps below fix it.`;
      }, 4000);
    });
  }

  setState(detect());
  wireDownload('btnInstaller', 'statusInstaller', '3cUE-Browser-Setup-1.9.4.exe', '116.8 MB');
  wireDownload('btnPortable', 'statusPortable', '3cUE-Browser-1.9.4-portable.exe', '106.3 MB');
})();
