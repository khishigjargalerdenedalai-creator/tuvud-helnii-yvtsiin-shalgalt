(() => {
  'use strict';

  /* ================= ТӨЛӨВ ================= */

  const STORE_KEY = 'tibetan-exam-01-v1';
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const CAT = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));

  /* Түр: цэсэнд зөвхөн «Хариултууд» харагдана. Бүх цэсийг буцаахдаа false болгоно. */
  const ONLY_ANSWERS_NAV = true;

  const defaultState = () => ({
    status: {},
    notes: {},
    exam: null,
    practice: {},
    practiceChoice: {},
    theme: 'light',
    sound: true
  });

  let state;
  try {
    state = Object.assign(defaultState(), JSON.parse(localStorage.getItem(STORE_KEY) || '{}'));
  } catch (e) {
    state = defaultState();
  }
  state.status = state.status || {};
  state.notes = state.notes || {};
  state.practice = state.practice || {};
  state.practiceChoice = state.practiceChoice || {};
  if (state.exam) state.exam.answers = state.exam.answers || {};

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Хадгалж чадсангүй:', e);
    }
  }

  const pad = n => String(n).padStart(2, '0');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  const catOf = q => CAT[q.cat] || CAT.script;
  const ANSWER = (typeof ANSWERS !== 'undefined') ? ANSWERS : {};
  const fmtDuration = ms => {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  };

  function counts() {
    let known = 0, learning = 0, notes = 0;
    QUESTIONS.forEach(q => {
      const st = state.status[q.id];
      if (st === 'known') known++;
      if (st === 'learning') learning++;
      if ((state.notes[q.id] || '').trim()) notes++;
    });
    return { known, learning, notes, total: QUESTIONS.length };
  }

  function wordsHTML(words) {
    if (!words || !words.length) return '';
    return `<div class="words">${words.map(w => {
      const tib = /[\u0F00-\u0FFF]/.test(w);
      return `<span class="word ${tib ? 'tib' : ''}">${esc(w)}</span>`;
    }).join('')}</div>`;
  }

  /* ================= ЛАВЛАГАА ХАРИУЛТ ================= */

  function renderBlocks(blocks) {
    if (!blocks || !blocks.length) return '';
    return blocks.map(b => {
      if (b.t === 'p') return `<p>${formatText(b.x)}</p>`;
      if (b.t === 'ul') return `<ul>${b.x.map(i => `<li>${formatText(i)}</li>`).join('')}</ul>`;
      if (b.t === 'ol') return `<ol>${b.x.map(i => `<li>${formatText(i)}</li>`).join('')}</ol>`;
      if (b.t === 'note') return `<p class="answer-note">${formatText(b.x)}</p>`;
      if (b.t === 'verse') {
        return `<div class="answer-verse">${b.x.map(l => `<span>${esc(l)}</span>`).join('')}</div>`;
      }
      if (b.t === 'table') {
        return `<div class="answer-table-wrap"><table class="answer-table">
          <thead><tr>${b.head.map(h => `<th>${formatText(h)}</th>`).join('')}</tr></thead>
          <tbody>${b.rows.map(r => `<tr>${r.map(c => `<td>${formatText(c)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div>`;
      }
      return '';
    }).join('');
  }

  function answerBody(id) {
    const a = ANSWER[id];
    if (!a || !a.blocks) return '';
    return renderBlocks(a.blocks);
  }

  function answerHTML(id, open) {
    if (!ANSWER[id]) return '';
    return `<details class="q-answer"${open ? ' open' : ''}>
      <summary>Лавлагаа хариулт</summary>
      <div class="answer-body">${answerBody(id)}</div>
    </details>`;
  }

  function answerText(id) {
    const a = ANSWER[id];
    if (!a || !a.blocks) return '';
    const parts = [];
    a.blocks.forEach(b => {
      if (b.t === 'p' || b.t === 'note') parts.push(b.x);
      else if (b.t === 'ul' || b.t === 'ol' || b.t === 'verse') parts.push(b.x.join(' '));
      else if (b.t === 'table') {
        parts.push(b.head.join(' '));
        b.rows.forEach(r => parts.push(r.join(' ')));
      }
    });
    return parts.join(' ');
  }

  /* Текст доторх төвөд хэсгийг том, тод фонтоор ялгана */
  function formatText(text) {
    return String(text).split(/([\u0F00-\u0FFF]+)/).map(part => {
      if (/[\u0F00-\u0FFF]/.test(part)) {
        return `<span class="tib-inline">${esc(part)}</span>`;
      }
      return esc(part);
    }).join('');
  }

  /* ================= ТОСТ ================= */

  let toastTimer = null;
  function toast(message) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
  }

  /* ================= ТЕМА ================= */

  const ICONS = {
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 8a5 5 0 0 1 0 8"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l4 6M21 9l-4 6"/></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>'
  };

  function applyTheme() {
    const dark = state.theme === 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const btn = $('#themeToggle');
    if (btn) {
      btn.innerHTML = dark ? ICONS.sun : ICONS.moon;
      btn.setAttribute('aria-label', dark ? 'Гэрэл горим' : 'Харанхуй горим');
    }
  }

  function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    save();
    applyTheme();
  }

  /* ================= ДУУ ================= */

  let audioCtx = null;

  function soundEnabled() {
    return state.sound !== false;
  }

  function applySound() {
    const btn = $('#soundToggle');
    if (!btn) return;
    const on = soundEnabled();
    btn.innerHTML = on ? ICONS.soundOn : ICONS.soundOff;
    btn.setAttribute('aria-label', on ? 'Дуу унтраах' : 'Дуу асаах');
    btn.setAttribute('aria-pressed', String(on));
    btn.classList.toggle('muted', !on);
  }

  function playFeedbackSound(ok) {
    if (!soundEnabled()) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = audioCtx || new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const t0 = audioCtx.currentTime;
      const notes = ok
        ? [[660, 0], [880, 0.085]]
        : [[220, 0], [165, 0.09]];
      notes.forEach(([freq, offset]) => {
        const start = t0 + offset;
        const dur = ok ? 0.13 : 0.18;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = ok ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(ok ? 0.08 : 0.06, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(start);
        osc.stop(start + dur + 0.02);
      });
    } catch (e) {}
  }

  function toggleSound() {
    state.sound = !soundEnabled();
    save();
    applySound();
    if (state.sound) playFeedbackSound(true);
  }

  /* ================= ХАРАГДАЦ ================= */

  const VIEWS = ['dashboard', 'list', 'answers', 'practice', 'cards', 'exam', 'reference'];
  let currentView = 'dashboard';

  function showView(name) {
    if (!VIEWS.includes(name)) name = 'dashboard';
    currentView = name;

    VIEWS.forEach(v => {
      const el = document.getElementById('view-' + v);
      if (el) el.hidden = v !== name;
    });
    $$('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === name));

    if (name === 'dashboard') renderDashboard();
    if (name === 'list') renderList();
    if (name === 'answers') renderAnswerBank();
    if (name === 'practice') renderPractice();
    if (name === 'cards') {
      if (!deck.length) buildDeck();
      else renderCard();
    }
    if (name === 'exam') renderExam();
    if (name === 'reference') renderReference();

    document.body.classList.toggle('practice-active', name === 'practice');
    try { history.replaceState(null, '', '#' + name); } catch (e) {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ================= САМБАР ================= */

  function renderDashboard() {
    const c = counts();
    const pct = Math.round((c.known / c.total) * 100);

    const ringValue = $('#ringValue');
    if (!ringValue) return;
    ringValue.textContent = pct + '%';
    $('#ringKnown').textContent = `${c.known} / ${c.total}`;
    $('#statKnown').textContent = c.known;
    $('#statLearning').textContent = c.learning;
    $('#statNotes').textContent = c.notes;

    const circumference = 2 * Math.PI * 54;
    const circle = $('#ringProgress');
    circle.style.strokeDasharray = String(circumference);
    circle.style.strokeDashoffset = String(circumference * (1 - c.known / c.total));

    $('#catProgress').innerHTML = CATEGORIES.map(cat => {
      const qs = QUESTIONS.filter(q => q.cat === cat.id);
      const known = qs.filter(q => state.status[q.id] === 'known').length;
      const p = qs.length ? Math.round((known / qs.length) * 100) : 0;
      return `<div class="cat-row">
        <div class="cat-row-head">
          <span><i class="dot" style="background:${cat.color}"></i>${esc(cat.label)}</span>
          <b>${known}/${qs.length}</b>
        </div>
        <div class="bar"><i style="width:${p}%;background:${cat.color}"></i></div>
      </div>`;
    }).join('');

  }

  /* ================= АСУУЛТЫН САН ================= */

  let listFilter = { q: '', cat: 'all', status: 'all' };

  function buildCatFilters() {
    const wrap = $('#catFilters');
    wrap.innerHTML = [{ id: 'all', label: 'Бүгд' }, ...CATEGORIES].map(c =>
      `<button type="button" class="filter-chip" data-cat="${c.id}">${esc(c.label)}</button>`
    ).join('');
  }

  function syncFilters() {
    const search = $('#searchInput');
    if (search) search.value = listFilter.q;
    const status = $('#statusFilter');
    if (status) status.value = listFilter.status;
    $$('#catFilters .filter-chip').forEach(b => {
      b.classList.toggle('active', b.dataset.cat === listFilter.cat);
    });
    const clear = $('#clearFilters');
    if (clear) clear.hidden = !(listFilter.q || listFilter.cat !== 'all' || listFilter.status !== 'all');
  }

  function filteredQuestions() {
    const term = listFilter.q.trim().toLowerCase();
    return QUESTIONS.filter(q => {
      if (listFilter.cat !== 'all' && q.cat !== listFilter.cat) return false;
      const st = state.status[q.id] || 'none';
      if (listFilter.status !== 'all' && st !== listFilter.status) return false;
      if (!term) return true;
      const hay = (q.q + ' ' + (q.words || []).join(' ') + ' ' + catOf(q).label + ' ' + answerText(q.id)).toLowerCase();
      return hay.includes(term);
    });
  }

  function qCardHTML(q) {
    const cat = catOf(q);
    const st = state.status[q.id] || '';
    const note = state.notes[q.id] || '';
    return `<article class="q-card ${st}" data-id="${q.id}">
      <div class="q-head">
        <span class="q-num">${pad(q.id)}</span>
        <span class="q-cat" style="--cat:${cat.color}">${esc(cat.label)}</span>
        <div class="q-actions">
          <button type="button" class="chip-btn ${st === 'known' ? 'active' : ''}" data-action="known" aria-pressed="${st === 'known'}">✓ Сурсан</button>
          <button type="button" class="chip-btn ${st === 'learning' ? 'active' : ''}" data-action="learning" aria-pressed="${st === 'learning'}">↻ Дахин</button>
          <button type="button" class="copy-btn" data-action="copy" title="Асуултыг хуулах" aria-label="Асуултыг хуулах">${ICONS.copy}</button>
        </div>
      </div>
      <p class="q-text">${formatText(q.q)}</p>
      ${wordsHTML(q.words)}
      ${answerHTML(q.id)}
      <details class="q-notes" ${note.trim() ? 'open' : ''}>
        <summary class="${note.trim() ? 'has-note' : ''}">Миний хариулт</summary>
        <textarea data-note="${q.id}" rows="4" placeholder="Энд өөрийн хариултаа бичээрэй…">${esc(note)}</textarea>
      </details>
    </article>`;
  }

  function renderList() {
    const items = filteredQuestions();
    $('#questionList').innerHTML = items.map(qCardHTML).join('');
    $('#listCount').textContent = `${items.length} / ${QUESTIONS.length} асуулт`;
    $('#emptyState').hidden = items.length !== 0;
    $('#expandAllBtn').textContent = 'Бүгдийг нээх';
    syncFilters();
  }

  function renderAnswerBank() {
    const wrap = $('#answerBank');
    if (!wrap) return;
    wrap.innerHTML = QUESTIONS.map(q => `<article class="sheet-item" id="answer-${q.id}">
        <div class="sheet-head">
          <span class="sheet-num">${pad(q.id)}</span>
          <span class="sheet-q">${formatText(q.q)}</span>
        </div>
        ${wordsHTML(q.words)}
        <div class="answer-body">${answerBody(q.id)}</div>
      </article>`).join('');
  }

  /* ================= ҮГИЙН АРД ХОЛБООС ЗАЛГАХ ДАСГАЛ ================= */

  let practiceSetId = PRACTICE_SETS[0].id;
  let practiceSection = 'holboos';
  let practiceStarted = false;
  let practicePos = 0;
  let practiceLast = { key: null, particle: null };
  let practiceOrders = {};
  let zavaRootId = PRACTICE_SETS[0].id;

  const PRACTICE_WORD_SET = {
    id: 'ug',
    title: 'Үг',
    label: 'Үгийн утга',
    prompt: 'Энэ үгийн монгол утгыг сонго.',
    words: []
  };
  const practiceIsWord = () => practiceSection === 'ug';
  const practiceIsZava = () => practiceSection === 'zava';
  const practiceSet = id => PRACTICE_SETS.find(s => s.id === id) || PRACTICE_SETS[0];
  const activePracticeSet = () => practiceIsWord() ? PRACTICE_WORD_SET : practiceSet(practiceSetId);
  const practiceWord = w => PRACTICE_WORDS.find(x => x.w === w);
  const practiceKey = (setId, word, modeId) => `${setId}:${modeId ? modeId + ':' : ''}${word}`;
  const practiceSetWords = set => {
    if (!practiceOrders[set.id] || !practiceOrders[set.id].length) {
      const words = (set.words || []).map(practiceWord).filter(Boolean);
      practiceOrders[set.id] = practiceRandomOrder(words.length ? words : PRACTICE_WORDS.slice());
    }
    return practiceOrders[set.id];
  };
  const practiceMode = (set, index) => (set.modes && set.modes.length ? set.modes[index % set.modes.length] : null);
  const practiceModeId = (set, index) => (practiceMode(set, index) || {}).id;
  const practiceView = (set, index) => {
    const mode = practiceMode(set, index);
    return mode ? Object.assign({}, set, mode) : set;
  };
  const practiceRuleBlocks = set => (set.modes && set.modes.length
    ? set.modes.reduce((acc, mode) => acc.concat(mode.ruleBlocks || []), [])
    : set.ruleBlocks);

  function practiceRandomOrder(words) {
    const a = words.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function practiceShuffle(arr, seed) {
    const a = arr.slice();
    let s = (seed || 1) * 9301 + 49297;
    for (let i = a.length - 1; i > 0; i--) {
      s = (s * 9301 + 49297) % 233280;
      const j = s % (i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function practiceCorrect(set, end) {
    return (set.map[end] || set.map['མཐའ་མེད']).slice();
  }

  function practiceJoin(word, particle, end) {
    /* 3-р тийн ялгалд འིས -> ས, ཡིས -> ས болж хураагдана. */
    if (end === 'འ' && particle === 'འིས') return word.slice(0, -1) + 'ས';
    if (end === 'འ' && ['འི', 'འང', 'ར', 'ས'].includes(particle)) {
      return word.slice(0, -1) + particle;
    }
    if (end === 'མཐའ་མེད' && particle === 'ཡིས') return word + 'ས';
    if (end === 'མཐའ་མེད' && (/^འ/.test(particle) || particle === 'ར' || particle === 'ས')) {
      return word + particle;
    }
    return word + '་' + particle;
  }

  function practiceOptions(set, word, idx) {
    const correct = practiceCorrect(set, word.end);
    const others = set.pool.filter(p => !correct.includes(p));
    const picks = [];
    for (let i = 0; i < Math.min(3, others.length); i++) {
      picks.push(others[(idx * 3 + i) % others.length]);
    }
    return practiceShuffle([correct[0], ...picks], idx + word.w.length);
  }

  function practiceWordOptions(item, idx) {
    const pool = practiceShuffle(
      PRACTICE_WORDS.filter(x => x.mn !== item.mn).map(x => x.mn),
      idx + item.w.length + 11
    );
    const picks = [];
    for (const mn of pool) {
      if (!picks.includes(mn)) picks.push(mn);
      if (picks.length === 3) break;
    }
    return practiceShuffle([item.mn, ...picks], idx + item.w.length + 23);
  }

  function renderPracticeModeTabs() {
    $$('#practiceModeTabs [data-practice-mode]').forEach(btn => {
      const active = btn.dataset.practiceMode === practiceSection;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    const title = $('#practiceTitle');
    const lead = $('#practiceLead');
    if (title && lead) {
      if (practiceIsZava()) {
        title.textContent = 'Зава цээжээр бичих';
        lead.textContent = 'Завагийн мөрүүдийг санаж бичээд шалгаарай.';
      } else if (practiceIsWord()) {
        title.textContent = 'Үгийн утга';
        lead.textContent = 'Төвөд үгийг уншаад монгол утгыг нь сонго. Хариулсны дараа зөв утга харагдана.';
      } else {
        title.textContent = 'Үгийн ард холбоос залгах';
        lead.textContent = 'Үгийн ард үсэгт тохирох холбоосыг сонго. Хариулсны дараа тайлбар нь харагдана.';
      }
    }
  }

  function renderPracticeSetTabs() {
    const wrap = $('#practiceSets');
    if (!wrap) return;
    if (practiceIsWord()) {
      wrap.innerHTML = `<button type="button" class="practice-set-tab practice-set-tab-word" data-practice-set="ug">
          <span class="tib-inline">ཚིག</span>
          <small>Үгийн утга</small>
          <span class="practice-set-choose">Сонгож эхлэх →</span>
        </button>`;
      return;
    }
    if (practiceIsZava()) {
      wrap.innerHTML = PRACTICE_SETS.filter(s => s.root).map(s => `<button type="button" class="practice-set-tab" data-practice-zava="${s.id}">
          <span class="tib-inline">${esc(s.title)}</span>
          <small>${esc(s.label)}</small>
          <span class="practice-set-choose">Бичиж эхлэх →</span>
        </button>`).join('');
      return;
    }
    wrap.innerHTML = PRACTICE_SETS.map(s => `<button type="button" class="practice-set-tab ${s.id === practiceSetId && practiceStarted ? 'active' : ''}" data-practice-set="${s.id}">
        <span class="tib-inline">${esc(s.title)}</span>
        <small>${esc(s.label)}</small>
        <span class="practice-set-choose">Сонгож эхлэх →</span>
      </button>`).join('');
  }

  function renderPracticeProgress(set, words) {
    const ok = words.filter((w, i) => state.practice[practiceKey(set.id, w.w, practiceModeId(set, i))] === true).length;
    $('#practiceProgressText').textContent = `${ok} / ${words.length}`;
    $('#practiceProgressBar').style.width = `${words.length ? (ok / words.length) * 100 : 0}%`;
  }

  function practiceEndingForParticle(set, particle) {
    return Object.keys(set.map).find(k => set.map[k].includes(particle)) || '';
  }

  function practiceQuoteForEnding(set, end) {
    if (set.root && set.root.quote && set.root.quote[end]) return set.root.quote[end];
    return set.root && set.root.lines ? set.root.lines[0] : '';
  }

  function practiceWhyWrong(set, item, chosen, correct) {
    const chosenEnd = practiceEndingForParticle(set, chosen);
    const correctQuote = practiceQuoteForEnding(set, item.end);
    const whyNot = chosenEnd
      ? `${chosen} нь ${chosenEnd === 'མཐའ་མེད' ? 'минтаагүй үгэнд' : `${chosenEnd}-ийн минтаатай үгэнд`} залгагддаг.`
      : `${chosen} нь энэ хэсгийн холбоос биш.`;
    const because = item.end === 'མཐའ་མེད' ? 'Минтаагүй' : `Минтаа ${item.end}`;
    return `${whyNot} ${because} учраас ${correct[0]}-г залгана. རྩ་བ: «${correctQuote}»`;
  }

  function practiceRootHint(set, end, particle) {
    const quote = practiceQuoteForEnding(set, end);
    if (!quote) return '';
    const because = end === 'མཐའ་མེད' ? 'Минтаагүй' : `Минтаа ${end}`;
    return `${because} учраас ${particle}-г залгана. རྩ་བ: «${quote}»`;
  }

  function updatePracticeNav(set, words) {
    $('#practiceIndex').textContent = `${practicePos + 1} / ${words.length}`;
    $('#practicePrev').disabled = practicePos === 0;
    $('#practiceNext').disabled = practicePos === words.length - 1;
    renderPracticeProgress(set, words);
  }

  function renderWordPracticeQuestion(set, words, item) {
    const box = $('#practiceQuestion');
    const key = practiceKey(set.id, item.w);
    const ok = state.practice[key] === true;
    const tried = state.practice[key] === false;
    const chosen = state.practiceChoice[key] || null;
    const correct = item.mn;
    const isWrong = Boolean(chosen) && chosen !== correct;
    const options = practiceWordOptions(item, practicePos);

    box.innerHTML = `
      <p class="practice-prompt">${formatText(PRACTICE_WORD_SET.prompt)}</p>
      <div class="practice-word tib">${esc(item.w + '་')}</div>
      <div class="practice-meta"><span>Үгийн утгыг сонго</span></div>
      <div class="practice-options meaning-options" role="group" aria-label="Үгийн утга сонгох">
        ${options.map((mn, i) => `<button type="button" class="practice-option meaning-option" data-meaning="${esc(mn)}" ${ok || chosen ? 'disabled' : ''}>
          <span class="opt-key">${i + 1}</span>${esc(mn)}
        </button>`).join('')}
      </div>`;

    const feedback = $('#practiceFeedback');
    feedback.className = 'practice-feedback';
    const markOptions = () => {
      $$('#practiceQuestion .practice-option').forEach(b => {
        if (b.dataset.meaning === correct) b.classList.add('correct');
        else if (b.dataset.meaning === chosen) b.classList.add('wrong');
        else b.classList.add('muted');
      });
    };

    if (isWrong) {
      feedback.hidden = false;
      feedback.classList.add('no');
      feedback.innerHTML = `
        <div class="feedback-head">
          <span class="feedback-icon" aria-hidden="true">✗</span>
          <div><b>Буруу</b><span class="feedback-sub">Зөв утга</span></div>
        </div>
        <div class="practice-result">
          <span class="practice-result-label">Зөв утга</span>
          <span class="practice-result-word tib">${esc(item.w + '་')}</span>
          <span class="practice-result-particle">${esc(correct)}</span>
        </div>
        <p class="practice-why">«${esc(item.w)}» гэдэг нь «${esc(correct)}» гэсэн утгатай.</p>
        <div class="practice-feedback-actions">
          <button type="button" class="practice-retry" data-practice-retry="1">Дахин оролдоох</button>
        </div>`;
      markOptions();
    } else if (ok || chosen) {
      feedback.hidden = false;
      feedback.classList.add('ok');
      feedback.innerHTML = `
        <div class="feedback-head">
          <span class="feedback-icon" aria-hidden="true">✓</span>
          <div><b>Зөв</b><span class="feedback-sub">Үгийн утга зөв</span></div>
        </div>
        <div class="practice-result">
          <span class="practice-result-label">Үр дүн</span>
          <span class="practice-result-word tib">${esc(item.w + '་')}</span>
          <span class="practice-result-particle">${esc(correct)}</span>
        </div>`;
      markOptions();
    } else if (tried) {
      feedback.hidden = false;
      feedback.classList.add('no');
      feedback.innerHTML = `
        <div class="feedback-head">
          <span class="feedback-icon" aria-hidden="true">✗</span>
          <div><b>Өмнө нь буруу байсан</b><span class="feedback-sub">Дахин оролдоорой</span></div>
        </div>`;
    } else {
      feedback.hidden = true;
      feedback.innerHTML = '';
    }

    updatePracticeNav(set, words);
  }

  function normalizeZava(text) {
    return String(text).replace(/[།༎་༌\s]+/g, '');
  }

  function zavaUnits(set) {
    let pos = 0;
    const units = [];
    set.root.lines.forEach((line, li) => {
      const parts = line.replace(/[།༎]/g, '').trim().split(/[་༌\s]+/).filter(Boolean);
      parts.forEach((part, pi) => {
        const norm = normalizeZava(part);
        if (!norm) return;
        units.push({ text: part, norm, line: li, index: pi, start: pos, end: pos + norm.length });
        pos += norm.length;
      });
    });
    return units;
  }

  function zavaVerseHTML(set, badUnits) {
    return `<div class="zava-verse">${set.root.lines.map((line, li) => {
      const tail = (line.match(/[།\s]+$/) || [''])[0];
      const parts = line.replace(/[།༎]/g, '').trim().split(/[་༌\s]+/).filter(Boolean);
      const body = parts.map((part, pi) => {
        const bad = badUnits && badUnits.has(`${li}:${pi}`);
        return `<span class="zava-unit${bad ? ' bad' : ''}">${esc(part)}</span>`;
      }).join('་');
      return `<div>${body}${tail ? esc(tail) : ''}</div>`;
    }).join('')}</div>`;
  }

  function zavaDiff(expected, actual) {
    const n = expected.length;
    const m = actual.length;
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i][j] = expected[i] === actual[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const ops = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (expected[i] === actual[j]) {
        ops.push({ type: 'same', a: i, ch: expected[i] });
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        ops.push({ type: 'missing', a: i, ch: expected[i] });
        i++;
      } else {
        ops.push({ type: 'extra', b: j, ch: actual[j] });
        j++;
      }
    }
    while (i < n) {
      ops.push({ type: 'missing', a: i, ch: expected[i] });
      i++;
    }
    while (j < m) {
      ops.push({ type: 'extra', b: j, ch: actual[j] });
      j++;
    }
    return ops;
  }

  function zavaDiffBlocks(expected, actual) {
    const ops = zavaDiff(expected, actual);
    const blocks = [];
    const map = new Array(expected.length + 1);
    let actualPos = 0;
    let i = 0;
    let cursor = 0;
    while (i < ops.length) {
      const op = ops[i];
      if (op.type === 'same') {
        map[op.a] = actualPos;
        actualPos++;
        cursor = op.a + 1;
        i++;
        continue;
      }
      if (op.type === 'missing') map[op.a] = actualPos;
      else actualPos++;
      i++;
    }
    map[expected.length] = actualPos;

    i = 0;
    cursor = 0;
    while (i < ops.length) {
      if (ops[i].type === 'same') {
        cursor = ops[i].a + 1;
        i++;
        continue;
      }
      const block = { expected: '', actual: '', start: null, end: null };
      while (i < ops.length && ops[i].type !== 'same') {
        const op = ops[i];
        if (op.type === 'missing') {
          if (block.start === null) block.start = op.a;
          block.expected += op.ch;
          block.end = op.a + 1;
        } else {
          block.actual += op.ch;
        }
        i++;
      }
      if (block.start === null) {
        block.start = cursor;
        block.end = cursor;
      }
      blocks.push(block);
    }
    return { blocks, map };
  }

  function renderZavaPractice() {
    const set = practiceSet(zavaRootId);
    const box = $('#practiceQuestion');
    if (!box || !set.root) return;
    const feedback = $('#practiceFeedback');
    feedback.hidden = true;
    feedback.innerHTML = '';
    box.innerHTML = `
      <div class="zava-practice">
        <p class="practice-prompt">Доорх заваг цээжээр бич.</p>
        <div class="zava-head">
          <span class="tib-inline zava-title">${esc(set.title)}</span>
          <small>${esc(set.label)}</small>
        </div>
        <p class="zava-clue">${formatText(set.root.gloss || '')}</p>
        <textarea id="zavaInput" class="zava-input" rows="7" spellcheck="false" placeholder="Завагийн мөрүүдийг энд бич…"></textarea>
        <div class="zava-actions">
          <button type="button" class="btn primary" id="zavaCheck">Шалгах</button>
          <button type="button" class="btn ghost" id="zavaReveal">Харуулах</button>
        </div>
        <div id="zavaResult" class="zava-result" role="status" aria-live="polite"></div>
      </div>`;
  }

  function checkZava() {
    const set = practiceSet(zavaRootId);
    const input = $('#zavaInput');
    const result = $('#zavaResult');
    if (!input || !result || !set.root) return;
    const typed = normalizeZava(input.value);
    if (!typed) {
      result.className = 'zava-result no';
      result.innerHTML = '<b>Эхлээд завагаа бичнэ үү.</b>';
      return;
    }
    const units = zavaUnits(set);
    const expected = units.map(u => u.norm).join('');
    const ok = typed === expected;
    playFeedbackSound(ok);
    if (ok) {
      result.className = 'zava-result ok';
      result.innerHTML = `<b>✓ Зөв!</b><p>Заваг алдаагүй бичлээ.</p>${zavaVerseHTML(set)}`;
      return;
    }

    const badUnits = new Set();
    const messages = [];
    const { blocks, map } = zavaDiffBlocks(expected, typed);
    blocks.forEach(block => {
      const touched = units.filter(u => u.start < block.end && u.end > block.start);
      let where = touched.length
        ? `${touched[0].line + 1}-р мөр, ${touched[0].index + 1}-р үе`
        : (block.expected ? 'Төгсгөл' : '');
      touched.forEach(u => badUnits.add(`${u.line}:${u.index}`));
      const unitText = touched.length ? touched.map(u => u.text).join('་') : block.expected;
      const actualText = touched.length
        ? typed.slice(map[touched[0].start] ?? 0, map[touched[touched.length - 1].end] ?? typed.length)
        : block.actual;
      if (block.expected && block.actual) {
        messages.push(`${where}: «${unitText}» үе дээр «${actualText || block.actual}» гэж бичсэн; «${unitText || block.expected}» байх ёстой.`);
      } else if (block.expected && actualText && actualText !== unitText) {
        messages.push(`${where}: «${unitText}» үе дээр «${actualText}» гэж бичсэн; «${unitText}» байх ёстой.`);
      } else if (block.expected) {
        messages.push(`${where}: «${unitText || block.expected}» дутуу байна.`);
      } else {
        messages.push(`«${block.actual}» илүү байна.`);
      }
    });

    const unique = [...new Set(messages)];
    const shown = unique.slice(0, 6);
    const more = unique.length > shown.length
      ? `<p class="fineprint">Мөн ${unique.length - shown.length} алдаа байна.</p>`
      : '';
    result.className = 'zava-result no';
    result.innerHTML = `
      <b>✗ ${unique.length} алдаа байна</b>
      <ul class="zava-diff-list">${shown.map(x => `<li>${formatText(x)}</li>`).join('')}</ul>
      ${more}
      <p>Зөв зава (алдаатай хэсгийг улаанаар тэмдэглэв):</p>
      ${zavaVerseHTML(set, badUnits)}`;
  }

  function revealZava() {
    const set = practiceSet(zavaRootId);
    const result = $('#zavaResult');
    if (!result || !set.root) return;
    result.className = 'zava-result';
    result.innerHTML = `<b>Зава:</b>${zavaVerseHTML(set)}`;
  }

  function renderPracticeQuestion() {
    const box = $('#practiceQuestion');
    if (!box) return;

    const set = activePracticeSet();
    const words = practiceSetWords(set);
    if (!words.length) return;
    if (practicePos >= words.length) practicePos = 0;

    if (practiceIsWord()) {
      renderWordPracticeQuestion(set, words, words[practicePos]);
      return;
    }

    const item = words[practicePos];
    const view = practiceView(set, practicePos);
    const key = practiceKey(set.id, item.w, practiceModeId(set, practicePos));
    const ok = state.practice[key] === true;
    const tried = state.practice[key] === false;
    const correct = practiceCorrect(view, item.end);
    const chosen = state.practiceChoice[key] || (practiceLast.key === key ? practiceLast.particle : null);
    const isWrong = Boolean(chosen) && !correct.includes(chosen);
    const options = practiceOptions(view, item, practicePos);

    box.innerHTML = `
      <p class="practice-prompt">${formatText(view.prompt)}</p>
      <div class="practice-word tib">${esc(item.w + '་')}</div>
      <div class="practice-meta">
        <span>Минтаа: <b class="tib-inline">${esc(item.end)}</b></span>
        <span class="practice-translation">${esc(item.mn)}</span>
      </div>
      <div class="practice-options" role="group" aria-label="Холбоос сонгох">
        ${options.map((p, i) => `<button type="button" class="practice-option" data-particle="${esc(p)}" ${ok || chosen ? 'disabled' : ''}>
          <span class="opt-key">${i + 1}</span><span class="tib-inline">${esc(p)}</span>
        </button>`).join('')}
      </div>`;

    const feedback = $('#practiceFeedback');
    feedback.className = 'practice-feedback';
    const altWord = correct.length > 1
      ? practiceJoin(item.w, correct[1], item.end)
      : (item.end === 'མཐའ་མེད' && correct[0] === 'ཡིས' ? `${item.w}་ཡིས` : '');
    const alt = altWord
      ? `<p class="fineprint">Өөр хэлбэр: <span class="tib-inline">${esc(altWord)}</span></p>`
      : '';
    const markOptions = () => {
      $$('#practiceQuestion .practice-option').forEach(b => {
        if (correct.includes(b.dataset.particle)) b.classList.add('correct');
        else if (b.dataset.particle === chosen) b.classList.add('wrong');
        else b.classList.add('muted');
      });
    };

    const result = practiceJoin(item.w, correct[0], item.end);
    if (isWrong) {
      feedback.hidden = false;
      feedback.classList.add('no');
      feedback.innerHTML = `
        <div class="feedback-head">
          <span class="feedback-icon" aria-hidden="true">✗</span>
          <div><b>Буруу</b><span class="feedback-sub">Шалтгаан</span></div>
        </div>
        <div class="practice-result">
          <span class="practice-result-label">Зөв үр дүн</span>
          <span class="practice-result-word tib">${esc(result)}</span>
          <span class="practice-result-particle">Залгах холбоос: <b class="tib-inline">${esc(correct[0])}</b></span>
        </div>
        <p class="practice-why">${formatText(practiceWhyWrong(view, item, chosen, correct))}</p>
        ${alt}
        <div class="practice-feedback-actions">
          <button type="button" class="practice-retry" data-practice-retry="1">Дахин оролдоох</button>
        </div>`;
      markOptions();
    } else if (ok || chosen) {
      feedback.hidden = false;
      feedback.classList.add('ok');
      const rootHint = practiceRootHint(view, item.end, correct[0]);
      feedback.innerHTML = `
        <div class="feedback-head">
          <span class="feedback-icon" aria-hidden="true">✓</span>
          <div><b>Зөв</b><span class="feedback-sub">Холбоос зөв залгагдлаа</span></div>
        </div>
        <div class="practice-result">
          <span class="practice-result-label">Үр дүн</span>
          <span class="practice-result-word tib">${esc(result)}</span>
          <span class="practice-result-particle">Залгасан холбоос: <b class="tib-inline">${esc(correct[0])}</b></span>
        </div>
        ${rootHint ? `<p class="fineprint">${formatText(rootHint)}</p>` : ''}
        ${alt}`;
      markOptions();
    } else if (tried) {
      feedback.hidden = false;
      feedback.classList.add('no');
      feedback.innerHTML = `
        <div class="feedback-head">
          <span class="feedback-icon" aria-hidden="true">✗</span>
          <div><b>Өмнө нь буруу байсан</b><span class="feedback-sub">Дахин оролдоорой</span></div>
        </div>`;
    } else {
      feedback.hidden = true;
      feedback.innerHTML = '';
    }

    updatePracticeNav(set, words);

    const rule = $('#practiceRule');
    if (rule) {
      const rootBlocks = set.root ? [
        { t: 'p', x: 'རྩ་བ (зава) — холбоос залгах дүрмийн шүлэг:' },
        { t: 'verse', x: set.root.lines },
        { t: 'note', x: set.root.gloss }
      ] : [];
      rule.innerHTML = renderBlocks(rootBlocks) + renderBlocks(practiceRuleBlocks(set));
    }
  }

  function renderPractice() {
    const zava = practiceIsZava();
    if (!zava) {
      const set = activePracticeSet();
      if (practicePos >= practiceSetWords(set).length) practicePos = 0;
    }
    $('#practicePicker').hidden = practiceStarted;
    $('#practiceWorkspace').hidden = !practiceStarted;
    $('#practiceWorkspace').classList.toggle('zava-mode', zava);
    $('#practiceHeaderActions').hidden = !practiceStarted;
    $('#practiceRulePanel').hidden = !practiceStarted || practiceIsWord() || zava;
    renderPracticeModeTabs();
    renderPracticeSetTabs();
    if (practiceStarted) {
      if (zava) renderZavaPractice();
      else renderPracticeQuestion();
    }
  }

  function answerPractice(value) {
    const set = activePracticeSet();
    const words = practiceSetWords(set);
    const item = words[practicePos];
    if (!item) return;
    const modeId = practiceIsWord() ? null : practiceModeId(set, practicePos);
    const key = practiceKey(set.id, item.w, modeId);
    let ok;
    if (practiceIsWord()) {
      ok = value === item.mn;
    } else {
      const view = practiceView(set, practicePos);
      ok = practiceCorrect(view, item.end).includes(value);
    }

    state.practice[key] = ok;
    if (ok) {
      delete state.practiceChoice[key];
      practiceLast = { key: null, particle: null };
    } else {
      state.practiceChoice[key] = value;
      practiceLast = practiceIsWord() ? { key: null, particle: null } : { key, particle: value };
    }
    save();
    renderPractice();
    playFeedbackSound(ok);
    toast(ok ? 'Зөв!' : 'Дахин оролдоорой');
  }

  function updateCardStatus(id) {
    const card = document.querySelector(`#questionList .q-card[data-id="${id}"]`);
    if (!card) return;
    const st = state.status[id] || '';
    card.classList.toggle('known', st === 'known');
    card.classList.toggle('learning', st === 'learning');
    const known = card.querySelector('[data-action="known"]');
    const learning = card.querySelector('[data-action="learning"]');
    if (known) {
      known.classList.toggle('active', st === 'known');
      known.setAttribute('aria-pressed', String(st === 'known'));
    }
    if (learning) {
      learning.classList.toggle('active', st === 'learning');
      learning.setAttribute('aria-pressed', String(st === 'learning'));
    }
  }

  function toggleStatus(id, status) {
    if (state.status[id] === status) delete state.status[id];
    else state.status[id] = status;
    save();
    if (listFilter.status !== 'all') renderList();
    else updateCardStatus(id);
    renderDashboard();
  }

  async function copyQuestion(id) {
    const q = QUESTIONS.find(x => x.id === id);
    if (!q) return;
    const text = `${pad(q.id)}. ${q.q}${q.words ? '\n' + q.words.join('  ') : ''}`;
    try {
      await navigator.clipboard.writeText(text);
      toast('Асуулт хуулагдлаа');
    } catch (e) {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove();
    toast(ok ? 'Асуулт хуулагдлаа' : 'Хуулж чадсангүй');
  }

  function openNote(id) {
    listFilter = { q: '', cat: 'all', status: 'all' };
    syncFilters();
    showView('list');
    setTimeout(() => {
      const card = document.querySelector(`#questionList .q-card[data-id="${id}"]`);
      if (!card) return;
      const details = card.querySelector('details');
      if (details) details.open = true;
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const ta = card.querySelector('textarea');
      if (ta) setTimeout(() => ta.focus({ preventScroll: true }), 350);
    }, 80);
  }

  /* ================= ФЛАШКАРТ ================= */

  let deck = [];
  let deckPos = 0;
  let deckFlipped = false;
  let deckShuffle = false;

  function shuffleInPlace(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function buildDeck(ids, shuffle, note) {
    deck = (ids || QUESTIONS.map(q => q.id)).slice();
    if (shuffle) shuffleInPlace(deck);
    deckPos = 0;
    deckFlipped = false;
    const deckNote = $('#deckNote');
    if (deckNote) deckNote.textContent = note || 'Бүх асуулт';
    renderCard();
  }

  function renderCard() {
    const card = $('#flashcard');
    const done = $('#deckDone');
    const controls = $('#cardControls');
    const counter = $('#cardCounter');
    const bar = $('#cardBar');
    if (!card) return;

    if (!deck.length) {
      buildDeck();
      return;
    }

    if (deckPos >= deck.length) {
      card.hidden = true;
      controls.hidden = true;
      done.hidden = false;
      counter.textContent = `${deck.length} / ${deck.length}`;
      bar.style.width = '100%';
      $('#doneText').textContent = `${deck.length} картыг давлаа. Дахин давтах уу?`;
      return;
    }

    done.hidden = true;
    card.hidden = false;
    controls.hidden = false;

    const q = QUESTIONS.find(x => x.id === deck[deckPos]);
    const cat = catOf(q);
    const note = (state.notes[q.id] || '').trim();
    const st = state.status[q.id] || '';

    $('#cardFront').innerHTML = `
      <div class="card-top">
        <span class="q-num">${pad(q.id)}</span>
        <span class="q-cat" style="--cat:${cat.color}">${esc(cat.label)}</span>
        <span class="card-side">Асуулт</span>
      </div>
      <p class="card-question">${formatText(q.q)}</p>
      ${wordsHTML(q.words)}
      <div class="card-hint">↻ Картыг дарж эргүүлэх</div>`;

    $('#cardBack').innerHTML = `
      <div class="card-top">
        <span class="q-num">${pad(q.id)}</span>
        <span class="q-cat" style="--cat:${cat.color}">${esc(cat.label)}</span>
        <span class="card-side">Шалгах</span>
      </div>
      <div class="card-back-body">
        <span class="eyebrow">Лавлагаа хариулт</span>
        <div class="card-answer-scroll"><div class="answer-body">${answerBody(q.id)}</div></div>
        <p class="card-selfcheck">Өөрийн хариулттай тулгаад доорх товчоор үнэлээрэй.</p>
        ${note
          ? `<details class="card-note"><summary>Миний хариулт</summary><div class="back-note">${esc(note)}</div></details>`
          : `<button type="button" class="link-btn" data-open-note="${q.id}">Өөрийн хариулт бичих →</button>`}
      </div>
      <div class="back-status">
        ${st === 'known' ? '<span class="pill">✓ Сурсан гэж тэмдэглэсэн</span>' : ''}
        ${st === 'learning' ? '<span class="pill">↻ Дахин давтах</span>' : ''}
      </div>`;

    card.classList.toggle('flipped', deckFlipped);
    card.setAttribute('aria-label', deckFlipped ? 'Картыг буцаах' : 'Картыг эргүүлэх');
    counter.textContent = `${deckPos + 1} / ${deck.length}`;
    bar.style.width = `${((deckPos + 1) / deck.length) * 100}%`;
  }

  function flipCard() {
    if (deckPos >= deck.length) return;
    deckFlipped = !deckFlipped;
    const card = $('#flashcard');
    card.classList.toggle('flipped', deckFlipped);
    card.setAttribute('aria-label', deckFlipped ? 'Картыг буцаах' : 'Картыг эргүүлэх');
  }

  function moveCard(dir) {
    if (!deck.length) return;
    deckPos = Math.max(0, Math.min(deck.length - 1, deckPos + dir));
    deckFlipped = false;
    renderCard();
  }

  function markCard(status) {
    if (deckPos >= deck.length) return;
    state.status[deck[deckPos]] = status;
    save();
    deckPos++;
    deckFlipped = false;
    renderCard();
    renderDashboard();
  }

  function setShuffleButton() {
    const btn = $('#shuffleToggle');
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(deckShuffle));
    btn.classList.toggle('primary', deckShuffle);
    btn.classList.toggle('soft', !deckShuffle);
  }

  /* ================= ШАЛГАЛТ ================= */

  let timerId = null;

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    if (!state.exam || state.exam.finished) return;
    tickTimer();
    timerId = setInterval(tickTimer, 500);
  }

  function tickTimer() {
    const ex = state.exam;
    if (!ex || ex.finished) { stopTimer(); return; }

    const now = Date.now();
    let ms, label;
    if (ex.durationMin > 0) {
      ms = ex.startedAt + ex.durationMin * 60000 - now;
      label = 'Үлдсэн хугацаа';
      if (ms <= 0) { finishExam(true); return; }
    } else {
      ms = now - ex.startedAt;
      label = 'Өнгөрсөн хугацаа';
    }

    const timerEl = $('#examTimer');
    if (timerEl) {
      timerEl.textContent = fmtDuration(ms);
      timerEl.classList.toggle('warn', ex.durationMin > 0 && ms <= 5 * 60000);
    }
    const labelEl = $('#timerLabel');
    if (labelEl) labelEl.textContent = label;
  }

  function renderExam() {
    const setup = $('#examSetup');
    const run = $('#examRun');
    const result = $('#examResult');
    const ex = state.exam;

    if (!ex) {
      stopTimer();
      setup.hidden = false;
      run.hidden = true;
      result.hidden = true;
      return;
    }

    if (ex.finished) {
      stopTimer();
      setup.hidden = true;
      run.hidden = true;
      result.hidden = false;
      renderResult();
      return;
    }

    setup.hidden = true;
    run.hidden = false;
    result.hidden = true;
    renderExamQuestion();
    renderExamGrid();
    startTimer();
  }

  function renderExamQuestion() {
    const ex = state.exam;
    if (!ex) return;
    const q = QUESTIONS[ex.index] || QUESTIONS[0];
    const cat = catOf(q);

    $('#examQNum').textContent = pad(q.id);
    const catEl = $('#examQCat');
    catEl.textContent = cat.label;
    catEl.style.setProperty('--cat', cat.color);
    $('#examQuestionText').innerHTML = `<p class="q-text">${formatText(q.q)}</p>${wordsHTML(q.words)}`;
    $('#examAnswer').value = ex.answers[q.id] || '';
    $('#examIndex').textContent = `${ex.index + 1} / ${QUESTIONS.length}`;
    $('#prevQ').disabled = ex.index === 0;
    $('#nextQ').disabled = ex.index === QUESTIONS.length - 1;
  }

  function renderExamGrid() {
    const ex = state.exam;
    if (!ex) return;
    const answered = QUESTIONS.filter(q => (ex.answers[q.id] || '').trim()).length;

    $('#examGrid').innerHTML = QUESTIONS.map((q, i) => {
      const has = (ex.answers[q.id] || '').trim();
      return `<button type="button" class="exam-dot ${has ? 'answered' : ''} ${i === ex.index ? 'current' : ''}" data-index="${i}" aria-label="Асуулт ${q.id}${has ? ', хариулсан' : ''}">${q.id}</button>`;
    }).join('');

    $('#examAnswered').textContent = `${answered} / ${QUESTIONS.length}`;
    $('#examProgressBar').style.width = `${(answered / QUESTIONS.length) * 100}%`;
    $('#examNavHint').textContent = `${ex.index + 1} / ${QUESTIONS.length}`;
  }

  function goExam(dir) {
    const ex = state.exam;
    if (!ex || ex.finished) return;
    const next = Math.max(0, Math.min(QUESTIONS.length - 1, ex.index + dir));
    if (next === ex.index) return;
    ex.index = next;
    save();
    renderExamQuestion();
    renderExamGrid();
  }

  function finishExam(auto) {
    const ex = state.exam;
    if (!ex || ex.finished) return;

    if (!auto) {
      const unanswered = QUESTIONS.filter(q => !((ex.answers[q.id] || '').trim())).length;
      if (unanswered > 0 && !window.confirm(`${unanswered} асуулт хариулаагүй байна. Шалгалтыг дуусгах уу?`)) return;
    }

    ex.finished = true;
    ex.finishedAt = Date.now();
    ex.autoFinished = Boolean(auto);
    save();
    stopTimer();
    renderExam();
    toast(auto ? 'Хугацаа дууслаа' : 'Шалгалт хадгалагдлаа');
  }

  function renderResult() {
    const ex = state.exam;
    if (!ex) return;
    const answered = QUESTIONS.filter(q => (ex.answers[q.id] || '').trim()).length;
    const elapsed = (ex.finishedAt || Date.now()) - ex.startedAt;

    $('#resAnswered').textContent = `${answered} / ${QUESTIONS.length}`;
    $('#resTime').textContent = fmtDuration(elapsed);
    $('#resKnown').textContent = `${counts().known} / ${QUESTIONS.length}`;
    $('#resultBanner').hidden = !ex.autoFinished;

    $('#resultReview').innerHTML = QUESTIONS.map(q => {
      const answer = (ex.answers[q.id] || '').trim();
      const cat = catOf(q);
      return `<article class="review-card ${answer ? '' : 'unanswered'}">
        <div class="review-head">
          <span class="q-num">${pad(q.id)}</span>
          <span class="q-cat" style="--cat:${cat.color}">${esc(cat.label)}</span>
        </div>
        <p class="q-text">${formatText(q.q)}</p>
        ${wordsHTML(q.words)}
        <div class="review-answer">${answer ? esc(answer).replace(/\n/g, '<br>') : '<em>Хариулаагүй</em>'}</div>
        ${answerHTML(q.id)}
      </article>`;
    }).join('');
  }

  function exportAnswers() {
    const ex = state.exam;
    if (!ex) return;
    const lines = [
      'Явцын шалгалт №01 — Төвөд хэл зүй /Гучидын үндэс/',
      'Огноо: ' + new Date().toLocaleString('mn-MN'),
      ''
    ];
    QUESTIONS.forEach(q => {
      lines.push(`${pad(q.id)}. ${q.q}`);
      if (q.words) lines.push('   ' + q.words.join('  '));
      lines.push('   Хариулт: ' + ((ex.answers[q.id] || '').trim() || '—'));
      lines.push('');
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'явцын-шалгалт-01-хариулт.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('Хариулт татагдлаа');
  }

  /* ================= ЛАВЛАХ ================= */

  function renderReference() {
    const grid = $('#alphabetGrid');
    if (!grid || grid.dataset.ready) return;

    grid.innerHTML = ALPHABET.map(ch => `<span>${ch}</span>`).join('');
    $('#vowelRow').innerHTML = VOWELS.map(v =>
      `<div><span class="v-sign">${v.sign}</span><span class="v-name">${v.name}</span></div>`
    ).join('');
    $('#termList').innerHTML = TERMS.map(t =>
      `<div class="term-row">
        <span class="term-tib">${t.tib}</span>
        <span class="term-mn">${esc(t.mn)}</span>
        <span class="term-ref">${t.ref}</span>
      </div>`
    ).join('');
    grid.dataset.ready = '1';
  }

  /* ================= ХОЛБООС ================= */

  function bindEvents() {
    $('#themeToggle').addEventListener('click', toggleTheme);
    $('#soundToggle').addEventListener('click', toggleSound);

    document.addEventListener('click', e => {
      const viewBtn = e.target.closest('[data-view]');
      if (viewBtn) {
        e.preventDefault();
        showView(viewBtn.dataset.view);
        return;
      }
      const noteBtn = e.target.closest('[data-open-note]');
      if (noteBtn) {
        e.preventDefault();
        e.stopPropagation();
        openNote(Number(noteBtn.dataset.openNote));
      }
    });

    window.addEventListener('hashchange', () => {
      const name = location.hash.replace('#', '') || 'dashboard';
      if (name !== currentView) showView(name);
    });

    /* --- самбар --- */
    $('#startReviewBtn').addEventListener('click', () => {
      const unknown = QUESTIONS.filter(q => state.status[q.id] !== 'known').map(q => q.id);
      const ids = unknown.length ? unknown : QUESTIONS.map(q => q.id);
      buildDeck(ids, false, unknown.length ? 'Дахин шаардлагатай асуултууд' : 'Бүх асуулт');
      showView('cards');
    });

    /* --- жагсаалт --- */
    $('#searchInput').addEventListener('input', e => {
      listFilter.q = e.target.value;
      renderList();
    });

    $('#statusFilter').addEventListener('change', e => {
      listFilter.status = e.target.value;
      renderList();
    });

    $('#catFilters').addEventListener('click', e => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      listFilter.cat = btn.dataset.cat;
      renderList();
    });

    $('#clearFilters').addEventListener('click', () => {
      listFilter = { q: '', cat: 'all', status: 'all' };
      renderList();
    });

    $('#expandAllBtn').addEventListener('click', () => {
      const details = $$('#questionList details');
      if (!details.length) return;
      const allOpen = details.every(d => d.open);
      details.forEach(d => { d.open = !allOpen; });
      $('#expandAllBtn').textContent = allOpen ? 'Бүгдийг нээх' : 'Бүгдийг хаах';
    });

    $('#questionList').addEventListener('click', e => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const card = btn.closest('.q-card');
      if (!card) return;
      const id = Number(card.dataset.id);
      const action = btn.dataset.action;
      if (action === 'known' || action === 'learning') toggleStatus(id, action);
      else if (action === 'copy') copyQuestion(id);
    });

    $('#questionList').addEventListener('input', e => {
      const ta = e.target.closest('textarea[data-note]');
      if (!ta) return;
      const id = Number(ta.dataset.note);
      state.notes[id] = ta.value;
      save();
      const summary = ta.closest('details')?.querySelector('summary');
      if (summary) summary.classList.toggle('has-note', Boolean(ta.value.trim()));
    });

    /* --- холбоос залгах дасгал --- */
    const blockPracticeScroll = () => {};
    window.addEventListener('wheel', blockPracticeScroll, { passive: false });
    window.addEventListener('touchmove', blockPracticeScroll, { passive: false });

    $('#practiceModeTabs').addEventListener('click', e => {
      const btn = e.target.closest('[data-practice-mode]');
      if (!btn || btn.dataset.practiceMode === practiceSection) return;
      practiceSection = btn.dataset.practiceMode;
      practiceStarted = false;
      practicePos = 0;
      practiceLast = { key: null, particle: null };
      renderPractice();
    });

    $('#practiceSets').addEventListener('click', e => {
      const zava = e.target.closest('[data-practice-zava]');
      if (zava) {
        practiceSection = 'zava';
        zavaRootId = zava.dataset.practiceZava;
        practicePos = 0;
        practiceLast = { key: null, particle: null };
        practiceStarted = true;
        renderPractice();
        return;
      }
      const btn = e.target.closest('[data-practice-set]');
      if (!btn) return;
      practiceSection = btn.dataset.practiceSet === 'ug' ? 'ug' : 'holboos';
      practiceSetId = btn.dataset.practiceSet;
      practicePos = 0;
      practiceLast = { key: null, particle: null };
      practiceStarted = true;
      renderPractice();
    });

    $('#practiceChooseSet').addEventListener('click', () => {
      practiceStarted = false;
      renderPractice();
    });

    $('#practiceQuestion').addEventListener('click', e => {
      if (e.target.closest('#zavaCheck')) {
        checkZava();
        return;
      }
      if (e.target.closest('#zavaReveal')) {
        revealZava();
        return;
      }
      const btn = e.target.closest('.practice-option');
      if (!btn || btn.disabled) return;
      if (btn.dataset.meaning) answerPractice(btn.dataset.meaning);
      else if (btn.dataset.particle) answerPractice(btn.dataset.particle);
    });

    $('#practiceFeedback').addEventListener('click', e => {
      const btn = e.target.closest('[data-practice-retry]');
      if (!btn) return;
      const set = activePracticeSet();
      const words = practiceSetWords(set);
      const modeId = practiceIsWord() ? null : practiceModeId(set, practicePos);
      const key = practiceKey(set.id, words[practicePos].w, modeId);
      delete state.practice[key];
      delete state.practiceChoice[key];
      practiceLast = { key: null, particle: null };
      save();
      renderPractice();
      toast(`${set.title} дасгал дахин эхлэв`);
    });

    $('#practicePrev').addEventListener('click', () => {
      practicePos = Math.max(0, practicePos - 1);
      practiceLast = { key: null, particle: null };
      renderPracticeQuestion();
    });

    $('#practiceNext').addEventListener('click', () => {
      const words = practiceSetWords(activePracticeSet());
      practicePos = Math.min(words.length - 1, practicePos + 1);
      practiceLast = { key: null, particle: null };
      renderPracticeQuestion();
    });

    /* --- флашкарт --- */
    $('#flashcard').addEventListener('click', e => {
      if (e.target.closest('button, a')) return;
      flipCard();
    });

    $('#flipBtn').addEventListener('click', flipCard);
    $('#knownBtn').addEventListener('click', () => markCard('known'));
    $('#againBtn').addEventListener('click', () => markCard('learning'));

    $('#shuffleToggle').addEventListener('click', () => {
      deckShuffle = !deckShuffle;
      setShuffleButton();
      buildDeck(QUESTIONS.map(q => q.id), deckShuffle, deckShuffle ? 'Холилдсон дараалал' : 'Бүх асуулт');
    });

    /* --- шалгалт --- */
    $('#startExam').addEventListener('click', () => {
      const checked = $('input[name="duration"]:checked');
      const minutes = Number(checked ? checked.value : 60);
      state.exam = {
        startedAt: Date.now(),
        durationMin: minutes,
        answers: {},
        index: 0,
        finished: false,
        finishedAt: null,
        autoFinished: false
      };
      save();
      renderExam();
      toast('Шалгалт эхэллээ. Амжилт хүсье!');
    });

    $('#finishExam').addEventListener('click', () => finishExam(false));
    $('#prevQ').addEventListener('click', () => goExam(-1));
    $('#nextQ').addEventListener('click', () => goExam(1));

    $('#examAnswer').addEventListener('input', e => {
      const ex = state.exam;
      if (!ex || ex.finished) return;
      const q = QUESTIONS[ex.index];
      ex.answers[q.id] = e.target.value;
      save();
      renderExamGrid();
    });

    $('#examGrid').addEventListener('click', e => {
      const btn = e.target.closest('[data-index]');
      const ex = state.exam;
      if (!btn || !ex || ex.finished) return;
      ex.index = Number(btn.dataset.index);
      save();
      renderExamQuestion();
      renderExamGrid();
    });

    $('#printBtn').addEventListener('click', () => window.print());
    $('#printAnswers').addEventListener('click', () => window.print());
    $('#exportBtn').addEventListener('click', exportAnswers);

    $('#newExamBtn').addEventListener('click', () => {
      if (!window.confirm('Шалгалтын хариултыг устгаад шинээр эхлэх үү?')) return;
      state.exam = null;
      save();
      renderExam();
    });

    /* --- гарын товчлуур --- */
    document.addEventListener('keydown', e => {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag)) return;

      if (currentView === 'practice') {
        const num = Number(e.key);
        if (num >= 1 && num <= 9) {
          const btn = $$('#practiceQuestion .practice-option')[num - 1];
          if (btn && !btn.disabled) {
            e.preventDefault();
            answerPractice(btn.dataset.particle);
          }
        } else if (e.key === 'ArrowRight' && !$('#practiceNext').disabled) {
          e.preventDefault();
          $('#practiceNext').click();
        } else if (e.key === 'ArrowLeft' && !$('#practicePrev').disabled) {
          e.preventDefault();
          $('#practicePrev').click();
        }
        return;
      }

      if (currentView !== 'cards') return;
      if (e.code === 'Space') {
        e.preventDefault();
        flipCard();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        moveCard(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        moveCard(-1);
      }
    });
  }

  /* ================= ЭХЛЭЛ ================= */

  function init() {
    applyTheme();
    applySound();
    buildCatFilters();
    syncFilters();
    setShuffleButton();
    bindEvents();

    if (ONLY_ANSWERS_NAV) {
      $$('.tabs button').forEach(b => { b.hidden = b.dataset.view !== 'answers'; });
    }
    const fallback = ONLY_ANSWERS_NAV ? 'answers' : 'dashboard';
    const initial = (location.hash || `#${fallback}`).replace('#', '');
    showView(VIEWS.includes(initial) ? initial : fallback);
  }

  init();
})();
