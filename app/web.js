'use strict';

/* 3cUE Web — instant answers + private search, running entirely in the page. */

const $ = (id) => document.getElementById(id);

const THEMES = ['obsidian', 'graphite', 'midnight', 'paper'];
const ACCENTS = ['mono', 'mint', 'sky', 'amber', 'rose'];
const CACHE_TTL = 10 * 60 * 1000;
const CACHE_MAX = 24;

const DEFAULT_LINKS = [
  { host: 'wikipedia.org', url: 'https://wikipedia.org', title: 'Wikipedia' },
  { host: 'github.com', url: 'https://github.com', title: 'GitHub' },
  { host: 'youtube.com', url: 'https://youtube.com', title: 'YouTube' },
  { host: 'reddit.com', url: 'https://reddit.com', title: 'Reddit' },
  { host: 'news.ycombinator.com', url: 'https://news.ycombinator.com', title: 'Hacker News' },
  { host: 'stackoverflow.com', url: 'https://stackoverflow.com', title: 'Stack Overflow' },
  { host: 'developer.mozilla.org', url: 'https://developer.mozilla.org', title: 'MDN' },
  { host: 'twitch.tv', url: 'https://twitch.tv', title: 'Twitch' }
];

const PROVIDERS = [
  { id: 'pollinations', url: 'https://text.pollinations.ai/openai', model: 'openai-fast' },
  { id: 'llm7', url: 'https://api.llm7.io/v1/chat/completions', model: 'mistral-Nemo-Instruct-2407' }
];

const SYSTEM = [
  'You are 3cUE AI, the assistant built into the 3cUE Browser.',
  'Answer the question directly in the first sentence, then add only the detail that earns its place.',
  'Be concise: two to five short paragraphs, or a compact list. Use light markdown only.',
  'If you are unsure, say what you know and what the reader should verify.',
  'Never mention which company or model powers you; you are 3cUE AI.'
].join(' ');

const state = {
  controller: null,
  requestId: 0,
  text: '',
  hasModel: false,
  quick: '',
  links: []
};

/* ── storage ─────────────────────────────────────────── */

function load(key, fallback) {
  try {
    const raw = localStorage.getItem('3cue.web.' + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem('3cue.web.' + key, JSON.stringify(value));
  } catch {
    /* private mode */
  }
}

function cacheGet(key) {
  const all = load('cache', {});
  const hit = all[key];
  if (!hit) return '';
  if (Date.now() - hit.at > CACHE_TTL) return '';
  return hit.text;
}

function cacheSet(key, text) {
  const all = load('cache', {});
  all[key] = { text, at: Date.now() };
  const keys = Object.keys(all);
  while (keys.length > CACHE_MAX) {
    delete all[keys.shift()];
  }
  save('cache', all);
}

/* ── markdown (DOM only, no innerHTML) ───────────────── */

function inline(text, into) {
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((https?:\/\/[^)\s]+)\))/g;
  let last = 0;
  let match;
  while ((match = pattern.exec(text))) {
    if (match.index > last) into.append(document.createTextNode(text.slice(last, match.index)));
    const token = match[0];
    if (token.startsWith('**')) {
      const strong = document.createElement('strong');
      strong.textContent = token.slice(2, -2);
      into.append(strong);
    } else if (token.startsWith('`')) {
      const code = document.createElement('code');
      code.textContent = token.slice(1, -1);
      into.append(code);
    } else {
      const label = /\[([^\]]+)\]/.exec(token)[1];
      const link = document.createElement('a');
      link.textContent = label;
      link.href = match[2];
      link.target = '_blank';
      link.rel = 'noopener';
      into.append(link);
    }
    last = pattern.lastIndex;
  }
  if (last < text.length) into.append(document.createTextNode(text.slice(last)));
}

function renderMarkdown(container, text) {
  container.textContent = '';
  const lines = String(text || '').split(/\r?\n/);
  let list = null;
  let code = null;
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    if (code) {
      if (line.trim().startsWith('```')) {
        container.append(code);
        code = null;
      } else {
        code.textContent += line + '\n';
      }
      continue;
    }
    if (line.trim().startsWith('```')) {
      list = null;
      code = document.createElement('pre');
      continue;
    }
    if (!line.trim()) {
      list = null;
      continue;
    }
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    if (bullet) {
      if (!list) {
        list = document.createElement('ul');
        container.append(list);
      }
      const li = document.createElement('li');
      inline(bullet[1], li);
      list.append(li);
      continue;
    }
    const numbered = /^\s*(\d+)[.)]\s+(.*)$/.exec(line);
    if (numbered) {
      if (!list || list.tagName !== 'OL') {
        list = document.createElement('ol');
        container.append(list);
      }
      const li = document.createElement('li');
      inline(numbered[2], li);
      list.append(li);
      continue;
    }
    list = null;
    const p = document.createElement('p');
    inline(line, p);
    container.append(p);
  }
  if (code) container.append(code);
}

/* ── web answers (Wikipedia search, CORS-safe) ───────── */

async function wikiSearch(query) {
  const url = 'https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*'
    + `&srlimit=5&srsearch=${encodeURIComponent(query)}`;
  try {
    const res = await fetch(url);
    if (!res.ok) return { results: [], extract: '' };
    const data = await res.json();
    const hits = (data.query && data.query.search) || [];
    const results = hits.map((hit) => ({
      title: hit.title,
      snippet: String(hit.snippet || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim(),
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /g, '_'))}`
    }));

    let extract = '';
    if (hits.length) {
      const summary = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hits[0].title.replace(/ /g, '_'))}`
      ).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (summary && summary.extract) extract = summary.extract;
    }
    return { results, extract };
  } catch {
    return { results: [], extract: '' };
  }
}

/* ── the model ───────────────────────────────────────── */

async function askModel(question, onDelta, signal) {
  let lastError = null;

  for (const provider of PROVIDERS) {
    try {
      const response = await fetch(provider.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify({
          model: provider.model,
          stream: true,
          messages: [
            { role: 'system', content: SYSTEM },
            { role: 'user', content: question }
          ]
        }),
        signal
      });

      if (!response.ok) {
        lastError = new Error(`status ${response.status}`);
        continue;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let answer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          try {
            const parsed = JSON.parse(payload);
            const delta = parsed.choices?.[0]?.delta?.content || '';
            if (!delta) continue;
            answer += delta;
            onDelta(delta);
          } catch {
            /* partial frame */
          }
        }
      }

      if (answer.trim()) return answer.trim();
      lastError = new Error('empty answer');
    } catch (err) {
      if (err.name === 'AbortError') throw err;
      lastError = err;
    }
  }

  throw lastError || new Error('no provider answered');
}

/* ── answer card ─────────────────────────────────────── */

function setNote(text, tone) {
  const note = $('aNote');
  note.textContent = text;
  note.dataset.tone = tone || '';
}

function dots() {
  const span = document.createElement('span');
  span.className = 'dots';
  span.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
  return span;
}

function showQuick() {
  if (!state.quick || state.hasModel) return;
  const body = $('aBody');
  body.textContent = '';
  const p = document.createElement('div');
  renderMarkdown(p, state.quick);
  body.append(p);
}

async function ask(question) {
  const query = String(question || '').trim();
  if (!query) return;

  if (state.controller) state.controller.abort();
  const controller = new AbortController();
  state.controller = controller;
  const requestId = ++state.requestId;

  state.text = '';
  state.hasModel = false;
  state.quick = '';

  $('answer').hidden = false;
  $('results').hidden = true;
  $('aBody').textContent = '';
  $('aBody').append(dots());
  $('aCopy').hidden = true;
  $('aStop').hidden = false;
  setNote('Looking…', 'busy');
  $('answer').scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  // Layer one: whatever the web already knows, rendered immediately.
  wikiSearch(query).then(({ results, extract }) => {
    if (requestId !== state.requestId) return;
    if (results.length) renderResults(results, query);
    state.quick = extract;
    if (!state.hasModel && extract) {
      showQuick();
      setNote('From the web — asking 3cUE AI…', '');
    }
  }).catch(() => {});

  const cached = cacheGet(query);
  if (cached) {
    state.hasModel = true;
    state.text = cached;
    renderMarkdown($('aBody'), cached);
    setNote('Answered from cache', 'ok');
    $('aStop').hidden = true;
    $('aCopy').hidden = false;
    return;
  }

  const started = Date.now();
  let streamed = false;

  try {
    const answer = await askModel(query, (delta) => {
      if (requestId !== state.requestId) return;
      if (!streamed) {
        streamed = true;
        state.hasModel = true;
        $('aBody').textContent = '';
      }
      state.text += delta;
      renderMarkdown($('aBody'), state.text);
    }, controller.signal);

    if (requestId !== state.requestId) return;
    state.hasModel = true;
    state.text = answer;
    renderMarkdown($('aBody'), answer);
    cacheSet(query, answer);
    setNote(`Answered in ${((Date.now() - started) / 1000).toFixed(1)}s`, 'ok');
  } catch (err) {
    if (requestId !== state.requestId) return;
    if (err.name === 'AbortError') {
      setNote('Stopped', 'warn');
    } else if (state.quick) {
      showQuick();
      setNote('AI is busy right now — showing what the web says', 'warn');
    } else {
      $('aBody').textContent = '';
      const p = document.createElement('p');
      p.textContent = 'No answer came back. Try again, or open one of the results below.';
      $('aBody').append(p);
      setNote('AI unavailable', 'warn');
    }
  } finally {
    if (requestId === state.requestId) {
      $('aStop').hidden = true;
      $('aCopy').hidden = !state.text;
    }
  }
}

function renderResults(results, query) {
  const list = $('rList');
  list.textContent = '';
  for (const item of results.slice(0, 5)) {
    const a = document.createElement('a');
    a.className = 'r-item';
    a.href = item.url;
    a.target = '_blank';
    a.rel = 'noopener';
    const title = document.createElement('span');
    title.className = 'r-title';
    title.textContent = item.title;
    const snip = document.createElement('span');
    snip.className = 'r-snip';
    snip.textContent = item.snippet;
    a.append(title, snip);
    list.append(a);
  }

  const engines = [
    { label: 'DuckDuckGo', url: `https://duckduckgo.com/?q=${encodeURIComponent(query)}` },
    { label: 'Bing', url: `https://www.bing.com/search?q=${encodeURIComponent(query)}` },
    { label: 'Google', url: `https://www.google.com/search?q=${encodeURIComponent(query)}` }
  ];
  const row = document.createElement('div');
  row.className = 'chips';
  row.style.justifyContent = 'flex-start';
  for (const engine of engines) {
    const link = document.createElement('a');
    link.className = 'chip';
    link.href = engine.url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = engine.label;
    row.append(link);
  }
  list.append(row);
  $('results').hidden = false;
}

/* ── shortlist ───────────────────────────────────────── */

function renderLinks() {
  const box = $('links');
  box.textContent = '';
  for (const site of state.links) {
    const a = document.createElement('a');
    a.className = 'link';
    a.href = site.url;
    a.title = site.title || site.host;

    const fav = document.createElement('span');
    fav.className = 'fav';
    fav.textContent = (site.title || site.host).slice(0, 1).toUpperCase();
    const img = document.createElement('img');
    img.src = `https://icons.duckduckgo.com/ip3/${site.host}.ico`;
    img.alt = '';
    img.addEventListener('load', () => { fav.textContent = ''; fav.append(img); });
    img.addEventListener('error', () => img.remove());

    const label = document.createElement('span');
    label.className = 'lbl';
    label.textContent = site.title || site.host;

    a.append(fav, label);
    box.append(a);
  }
}

function addLink() {
  const input = window.prompt('Site address', 'https://');
  if (!input) return;
  let url;
  try {
    url = new URL(input.includes('://') ? input : `https://${input}`);
  } catch {
    return;
  }
  if (!/^https?:$/.test(url.protocol)) return;
  const host = url.hostname.replace(/^www\./, '');
  state.links.push({ host, url: url.toString(), title: host });
  save('links', state.links);
  renderLinks();
}

/* ── theme ───────────────────────────────────────────── */

const THEME_NAMES = { obsidian: 'Obsidian', graphite: 'Graphite', midnight: 'Midnight', paper: 'Paper' };

function applyTheme() {
  const theme = load('theme', 'obsidian');
  const accent = load('accent', 'mono');
  document.body.dataset.theme = THEMES.includes(theme) ? theme : 'obsidian';
  document.body.dataset.accent = ACCENTS.includes(accent) ? accent : 'mono';
  $('themeName').textContent = THEME_NAMES[document.body.dataset.theme] || 'Obsidian';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', document.body.dataset.theme === 'paper' ? '#f4f4f7' : '#0a0a0b');
}

/* ── omnibox ─────────────────────────────────────────── */

function looksLikeUrl(value) {
  if (/^https?:\/\//i.test(value)) return true;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(value) && !value.includes(' ');
}

function submit(value) {
  const query = String(value || '').trim();
  if (!query) return;
  if (looksLikeUrl(query)) {
    window.location.href = query.includes('://') ? query : `https://${query}`;
    return;
  }
  ask(query);
}

/* ── clock ───────────────────────────────────────────── */

function tick() {
  const now = new Date();
  $('clock').textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  $('date').textContent = now.toLocaleDateString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric'
  });
}

/* ── boot ────────────────────────────────────────────── */

function boot() {
  tick();
  setInterval(tick, 10000);

  state.links = load('links', DEFAULT_LINKS);
  applyTheme();
  renderLinks();

  let holdTimer = null;
  const themeBtn = $('themeBtn');

  themeBtn.addEventListener('click', () => {
    const current = load('theme', 'obsidian');
    const next = THEMES[(THEMES.indexOf(current) + 1) % THEMES.length];
    save('theme', next);
    applyTheme();
  });

  themeBtn.addEventListener('pointerdown', () => {
    holdTimer = setTimeout(() => {
      holdTimer = null;
      const current = load('accent', 'mono');
      const next = ACCENTS[(ACCENTS.indexOf(current) + 1) % ACCENTS.length];
      save('accent', next);
      applyTheme();
    }, 600);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
    themeBtn.addEventListener(type, () => {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    });
  }

  $('omniForm').addEventListener('submit', (event) => {
    event.preventDefault();
    submit($('q').value);
  });

  for (const chip of document.querySelectorAll('#chips .chip')) {
    chip.addEventListener('click', () => {
      $('q').value = chip.dataset.q || '';
      ask(chip.dataset.q);
    });
  }

  $('aStop').addEventListener('click', () => {
    if (state.controller) state.controller.abort();
  });

  $('aCopy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(state.text);
      $('aCopy').textContent = 'Copied';
      setTimeout(() => { $('aCopy').textContent = 'Copy'; }, 1400);
    } catch {
      /* clipboard blocked */
    }
  });

  $('addLink').addEventListener('click', addLink);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  const params = new URLSearchParams(window.location.search);
  const q = params.get('q');
  if (q) {
    $('q').value = q;
    ask(q);
  }
}

boot();
