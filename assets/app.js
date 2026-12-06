/* Shared behaviour for every page of the course:
   - builds the top bar, sidebar, progress meter and prev/next footer
   - turns <script type="text/plain" class="code"> blocks into highlighted, copyable code
   - remembers which lessons you marked complete (localStorage, this browser only) */
{
  const LESSONS = [
    { file: '01-first-server.html', title: 'Your first Express server', blurb: 'How HTTP works, setting up Node and Express, sending text and JSON.', mins: 35 },
    { file: '02-rest-routes.html', title: 'REST thinking, routes, params and queries', blurb: 'Resources, verbs, status codes, :id params and ?query filters.', mins: 45 },
    { file: '03-crud.html', title: 'Request bodies and full CRUD', blurb: 'express.json(), POST, PUT, PATCH, DELETE and idempotency.', mins: 50 },
    { file: '04-middleware.html', title: 'Middleware: the pipeline', blurb: 'next(), ordering, loggers, guards, and third-party middleware.', mins: 50 },
    { file: '05-structure.html', title: 'Routers and project structure', blurb: 'express.Router, routes → controllers → services, config.', mins: 55 },
    { file: '06-errors-validation.html', title: 'Validation and error handling', blurb: 'Zod schemas, HttpError, async errors and one error handler.', mins: 55 },
    { file: '07-database.html', title: 'A real database with SQLite', blurb: 'Tables, prepared statements, SQL injection, swapping the data layer.', mins: 60 },
    { file: '08-auth.html', title: 'Authentication and authorization', blurb: 'Hashing passwords, JWTs, requireAuth, owners and roles.', mins: 70 },
    { file: '09-production.html', title: 'Production-grade API patterns', blurb: 'Pagination, sorting, CORS, helmet, rate limits, health checks.', mins: 55 },
    { file: '10-testing.html', title: 'Testing your API', blurb: 'node:test + supertest, test databases, testing auth and errors.', mins: 55 },
    { file: '11-capstone.html', title: 'Capstone: the gym booking API', blurb: 'Build a complete API from a spec, using everything you learned.', mins: 240 },
  ];

  const KEY = 'express-course-done';
  const readDone = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')) } catch { return new Set() } };
  const writeDone = (set) => { try { localStorage.setItem(KEY, JSON.stringify([...set])) } catch { /* storage unavailable: progress just isn't remembered */ } };
  const done = readDone();

  const here = location.pathname.split('/').pop() || 'index.html';
  const idx = LESSONS.findIndex(l => l.file === here);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- top bar + sidebar ---------- */
  const top = document.getElementById('topbar');
  if (top) {
    top.className = 'topbar';
    top.innerHTML = `
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="sidebar">Lessons</button>
      <a class="brand" href="index.html">Express &amp; REST, <span>line by line</span></a>
      <div class="grow"></div>
      <div class="meter" aria-live="polite"><span id="meter-text"></span><div class="bar"><i id="meter-bar"></i></div></div>`;
    const btn = top.querySelector('.menu-btn');
    if (!document.getElementById('sidebar')) btn.remove();
    else btn.addEventListener('click', () => {
      const open = document.body.classList.toggle('nav-open');
      btn.setAttribute('aria-expanded', String(open));
    });
  }

  const side = document.getElementById('sidebar');
  const renderSidebar = () => {
    if (!side) return;
    side.innerHTML = `
      <a class="home-link" href="index.html"${here === 'index.html' ? ' aria-current="page"' : ''}><span class="num">⌂</span><span>Course home</span></a>
      <h4>Lessons</h4>
      <ol>${LESSONS.map((l, i) => `
        <li class="${done.has(l.file) ? 'done' : ''}">
          <a href="${l.file}"${i === idx ? ' aria-current="page"' : ''}>
            <span class="num">${done.has(l.file) ? '✓' : i + 1}</span><span>${esc(l.title)}</span>
          </a>
        </li>`).join('')}
      </ol>`;
  };

  const renderMeter = () => {
    const n = LESSONS.filter(l => done.has(l.file)).length;
    const t = document.getElementById('meter-text');
    const b = document.getElementById('meter-bar');
    if (t) t.textContent = `${n} of ${LESSONS.length} done`;
    if (b) b.style.width = `${Math.round((n / LESSONS.length) * 100)}%`;
  };

  /* ---------- home page lesson list ---------- */
  const renderCourseList = () => {
    const list = document.getElementById('course-list');
    if (!list) return;
    list.innerHTML = LESSONS.map((l, i) => `
      <li class="${done.has(l.file) ? 'done' : ''}">
        <a href="${l.file}">
          <span class="n">${done.has(l.file) ? '✓' : i + 1}</span>
          <span><b>${esc(l.title)}</b><span>${esc(l.blurb)}</span><em>About ${l.mins >= 120 ? Math.round(l.mins / 60) + ' hours' : l.mins + ' min'}</em></span>
        </a>
      </li>`).join('');
  };

  /* ---------- syntax highlighting (small and dependency free) ---------- */
  const JS_KW = new Set('import from export default const let var function return if else for of in while do switch case break continue new class extends super this throw try catch finally async await typeof instanceof null undefined true false delete void yield static get set'.split(' '));
  const RULES = {
    js: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(\s*\()?/g,
    sh: /(#[^\n]*)|('(?:[^'\n])*'|"(?:\\.|[^"\\\n])*")|(\B-{1,2}[A-Za-z][\w-]*)|(\$[A-Za-z_][\w]*)/g,
    json: /("(?:\\.|[^"\\])*")(\s*:)?|(-?\b\d+(?:\.\d+)?\b)|\b(true|false|null)\b/g,
    env: /(#[^\n]*)|^([A-Z0-9_]+)(?==)/gm,
    http: /(#[^\n]*)|^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b|^([A-Za-z-]+)(?=:)|("(?:\\.|[^"\\])*")/gm,
    html: /(<!--[\s\S]*?-->)|(<\/?[A-Za-z][\w-]*|\/?>)|("[^"\n]*")|(\/\/[^\n]*)/g,
  };
  RULES.ps = RULES.sh;

  const highlight = (src, lang) => {
    const re = RULES[lang];
    if (!re) return esc(src);
    re.lastIndex = 0;
    let out = '', last = 0, m;
    const span = (cls, text) => `<span class="t-${cls}">${esc(text)}</span>`;
    while ((m = re.exec(src))) {
      if (m[0] === '') { re.lastIndex++; continue; }
      out += esc(src.slice(last, m.index));
      last = re.lastIndex;
      if (lang === 'js') {
        if (m[1]) out += span('c', m[1]);
        else if (m[2]) out += span('s', m[2]);
        else if (m[3]) out += span('n', m[3]);
        else if (m[4]) {
          const word = m[4];
          if (JS_KW.has(word)) out += span('k', word) + esc(m[5] || '');
          else if (m[5]) out += span('f', word) + esc(m[5]);
          else out += esc(word);
        }
      } else if (lang === 'sh' || lang === 'ps') {
        if (m[1]) out += span('c', m[1]);
        else if (m[2]) out += span('s', m[2]);
        else if (m[3]) out += span('p', m[3]);
        else if (m[4]) out += span('v', m[4]);
      } else if (lang === 'json') {
        if (m[1]) out += m[2] ? span('p', m[1]) + esc(m[2]) : span('s', m[1]);
        else if (m[3]) out += span('n', m[3]);
        else if (m[4]) out += span('k', m[4]);
      } else if (lang === 'env') {
        if (m[1]) out += span('c', m[1]);
        else out += span('p', m[2]);
      } else if (lang === 'http') {
        if (m[1]) out += span('c', m[1]);
        else if (m[2]) out += span('k', m[2]);
        else if (m[3]) out += span('p', m[3]);
        else if (m[4]) out += span('s', m[4]);
      } else if (lang === 'html') {
        if (m[1] || m[4]) out += span('c', m[1] || m[4]);
        else if (m[2]) out += span('k', m[2]);
        else if (m[3]) out += span('s', m[3]);
      }
    }
    return out + esc(src.slice(last));
  };

  const LANG_NAMES = { js: 'JavaScript', ps: 'PowerShell', sh: 'Terminal', json: 'JSON', out: 'Output', env: '.env', http: 'HTTP', txt: 'Text', sql: 'SQL', html: 'HTML' };

  const dedent = (text) => {
    const lines = text.replace(/^\s*\n/, '').replace(/\s+$/, '').split('\n');
    const indents = lines.filter(l => l.trim()).map(l => l.match(/^ */)[0].length);
    const cut = indents.length ? Math.min(...indents) : 0;
    return lines.map(l => l.slice(cut)).join('\n');
  };

  const copyText = async (text, btn) => {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
    }
    btn.textContent = ok ? 'Copied' : 'Select and copy';
    setTimeout(() => { btn.textContent = 'Copy'; }, 1600);
  };

  const buildBlock = (script) => {
    const lang = script.dataset.lang || 'js';
    // A closing script tag can't appear inside these blocks, so pages write it as <\/script>.
    const text = dedent(script.textContent).replace(/<\\\/script>/gi, '</script>');
    const fig = document.createElement('figure');
    fig.className = `codeblock lang-${lang}`;
    const label = script.dataset.file || script.dataset.title || LANG_NAMES[lang] || lang;
    fig.innerHTML = `<figcaption><span class="file">${esc(label)}</span><button class="copy" type="button">Copy</button></figcaption><pre><code>${highlight(text, lang)}</code></pre>`;
    fig.querySelector('.copy').addEventListener('click', (e) => copyText(text, e.currentTarget));
    return fig;
  };

  const TAB_KEY = 'express-course-shell';
  let preferredTab = 'PowerShell';
  try { preferredTab = localStorage.getItem(TAB_KEY) || preferredTab; } catch { /* ignore */ }

  const selectTab = (name) => {
    for (const group of document.querySelectorAll('.tabs')) {
      const buttons = [...group.querySelectorAll('.tablist button')];
      if (!buttons.some(b => b.textContent === name)) continue;
      for (const b of buttons) b.setAttribute('aria-selected', String(b.textContent === name));
      for (const f of group.querySelectorAll('.codeblock')) f.hidden = f.dataset.tab !== name;
    }
  };

  const renderCode = () => {
    for (const group of document.querySelectorAll('.tabs')) {
      const scripts = [...group.querySelectorAll('script.code')];
      const list = document.createElement('div');
      list.className = 'tablist';
      list.setAttribute('role', 'tablist');
      for (const s of scripts) {
        const name = s.dataset.tab;
        const b = document.createElement('button');
        b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = name;
        b.addEventListener('click', () => {
          preferredTab = name;
          try { localStorage.setItem(TAB_KEY, name); } catch { /* ignore */ }
          selectTab(name);
        });
        list.appendChild(b);
        const fig = buildBlock(s);
        fig.dataset.tab = name;
        s.replaceWith(fig);
      }
      group.prepend(list);
    }
    for (const s of document.querySelectorAll('script.code')) s.replaceWith(buildBlock(s));
    // fall back to the first tab in groups that don't contain the preferred one
    for (const group of document.querySelectorAll('.tabs')) {
      const names = [...group.querySelectorAll('.tablist button')].map(b => b.textContent);
      const pick = names.includes(preferredTab) ? preferredTab : names[0];
      for (const b of group.querySelectorAll('.tablist button')) b.setAttribute('aria-selected', String(b.textContent === pick));
      for (const f of group.querySelectorAll('.codeblock')) f.hidden = f.dataset.tab !== pick;
    }
  };

  /* ---------- "on this page" links ---------- */
  const renderToc = () => {
    const toc = document.getElementById('toc');
    if (!toc) return;
    const heads = [...document.querySelectorAll('.content h2')];
    toc.innerHTML = heads.map((h, i) => {
      if (!h.id) h.id = h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `section-${i + 1}`;
      return `<li><a href="#${h.id}">${esc(h.dataset.short || h.textContent)}</a></li>`;
    }).join('');

    // On wide screens the top bar AND this list stick to the top, and the list
    // wraps to more rows on long lessons. Keep jump targets clear of both.
    const wide = matchMedia('(min-width: 901px)');
    const fitScrollPadding = () => {
      const bar = document.getElementById('topbar')?.offsetHeight || 60;
      const sticky = wide.matches ? toc.offsetHeight : 0;
      document.documentElement.style.scrollPaddingTop = `${bar + sticky + 16}px`;
    };
    fitScrollPadding();
    addEventListener('resize', fitScrollPadding);
  };

  /* ---------- footer: prev / complete / next ---------- */
  const renderFooter = () => {
    const foot = document.getElementById('lesson-foot');
    if (!foot || idx < 0) return;
    const prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
    const file = LESSONS[idx].file;
    foot.className = 'lesson-foot';
    foot.innerHTML = `
      ${prev ? `<a class="prev" href="${prev.file}"><small>Previous</small>${esc(prev.title)}</a>` : '<span></span>'}
      <button class="done-btn" type="button" aria-pressed="${done.has(file)}">${done.has(file) ? 'Completed ✓' : 'Mark lesson complete'}</button>
      ${next ? `<a class="next" href="${next.file}"><small>Next</small>${esc(next.title)}</a>` : '<a class="next" href="index.html"><small>Finished?</small>Back to course home</a>'}`;
    const btn = foot.querySelector('.done-btn');
    btn.addEventListener('click', () => {
      if (done.has(file)) done.delete(file); else done.add(file);
      writeDone(done);
      btn.setAttribute('aria-pressed', String(done.has(file)));
      btn.textContent = done.has(file) ? 'Completed ✓' : 'Mark lesson complete';
      renderSidebar(); renderMeter();
    });
  };

  renderSidebar();
  renderMeter();
  renderCourseList();
  renderCode();
  renderToc();
  renderFooter();
}
