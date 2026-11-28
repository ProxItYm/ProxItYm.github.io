'use strict';

(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  /* ── intro cutscene ─────────────────────────────────────── */

  const intro = document.getElementById('intro');
  if (intro) {
    let seen = false;
    try {
      seen = sessionStorage.getItem('3cue-intro') === '1';
    } catch {
      seen = false;
    }
    const skipIntro = seen || reduceMotion || location.search.includes('intro=0');

    if (skipIntro) {
      intro.remove();
    } else {
      document.documentElement.classList.add('intro-lock', 'intro-running');
      try {
        sessionStorage.setItem('3cue-intro', '1');
      } catch {
        /* private mode */
      }

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        intro.classList.add('done');
        document.documentElement.classList.remove('intro-lock', 'intro-running');
        setTimeout(() => intro.remove(), 1000);
      };

      const timer = setTimeout(finish, 1900);
      intro.addEventListener('pointerdown', () => {
        clearTimeout(timer);
        finish();
      });
      window.addEventListener('keydown', () => {
        clearTimeout(timer);
        finish();
      }, { once: true });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          clearTimeout(timer);
          finish();
        }
      });
    }
  }

  /* ── header + scroll progress ───────────────────────────── */

  const header = document.getElementById('top');
  const nav = document.getElementById('nav');
  const toggle = document.getElementById('navToggle');
  const scrollBar = document.getElementById('scrollBar');

  const onScroll = () => {
    if (header) header.classList.toggle('scrolled', window.scrollY > 8);
    if (scrollBar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0;
      scrollBar.style.width = pct.toFixed(2) + '%';
    }
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    nav.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  /* ── reveal on scroll ───────────────────────────────────── */

  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          observer.unobserve(entry.target);
        }
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    reveals.forEach((el) => observer.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('in-view'));
  }

  /* ── counters ───────────────────────────────────────────── */

  const counters = [...document.querySelectorAll('[data-count]')];
  const animateCount = (el) => {
    const target = Number(el.dataset.count || 0);
    const suffix = el.dataset.suffix || '';
    if (reduceMotion) {
      el.textContent = target.toLocaleString() + suffix;
      return;
    }
    const started = performance.now();
    const duration = 1100;
    const step = (now) => {
      const p = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased).toLocaleString() + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if ('IntersectionObserver' in window) {
    const counterObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          animateCount(entry.target);
          counterObserver.unobserve(entry.target);
        }
      }
    }, { threshold: 0.5 });
    counters.forEach((el) => counterObserver.observe(el));
  } else {
    counters.forEach(animateCount);
  }

  /* ── 3D tilt ────────────────────────────────────────────── */

  if (finePointer && !reduceMotion) {
    const tiltables = document.querySelectorAll(
      '.card, .download-card, .panel-mock, .search-mock, .warn-mock, .ext-mock, .cinema-frame'
    );
    for (const el of tiltables) {
      el.classList.add('tilt');
      el.addEventListener('pointermove', (event) => {
        const rect = el.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        el.style.transform = `perspective(900px) rotateX(${(-y * 4.5).toFixed(2)}deg) rotateY(${(x * 4.5).toFixed(2)}deg) translateY(-2px)`;
      });
      el.addEventListener('pointerleave', () => {
        el.style.transform = '';
      });
    }
  }

  /* ── hero constellation ─────────────────────────────────── */

  const hero = document.querySelector('.hero');
  const starsCanvas = document.getElementById('heroStars');
  if (hero && starsCanvas) {
    const ctx = starsCanvas.getContext('2d');
    const stars = [];
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = hero.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.round(rect.width * dpr);
      height = Math.round(rect.height * dpr);
      starsCanvas.width = width;
      starsCanvas.height = height;
      starsCanvas.style.width = rect.width + 'px';
      starsCanvas.style.height = rect.height + 'px';
      seed();
    };

    const seed = () => {
      stars.length = 0;
      const count = Math.min(52, Math.round(width / (22 * dpr)));
      for (let i = 0; i < count; i++) {
        stars.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.12 * dpr,
          vy: (Math.random() - 0.5) * 0.12 * dpr,
          r: (Math.random() * 0.8 + 0.35) * dpr,
          a: Math.random() * 0.3 + 0.08
        });
      }
    };

    const paint = () => {
      ctx.clearRect(0, 0, width, height);
      const link = 120 * dpr;
      for (const star of stars) {
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${star.a})`;
        ctx.fill();
      }
      for (let i = 0; i < stars.length; i++) {
        for (let j = i + 1; j < stars.length; j++) {
          const dx = stars[i].x - stars[j].x;
          const dy = stars[i].y - stars[j].y;
          const dist = Math.hypot(dx, dy);
          if (dist > link) continue;
          ctx.beginPath();
          ctx.moveTo(stars[i].x, stars[i].y);
          ctx.lineTo(stars[j].x, stars[j].y);
          ctx.strokeStyle = `rgba(255,255,255,${0.05 * (1 - dist / link)})`;
          ctx.lineWidth = dpr * 0.5;
          ctx.stroke();
        }
      }
    };

    resize();
    window.addEventListener('resize', resize);
    if (!reduceMotion) {
      const frame = () => {
        requestAnimationFrame(frame);
        if (document.hidden) return;
        for (const star of stars) {
          star.x += star.vx;
          star.y += star.vy;
          if (star.x < -10) star.x = width + 10;
          if (star.x > width + 10) star.x = -10;
          if (star.y < -10) star.y = height + 10;
          if (star.y > height + 10) star.y = -10;
        }
        paint();
      };
      frame();
    } else {
      paint();
    }
  }

  /* ── cutscene ───────────────────────────────────────────── */

  const cinema = document.getElementById('cinema');
  if (cinema) {
    const scenes = [...cinema.querySelectorAll('.scene')];
    const dots = [...cinema.querySelectorAll('#cineDots i')];
    const caption = document.getElementById('cineCaption');
    const progress = document.getElementById('cineProgress');
    const playBtn = document.getElementById('cinePlay');
    const tabTitle = document.getElementById('cineTabTitle');
    const url = document.getElementById('cineUrl');
    const query = document.getElementById('cineQuery');
    const shieldCount = document.getElementById('cineShieldCount');
    const cursor = document.getElementById('cineCursor');

    const captions = [
      'Search inside the browser',
      'Web results with a knowledge card',
      'Images, full width',
      'Shields cancel requests before they run',
      'Safety stops what looks wrong'
    ];
    const urls = [
      'Search 3cUE or enter address',
      '3cue://search?q=roblox&t=all',
      '3cue://search?q=roblox&t=images',
      'https://example.com',
      '3cue://warning'
    ];
    const titles = ['New Tab', 'roblox — 3cUE Search', 'roblox — 3cUE Search', 'example.com — 3cUE Browser', 'Security warning — 3cUE Browser'];
    const cursors = [[63, 43], [31, 34], [50, 57], [70, 45], [54, 61]];
    const durations = [4800, 5600, 4600, 5600, 5200];

    let index = 0;
    let timer = null;
    let typeTimer = null;
    let tickTimer = null;
    let hovered = false;
    let paused = reduceMotion;

    const clearTimers = () => {
      clearTimeout(timer);
      clearInterval(typeTimer);
      clearInterval(tickTimer);
    };

    const typeQuery = () => {
      clearInterval(typeTimer);
      query.textContent = '';
      if (reduceMotion) {
        query.textContent = 'roblox';
        return;
      }
      let i = 0;
      const text = 'roblox';
      typeTimer = setInterval(() => {
        i++;
        query.textContent = text.slice(0, i);
        if (i >= text.length) clearInterval(typeTimer);
      }, 110);
    };

    const tickShield = () => {
      clearInterval(tickTimer);
      shieldCount.textContent = '0';
      if (reduceMotion) {
        shieldCount.textContent = '37';
        return;
      }
      let value = 0;
      tickTimer = setInterval(() => {
        value += 2;
        if (value >= 37) {
          value = 37;
          clearInterval(tickTimer);
        }
        shieldCount.textContent = String(value);
      }, 70);
    };

    const resetProgress = () => {
      progress.style.transition = 'none';
      progress.style.width = '0%';
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          progress.style.transition = `width ${durations[index]}ms linear`;
          progress.style.width = '100%';
        });
      });
    };

    const show = (next) => {
      clearTimers();
      index = next;
      scenes.forEach((scene, i) => scene.classList.toggle('active', i === index));
      dots.forEach((dot, i) => dot.classList.toggle('on', i === index));
      caption.textContent = captions[index];
      url.textContent = urls[index];
      tabTitle.textContent = titles[index];
      cursor.style.left = cursors[index][0] + '%';
      cursor.style.top = cursors[index][1] + '%';
      cursor.classList.remove('click');
      void cursor.offsetWidth;
      cursor.classList.add('click');

      const frame = cinema.querySelector('.cinema-frame');
      if (frame) {
        frame.classList.remove('scene-change');
        void frame.offsetWidth;
        frame.classList.add('scene-change');
      }

      if (index === 0) typeQuery();
      if (index === 3) tickShield();
      resetProgress();
    };

    const schedule = () => {
      clearTimeout(timer);
      if (paused || hovered || reduceMotion) return;
      timer = setTimeout(() => {
        show((index + 1) % scenes.length);
        schedule();
      }, durations[index]);
    };

    const renderPlay = () => {
      playBtn.innerHTML = paused
        ? '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4.8l8 5.2-8 5.2z" fill="currentColor" stroke="none"/></svg>'
        : '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 5.5v9M12.5 5.5v9"/></svg>';
      playBtn.setAttribute('aria-label', paused ? 'Play demo' : 'Pause demo');
    };

    playBtn.addEventListener('click', () => {
      paused = !paused;
      renderPlay();
      if (paused) {
        clearTimers();
        progress.style.transition = 'none';
      } else {
        show(index);
        schedule();
      }
    });

    cinema.addEventListener('pointerenter', () => {
      hovered = true;
      clearTimeout(timer);
      progress.style.transition = 'none';
    });
    cinema.addEventListener('pointerleave', () => {
      hovered = false;
      if (!paused) {
        show(index);
        schedule();
      }
    });

    show(0);
    renderPlay();
    schedule();
  }

  /* ── copy checksums ─────────────────────────────────────── */

  document.addEventListener('click', async (event) => {
    const button = event.target.closest('.copy');
    if (!button) return;
    const value = button.dataset.copy || '';
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement('textarea');
      area.value = value;
      document.body.append(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    const previous = button.textContent;
    button.textContent = 'Copied';
    setTimeout(() => { button.textContent = previous; }, 1400);
  });
})();
