// A small stand-in for a learning platform: implements the SCORM 1.2 API the course looks for in its parent window
// and shows every value the course sends. Nothing leaves the page.
(function () {
  'use strict';
  var T = {
    ru: { back: 'Назад к\u00a0кейсу', title: 'Пройди курс', lead: 'Короткий вымышленный курс на\u00a0плеере, написанном для этого демо. Прочитай урок, пройди тест и\u00a0смотри, что записывает учебная платформа. Сам курс на\u00a0английском.', closed: 'Курс закрыт. Платформа запомнила место и\u00a0ответы.', reopen: 'Открыть снова', lms: 'Что записывает платформа', log: 'Последние вызовы', close: 'Закрыть курс', reset: 'Начать заново', page: 'раздел', answers: 'ответов', doc: 'Демо-курс SCORM — Юрий Саченко' },
    uk: { back: 'Назад до\u00a0кейсу', title: 'Пройди курс', lead: 'Короткий вигаданий курс на\u00a0плеєрі, написаному для цього демо. Прочитай урок, пройди тест і\u00a0дивись, що записує навчальна платформа. Сам курс англійською.', closed: 'Курс закрито. Платформа запам’ятала місце й\u00a0відповіді.', reopen: 'Відкрити знову', lms: 'Що записує платформа', log: 'Останні виклики', close: 'Закрити курс', reset: 'Почати заново', page: 'розділ', answers: 'відповідей', doc: 'Демо-курс SCORM — Юрій Саченко' },
    en: { page: 'section', answers: 'answers' }
  };
  var lang = new URLSearchParams(location.search).get('lang'); if (!T[lang]) lang = 'en';
  var t = T[lang], $ = function (id) { return document.getElementById(id); };
  document.documentElement.lang = lang;
  if (lang !== 'en') {
    document.querySelectorAll('[data-t]').forEach(function (e) { if (t[e.dataset.t]) e.textContent = t[e.dataset.t]; });
    document.title = t.doc; $('home').href = '/' + lang + '/'; $('back').href = '/' + lang + '/work/scorm-courses/';
  }
  var store, calls, frame = $('course'), sections = 5;
  function show() {
    var s = store['cmi.core.lesson_status'], d = null;
    try { d = JSON.parse(store['cmi.suspend_data']); } catch (e) { /* nothing saved yet */ }
    $('status').textContent = s; $('status').className = s;
    $('score').textContent = store['cmi.core.score.raw'] || '–';
    $('time').textContent = store['cmi.core.session_time'] || '00:00:00';
    $('place').textContent = d ? t.page + ' ' + (d.at + 1) + '/' + sections + ', ' + t.answers + ' ' + Object.keys(d.picks).length + '/9' : '–';
    $('log').innerHTML = '';
    calls.slice(-5).forEach(function (c) { var li = document.createElement('li'); li.textContent = c; $('log').appendChild(li); });
  }
  function note(name, value) { var v = String(value === undefined ? '' : value); calls.push(name + (v ? ' = ' + (v.length > 40 ? v.slice(0, 40) + '…' : v) : '')); show(); }
  window.API = {
    LMSInitialize: function () { note('LMSInitialize'); return 'true'; },
    LMSGetValue: function (k) { return store[k] || ''; },
    LMSSetValue: function (k, v) { store[k] = String(v); note(k.replace('cmi.', ''), v); return 'true'; },
    LMSCommit: function () { note('LMSCommit'); return 'true'; },
    LMSFinish: function () { note('LMSFinish'); return 'true'; },
    LMSGetLastError: function () { return '0'; }, LMSGetErrorString: function () { return ''; }, LMSGetDiagnostic: function () { return ''; }
  };
  function open() { $('closed').hidden = true; $('close').disabled = false; frame.src = '/demos/scorm/course/index.html'; }
  function clear() { store = { 'cmi.core.lesson_status': 'not attempted' }; calls = []; show(); }
  $('close').addEventListener('click', function () { frame.src = 'about:blank'; $('closed').hidden = false; $('close').disabled = true; $('reopen').focus(); });
  $('reopen').addEventListener('click', open);
  $('reset').addEventListener('click', function () {
    frame.src = 'about:blank'; frame.addEventListener('load', function () { clear(); open(); }, { once: true });
  });
  clear(); open();
})();
