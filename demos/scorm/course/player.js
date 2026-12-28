// Demo course player. Draws window.COURSE and reports to a learning platform over SCORM 1.2.
(() => {
  'use strict';
  const course = window.COURSE;
  const TEST = course.lessons.length;            // index of the test, right after the last lesson
  const SECTIONS = TEST + 1;
  const $ = id => document.getElementById(id);
  const began = Date.now();

  /* ---- platform ---- */
  const platform = (() => {
    let host = window;
    for (let hops = 0; hops < 8 && !host.API && host.parent !== host; hops++) host = host.parent;
    const api = host.API || null;
    const call = (name, ...args) => (api ? api[name](...args) : '');
    return {
      start: () => call('LMSInitialize', ''),
      read: key => call('LMSGetValue', 'cmi.' + key),
      write: (key, value) => call('LMSSetValue', 'cmi.' + key, String(value)),
      save: () => call('LMSCommit', ''),
      stop: () => call('LMSFinish', '')
    };
  })();

  /* ---- progress of this learner ---- */
  const fresh = () => ({ at: 0, read: [], picks: {}, tried: false, score: null });
  let me = fresh();
  let mode = 'open';                             // test only: open, result, review

  const passed = () => me.score !== null && me.score >= course.passScore;
  // The test is a section like the others: it counts once it has been handed in, passed or not.
  const percent = () => Math.round((me.read.length + (me.tried ? 1 : 0)) / SECTIONS * 100);
  const clock = () => {
    const s = Math.floor((Date.now() - began) / 1000);
    return [s / 3600, s / 60 % 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
  };
  const keep = () => { platform.write('suspend_data', JSON.stringify(me)); platform.save(); };

  /* ---- drawing ---- */
  const el = (tag, props = {}, ...kids) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids.filter(k => k !== null));
    return node;
  };
  const act = (label, run, quiet) => el('button', { type: 'button', className: quiet ? 'act quiet' : 'act', textContent: label, onclick: run });

  function frame() {
    $('bar').value = percent();
    $('percent').textContent = percent() + '%';
    $('steps').replaceChildren(...[...course.lessons.map(l => l.title), 'Test'].map((title, i) => {
      const done = i === TEST ? me.tried : me.read.includes(i);
      const button = el('button', { type: 'button', className: done ? 'done' : '', onclick: () => open(i) },
        el('i', { textContent: done ? '✓' : i + 1 }), el('span', { textContent: title }), done ? el('small', { textContent: ', done' }) : null);
      if (i === me.at) button.setAttribute('aria-current', 'step');
      return el('li', {}, button);
    }));
  }

  const lesson = data => [
    el('h1', { textContent: data.title }), el('p', { className: 'goal', textContent: data.goal }),
    ...data.blocks.flatMap(b => [
      el('h2', { textContent: b.heading }),
      b.text ? el('p', { textContent: b.text }) : null,
      b.points ? el('ul', {}, ...b.points.map(p => Array.isArray(p) ? el('li', {}, el('strong', { textContent: p[0] }), ' ' + p[1]) : el('li', { textContent: p }))) : null
    ]).filter(Boolean),
    el('div', { className: 'go' },
      me.at ? act('Back', () => open(me.at - 1), true) : null,
      act(me.at === TEST - 1 ? 'Go to the test' : 'Next', () => { finishLesson(me.at); open(me.at + 1); }))
  ];

  const question = (q, i, review) => el('fieldset', { disabled: review },
    el('legend', { textContent: `${i + 1}. ${q.ask}` }),
    el('div', {}, ...q.answers.map((text, k) => {
      const mark = review ? (k === q.right ? ' right' : k === me.picks[i] ? ' wrong' : '') : '';
      return el('label', { className: 'pick' + mark },
        el('input', { type: 'radio', name: 'q' + i, checked: me.picks[i] === k, onchange: () => { me.picks[i] = k; keep(); } }),
        el('span', { textContent: text }));
    })),
    review ? el('p', { className: me.picks[i] === q.right ? 'why' : 'why miss' }, el('b', { textContent: me.picks[i] === q.right ? 'Correct. ' : 'Not quite. ' }), q.why) : null);

  function test() {
    if (mode === 'result') return [
      el('h1', { textContent: 'Your result' }), el('p', { className: 'score', textContent: me.score + '%' }),
      el('p', { className: passed() ? 'verdict pass' : 'verdict', textContent: passed() ? 'Passed' : 'Not passed yet' }),
      el('p', { textContent: `${course.test.filter((q, i) => me.picks[i] === q.right).length} of ${course.test.length} correct. The pass mark is ${course.passScore}%.` }),
      el('div', { className: 'go' }, passed() ? null : act('Try again', retake), act('Review answers', () => { mode = 'review'; draw(); }, true))
    ];
    const review = mode === 'review';
    const warn = el('p', { className: 'warn', role: 'status' });
    return [
      el('h1', { textContent: review ? 'Review answers' : 'Test' }),
      el('p', { className: 'goal', textContent: review ? 'The right answer is marked in every question.' : `${course.test.length} questions. ${course.passScore}% or more to pass, as many tries as you need.` }),
      ...course.test.map((q, i) => question(q, i, review)),
      el('div', { className: 'go' }, review ? act('Back to the result', () => { mode = 'result'; draw(); }) : act('Submit answers', () => submit(warn))), warn
    ];
  }

  function draw() {
    frame();
    $('view').replaceChildren(...(me.at === TEST ? test() : lesson(course.lessons[me.at])));
    window.scrollTo(0, 0);
    $('view').focus({ preventScroll: true });
  }

  /* ---- moves ---- */
  function open(i) { me.at = i; if (i === TEST) mode = me.score === null ? 'open' : 'result'; keep(); draw(); }
  function finishLesson(i) { if (!me.read.includes(i)) me.read.push(i); }
  function retake() { me.picks = {}; me.score = null; mode = 'open'; keep(); draw(); }
  function submit(warn) {
    const left = course.test.map((q, i) => i + 1).filter(n => me.picks[n - 1] === undefined);
    if (left.length) { warn.textContent = 'Answer every question first. Left: ' + left.join(', ') + '.'; return; }
    me.score = Math.round(course.test.filter((q, i) => me.picks[i] === q.right).length / course.test.length * 100);
    me.tried = true; mode = 'result';
    platform.write('core.score.min', 0); platform.write('core.score.max', 100); platform.write('core.score.raw', me.score);
    platform.write('core.lesson_status', passed() ? 'passed' : 'failed');
    platform.write('core.session_time', clock());
    keep(); draw();
  }

  /* ---- run ---- */
  platform.start();
  try { me = Object.assign(fresh(), JSON.parse(platform.read('suspend_data') || '{}')); } catch { me = fresh(); }
  if (['', 'not attempted'].includes(platform.read('core.lesson_status'))) platform.write('core.lesson_status', 'incomplete');
  $('name').textContent = course.title;
  open(me.at);
  window.addEventListener('pagehide', () => { platform.write('core.session_time', clock()); keep(); platform.stop(); });
})();
