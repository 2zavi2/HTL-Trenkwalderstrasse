'use strict';

/* ==========================================================================
   HTL Bau Informatik Design Innsbruck – Interaktionen
   Kein Backend, kein Tracking, keine externen Bibliotheken.
   ========================================================================== */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const safeStorage = {
  get(key) {
    try { return localStorage.getItem(key); } catch (error) { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch (error) { /* Storage kann blockiert sein. */ }
  }
};

/* ---------- Farbschema ---------- */
const root = document.documentElement;
const themeButton = $('#theme');
const themeMeta = $('meta[name="theme-color"]');

function applyTheme(value) {
  const theme = value === 'light' ? 'light' : 'dark';
  root.dataset.theme = theme;
  if (themeButton) {
    themeButton.setAttribute('aria-label', theme === 'dark' ? 'Helles Design einschalten' : 'Dunkles Design einschalten');
  }
  if (themeMeta) themeMeta.setAttribute('content', theme === 'light' ? '#f6f5f1' : '#070a12');
  safeStorage.set('htl-theme', theme);
}

applyTheme(safeStorage.get('htl-theme') === 'light' ? 'light' : 'dark');
if (themeButton) {
  themeButton.addEventListener('click', () => {
    applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
  });
}

/* ---------- Mobiles Menü ---------- */
const nav = $('#nav');
const menuButton = $('#menu');

function closeMenu() {
  if (!nav || !menuButton) return;
  nav.classList.remove('open');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Menü öffnen');
  document.body.classList.remove('menu-open');
}

if (nav && menuButton) {
  menuButton.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(isOpen));
    menuButton.setAttribute('aria-label', isOpen ? 'Menü schließen' : 'Menü öffnen');
    document.body.classList.toggle('menu-open', isOpen);
  });

  $$('a', nav).forEach((link) => {
    link.addEventListener('click', closeMenu);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMenu();
  });

  document.addEventListener('click', (event) => {
    if (!nav.classList.contains('open')) return;
    if (nav.contains(event.target) || menuButton.contains(event.target)) return;
    closeMenu();
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 1060) closeMenu();
  });
}

/* ---------- Header, Scroll-Fortschritt & aktive Navigation ---------- */
const header = $('#header');
const progressBar = $('#scrollProgress');
const navLinks = $$('.nav-link');
const sections = $$('main section[id]');

let scrollTicking = false;

function updateOnScroll() {
  const scrollY = window.scrollY || window.pageYOffset;

  if (header) header.classList.toggle('is-scrolled', scrollY > 12);

  if (progressBar) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    progressBar.style.width = (ratio * 100).toFixed(2) + '%';
  }

  if (navLinks.length && sections.length) {
    let currentId = '';
    sections.forEach((section) => {
      if (section.getBoundingClientRect().top <= 150) currentId = section.id;
    });
    navLinks.forEach((link) => {
      link.classList.toggle('active', link.getAttribute('href') === '#' + currentId);
    });
  }

  scrollTicking = false;
}

function requestScrollUpdate() {
  if (!scrollTicking) {
    scrollTicking = true;
    window.requestAnimationFrame(updateOnScroll);
  }
}

window.addEventListener('scroll', requestScrollUpdate, { passive: true });
window.addEventListener('resize', requestScrollUpdate);
updateOnScroll();

/* ---------- Scroll-Reveal ---------- */
const revealElements = $$('.reveal');

if ('IntersectionObserver' in window && revealElements.length) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        observer.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });

  revealElements.forEach((element) => revealObserver.observe(element));
} else {
  revealElements.forEach((element) => element.classList.add('in'));
}

/* ---------- Tabs (Zweig-Explorer) ---------- */
function setupTabs(tablist, options = {}) {
  const tabs = $$('[role="tab"]', tablist);
  if (!tabs.length) return { activate: () => {}, activateById: () => {} };

  function centerTab(tab) {
    if (tablist.scrollWidth <= tablist.clientWidth + 4) return;
    const target = tab.offsetLeft - tablist.offsetLeft - (tablist.clientWidth - tab.clientWidth) / 2;
    tablist.scrollTo({ left: Math.max(0, target), behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }

  function activate(tab, { focus = false, scroll = false, silent = false } = {}) {
    tabs.forEach((item) => {
      const selected = item === tab;
      item.classList.toggle('is-active', selected);
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;

      const panel = document.getElementById(item.getAttribute('aria-controls'));
      if (panel) {
        panel.hidden = !selected;
        panel.classList.toggle('is-active', selected);
      }
    });

    if (focus) tab.focus({ preventScroll: true });
    if (scroll) centerTab(tab);
    if (!silent && typeof options.onActivate === 'function') options.onActivate(tab);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activate(tab, { scroll: true }));

    tab.addEventListener('keydown', (event) => {
      let next = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = tabs[(index + 1) % tabs.length];
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = tabs[(index - 1 + tabs.length) % tabs.length];
      else if (event.key === 'Home') next = tabs[0];
      else if (event.key === 'End') next = tabs[tabs.length - 1];

      if (next) {
        event.preventDefault();
        activate(next, { focus: true, scroll: true });
      }
    });
  });

  return {
    activate(tab, settings = {}) {
      if (tabs.includes(tab)) activate(tab, { scroll: true, ...settings });
    },
    activateById(id, settings = {}) {
      const tab = tabs.find((item) => item.id === 'branch-tab-' + id);
      if (tab) activate(tab, { scroll: true, ...settings });
    }
  };
}

const branchTabs = $('.branch-tabs');
const branchControls = branchTabs ? setupTabs(branchTabs) : { activate: () => {}, activateById: () => {} };
$$('.sub-tabs').forEach((tablist) => setupTabs(tablist));

function scrollToSection(id) {
  const target = document.getElementById(id);
  if (target) target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
}

/* ---------- Hero-Bereiche: Zweig direkt öffnen ---------- */
const heroBranchLinks = $$('.hero-branches [data-branch]');

heroBranchLinks.forEach((link) => {
  link.addEventListener('click', (event) => {
    const branch = link.dataset.branch;
    if (!branch || !$('#zweige')) return;
    event.preventDefault();
    branchControls.activateById(branch, { scroll: true });
    scrollToSection('zweige');
    if (window.history && typeof window.history.replaceState === 'function') {
      window.history.replaceState(null, '', '#zweige');
    }
  });
});

/* ---------- Bilder für schnellere Wechsel vorladen ---------- */
const preloadSources = new Set($$('.branch-media img, .sub-media img').map((img) => img.getAttribute('src')).filter(Boolean));
preloadSources.forEach((src) => {
  const image = new Image();
  image.src = src;
});

/* ---------- Interessencheck ---------- */
const quizChoices = $('#quizChoices');
const quizQuestion = $('#quizQuestion');
const quizStep = $('#quizStep');
const quizBar = $('#quizBar');
const quizProgress = $('.quiz-progress');
const quizBack = $('#quizBack');
const quizReset = $('#quizReset');
const quizBody = $('#quizBody');

const branches = {
  bau: {
    name: 'Bau',
    color: '#ffb454',
    rgb: '255, 180, 84',
    result: 'Du denkst in Räumen und willst, dass Dinge nicht nur gut aussehen, sondern auch halten. Im Zweig Bau wählst du ab dem 4. Jahrgang deinen Schwerpunkt: Hochbau, Tiefbau oder Bauinformatik – schau sie dir unten an.'
  },
  informatik: {
    name: 'Informatik',
    color: '#4fd8ff',
    rgb: '79, 216, 255',
    result: 'Logik, Neugier und der Wunsch, Dinge selbst zu bauen: Bei dir passt Informatik wie angegossen. Fünf Jahre Programmieren, Netzwerke, KI und Projekte bringen dich vom ersten Programm zur eigenen Anwendung.'
  },
  design: {
    name: 'Design',
    color: '#ff8fd0',
    rgb: '255, 143, 208',
    result: 'Du denkst visuell und arbeitest gern mit Händen, Farbe und Material. Im Zweig Design wählst du zwischen drei Fachrichtungen: Grafik und Kommunikationsdesign, Angewandte Malerei – Oberflächendesign – Restaurierungstechnik sowie Bildhauerei und Objektdesign.'
  }
};

const quizQuestions = [
  {
    text: 'Was würdest du an einem freien Nachmittag am liebsten bauen?',
    answers: [
      { text: 'Eine App, die mein Leben einfacher macht', points: { informatik: 4, design: 1 } },
      { text: 'Ein Modellhaus mit Grundriss', points: { bau: 3, informatik: 2 } },
      { text: 'Eine Brücke oder eine Achterbahn aus Papier', points: { bau: 4 } },
      { text: 'Ein Plakat oder eine Website für mein Lieblingsprojekt', points: { design: 3, informatik: 2 } },
      { text: 'Eine Skulptur aus Ton, Holz oder Farbe', points: { design: 4, bau: 1 } }
    ]
  },
  {
    text: 'Welches Problem würdest du am liebsten lösen?',
    answers: [
      { text: 'Eine App oder einen Online-Shop, der einfach funktioniert', points: { informatik: 4, design: 1 } },
      { text: 'Ein Gebäude, das schön ist und trotzdem hält', points: { bau: 3, informatik: 2 } },
      { text: 'Ein Verkehrskonzept für eine wachsende Stadt', points: { bau: 4 } },
      { text: 'Ein Café, das alle sofort wiedererkennen', points: { design: 4, informatik: 1 } },
      { text: 'Einen Raum, in dem man sich rundum wohlfühlt', points: { design: 4, bau: 1 } }
    ]
  },
  {
    text: 'Was macht dir bei einem Projekt am meisten Spaß?',
    answers: [
      { text: 'Tüfteln, bis der Code endlich läuft', points: { informatik: 4 } },
      { text: 'Zeichnen, rechnen und planen', points: { bau: 3, informatik: 2 } },
      { text: 'Im Gelände messen und draußen bauen', points: { bau: 4 } },
      { text: 'Mit Schrift, Farbe und Bild eine Geschichte erzählen', points: { design: 4, informatik: 1 } },
      { text: 'Mit den Händen etwas Einzigartiges schaffen', points: { design: 4 } }
    ]
  },
  {
    text: 'Wie stellst du dir deinen späteren Arbeitsplatz vor?',
    answers: [
      { text: 'Vor zwei Monitoren, mit gutem Kaffee und Kopfhörern', points: { informatik: 4 } },
      { text: 'Am Zeichentisch oder im 3D-Programm', points: { bau: 3, informatik: 2 } },
      { text: 'Draußen auf der Baustelle oder im Planungsbüro', points: { bau: 3, informatik: 2 } },
      { text: 'Im Studio mit Kamera, Tablet und Farbfächern', points: { design: 3, informatik: 2 } },
      { text: 'In der Werkstatt mit Werkzeug und Material', points: { design: 4, informatik: 1 } }
    ]
  }
];

const quizState = { step: 0, answers: [] };

function buildElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function setQuizProgress(current, total, label, valueNow) {
  if (quizStep) quizStep.textContent = label;
  if (quizBar) quizBar.style.width = (current / total * 100) + '%';
  if (quizProgress) {
    quizProgress.setAttribute('aria-valuenow', String(valueNow));
    quizProgress.setAttribute('aria-valuemax', String(total));
  }
}

function calculateResult(answers) {
  const scores = { bau: 0, informatik: 0, design: 0 };
  answers.forEach((answerIndex, questionIndex) => {
    const answer = quizQuestions[questionIndex].answers[answerIndex];
    if (!answer) return;
    Object.entries(answer.points).forEach(([id, value]) => {
      scores[id] += value;
    });
  });

  const ranking = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const topScore = ranking[0][1];
  const tied = ranking.filter(([, value]) => value === topScore).map(([id]) => id);
  return { ranking, tied };
}

function renderQuiz() {
  if (!quizBody || !quizChoices) return;

  if (quizBack) quizBack.disabled = quizState.step === 0;
  if (quizReset) quizReset.hidden = quizState.step === 0;

  if (quizState.step >= quizQuestions.length) {
    renderQuizResult();
    return;
  }

  const question = quizQuestions[quizState.step];
  const total = quizQuestions.length;

  if (quizQuestion) {
    quizQuestion.hidden = false;
    quizQuestion.tabIndex = -1;
    quizQuestion.textContent = question.text;
  }

  if (!quizChoices.classList.contains('quiz-choices')) {
    quizChoices.className = 'quiz-choices';
  }
  quizChoices.replaceChildren();

  setQuizProgress(quizState.step + 1, total, 'Frage ' + (quizState.step + 1) + ' von ' + total, quizState.step + 1);

  question.answers.forEach((answer, index) => {
    const button = buildElement('button', 'choice');
    button.type = 'button';
    const key = buildElement('span', 'choice-key', String.fromCharCode(65 + index));
    key.setAttribute('aria-hidden', 'true');
    const text = buildElement('span', 'choice-text', answer.text);
    button.append(key, text);
    button.addEventListener('click', () => {
      quizState.answers[quizState.step] = index;
      quizState.step += 1;
      renderQuiz();
      if (quizState.step < quizQuestions.length && quizQuestion) {
        quizQuestion.focus({ preventScroll: true });
      }
    });
    quizChoices.append(button);
  });
}

function renderQuizResult() {
  if (!quizBody || !quizChoices) return;

  const { ranking, tied } = calculateResult(quizState.answers);
  const topId = tied[0];
  const top = branches[topId];
  const runnerId = ranking.find(([id, value]) => id !== topId && value > 0)?.[0];
  const runner = runnerId ? branches[runnerId] : null;

  setQuizProgress(quizQuestions.length, quizQuestions.length, 'Dein Ergebnis', quizQuestions.length);

  if (quizQuestion) quizQuestion.hidden = true;
  quizChoices.className = 'quiz-result';
  quizChoices.replaceChildren();

  const lead = buildElement('p', 'result-lead',
    tied.length > 1
      ? 'Zwei Zweige liegen bei dir gleichauf. Schau dir beide an – oder entscheide nach dem Bauchgefühl.'
      : 'Das klingt nach einem guten Match. Schau dir den Zweig genauer an und finde heraus, ob er sich für dich richtig anfühlt.'
  );

  const card = buildElement('div', 'result-card');
  card.style.setProperty('--res', top.color);
  card.style.setProperty('--res-rgb', top.rgb);

  const label = buildElement('p', 'result-label', tied.length > 1 ? 'Dein Match – punktgleich' : 'Dein Match');
  const heading = buildElement('h3', '', top.name);
  heading.tabIndex = -1;
  const description = buildElement('p', '', top.result);

  const actions = buildElement('div', 'result-actions');
  const viewButton = buildElement('button', 'btn btn-primary btn-sm', top.name + ' ansehen');
  viewButton.type = 'button';
  viewButton.addEventListener('click', () => {
    branchControls.activateById(topId, { scroll: true });
    scrollToSection('zweige');
    if (window.history && typeof window.history.replaceState === 'function') {
      window.history.replaceState(null, '', '#zweige');
    }
  });
  const visitLink = buildElement('a', 'btn btn-ghost btn-sm', 'Schnuppertag planen');
  visitLink.href = 'https://schnuppertage.info/';
  visitLink.target = '_blank';
  visitLink.rel = 'noopener';
  actions.append(viewButton, visitLink);

  card.append(label, heading, description, actions);
  quizChoices.append(lead, card);

  let runnerText = '';
  if (tied.length > 1) {
    runnerText = 'Ebenfalls punktgleich: ' + branches[tied[1]].name + '.';
  } else if (runner && ranking.find(([id]) => id === runnerId)[1] >= ranking[0][1] - 1) {
    runnerText = 'Passt fast genauso gut: ' + runner.name + '.';
  }
  if (runnerText) {
    const runnerNote = buildElement('p', 'result-runner');
    runnerNote.textContent = runnerText;
    quizChoices.append(runnerNote);
  }

  if (quizBody) {
    heading.focus({ preventScroll: true });
  }
}

if (quizChoices && quizQuestion) {
  renderQuiz();

  if (quizBack) {
    quizBack.addEventListener('click', () => {
      if (quizState.step === 0) return;
      quizState.step -= 1;
      quizState.answers = quizState.answers.slice(0, quizState.step);
      renderQuiz();
      if (quizQuestion) quizQuestion.focus({ preventScroll: true });
    });
  }

  if (quizReset) {
    quizReset.addEventListener('click', () => {
      quizState.step = 0;
      quizState.answers = [];
      renderQuiz();
      if (quizQuestion) quizQuestion.focus({ preventScroll: true });
    });
  }
}

