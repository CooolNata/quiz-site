/* ============================================================
   Студия «Ремесло» — логика квиза
   ------------------------------------------------------------
   Разделы файла:
     1. ДАННЫЕ КВИЗА (вопросы и варианты)      — редактировать вопросы здесь
     2. ЦЕНЫ (базовые + надбавки)               — редактировать цены здесь
     3. Состояние и утилиты
     4. Рендер шагов
     5. Навигация (далее / назад)
     6. Расчёт стоимости
     7. Финальный экран + форма + валидация
     8. Доп. интерактив (аккордеон, скролл, reveal)
   ============================================================ */

"use strict";

/* ============================================================
   1. ДАННЫЕ КВИЗА
   ------------------------------------------------------------
   Чтобы изменить вопросы или варианты — правьте массив QUESTIONS.
   Поля варианта:
     id     — уникальный ключ (используется в расчёте цены)
     label  — текст, который видит пользователь
   Поле вопроса:
     type   — "single" (один ответ) или "multi" (несколько)
   ============================================================ */
const QUESTIONS = [
  {
    id: "type",
    title: "Какой сайт вам нужен?",
    type: "single",
    options: [
      { id: "landing", label: "Лендинг" },
      { id: "multipage", label: "Многостраничный сайт" },
      { id: "shop", label: "Интернет-магазин" },
      { id: "services", label: "Сайт услуг" },
      { id: "corporate", label: "Корпоративный сайт" },
      { id: "unknown", label: "Пока не знаю" },
    ],
  },
  {
    id: "design",
    title: "У вас уже есть дизайн?",
    type: "single",
    options: [
      { id: "figma", label: "Да, есть готовый дизайн в Figma" },
      { id: "examples", label: "Есть примеры сайтов, которые мне нравятся" },
      { id: "scratch", label: "Нужен дизайн с нуля" },
      { id: "unknown", label: "Пока не знаю" },
    ],
  },
  {
    id: "features",
    title: "Какие функции нужны на сайте?",
    hint: "Можно выбрать несколько вариантов",
    type: "multi",
    options: [
      { id: "feedback", label: "Форма обратной связи" },
      { id: "booking", label: "Онлайн-запись" },
      { id: "calc", label: "Калькулятор стоимости" },
      { id: "quiz", label: "Квиз" },
      { id: "catalog", label: "Каталог услуг или товаров" },
      { id: "account", label: "Личный кабинет" },
      { id: "cms", label: "Подключение CMS" },
      { id: "telegram", label: "Интеграция с Telegram" },
      { id: "crm", label: "Интеграция с CRM" },
      { id: "payment", label: "Онлайн-оплата" },
    ],
  },
  {
    id: "edit",
    title: "Нужно ли вам самостоятельно редактировать сайт после запуска?",
    type: "single",
    options: [
      { id: "texts", label: "Да, хочу менять тексты и фотографии" },
      { id: "cms", label: "Да, нужен полноценный CMS" },
      { id: "no", label: "Нет, изменения будет вносить разработчик" },
      { id: "unknown", label: "Пока не знаю" },
    ],
  },
  {
    id: "deadline",
    title: "Когда сайт должен быть готов?",
    type: "single",
    options: [
      { id: "asap", label: "Как можно быстрее" },
      { id: "1-2weeks", label: "В течение 1–2 недель" },
      { id: "month", label: "В течение месяца" },
      { id: "flex", label: "Сроки не важны" },
    ],
  },
  {
    id: "budget",
    title: "Какой бюджет вы рассматриваете?",
    type: "single",
    options: [
      { id: "15k", label: "До 15 000 ₽" },
      { id: "15-30k", label: "15 000–30 000 ₽" },
      { id: "30-50k", label: "30 000–50 000 ₽" },
      { id: "50k+", label: "Более 50 000 ₽" },
      { id: "undecided", label: "Пока не определился" },
    ],
  },
];

/* ============================================================
   2. ЦЕНЫ  (процентная модель)
   ------------------------------------------------------------
   Итог = базовый диапазон по типу сайта, умноженный на общий множитель
   надбавок. Надбавки задаются в ПРОЦЕНТАХ от базы и складываются:

     общий % = % за количество функций (ступенька)
             + % за дизайн с нуля
             + % за срочность
     min = base.min × (1 + общий%/100)
     max = base.max × (1 + общий%/100)

   BASE_PRICE     — базовый диапазон {min, max} по типу сайта (ключ = option.id вопроса "type")
   FEATURE_STEPS  — ступенчатая надбавка за КОЛИЧЕСТВО выбранных функций
   DESIGN_PCT     — надбавка за «Нужен дизайн с нуля» (вопрос "design")
   URGENCY_PCT    — надбавка за срочность (ключ = option.id вопроса "deadline")
   ============================================================ */
const BASE_PRICE = {
  landing: { min: 3000, max: 10000 },    // Лендинг
  services: { min: 8000, max: 15000 },   // Сайт услуг
  multipage: { min: 15000, max: 25000 }, // Многостраничный сайт
  corporate: { min: 20000, max: 35000 }, // Корпоративный сайт
  shop: { min: 30000, max: 50000 },      // Интернет-магазин
  unknown: { min: 8000, max: 25000 },    // «Пока не знаю» — широкая отправная вилка
};

// Ступенчатая надбавка за количество функций (проверяется сверху вниз).
const FEATURE_STEPS = [
  { min: 6, pct: 30 }, // 6 и более функций → +30%
  { min: 4, pct: 20 }, // 4–5 функций       → +20%
  { min: 2, pct: 10 }, // 2–3 функции       → +10%
  { min: 0, pct: 0 },  // 0–1 функция       → +0%
];

const DESIGN_PCT = 10; // «Нужен дизайн с нуля» (вопрос "design" -> scratch)

// Надбавка за срочность (ключ = option.id вопроса "deadline")
const URGENCY_PCT = {
  asap: 10,        // Как можно быстрее — единственный по-настоящему срочный вариант
  "1-2weeks": 0,   // В течение 1–2 недель — разумный срок, без надбавки
  month: 0,        // В течение месяца
  flex: 0,         // Сроки не важны
};

const CURRENCY = "₽"; // валюта для отображения по всему сайту

/* Человекочитаемые сроки для финального экрана (ключ = option.id вопроса "deadline") */
const DEADLINE_LABEL = {
  asap: "Как можно быстрее (срочно)",
  "1-2weeks": "1–2 недели",
  month: "около месяца",
  flex: "сроки не ограничены",
};

/* ============================================================
   3. СОСТОЯНИЕ И УТИЛИТЫ
   ============================================================ */

// Порядковый номер экрана результата = QUESTIONS.length (идёт после вопросов)
const RESULT_INDEX = QUESTIONS.length;

const state = {
  current: 0,          // индекс текущего шага (0..QUESTIONS.length)
  answers: {},         // { questionId: optionId } или { questionId: [ids] } для multi
  started: false,      // запущен ли квиз
  submitted: false,    // отправлена ли форма
};

// Ссылки на DOM
const el = {
  stage: document.getElementById("quiz-stage"),
  head: document.getElementById("quiz-head"),
  nav: document.getElementById("quiz-nav"),
  prev: document.getElementById("quiz-prev"),
  next: document.getElementById("quiz-next"),
  stepLabel: document.getElementById("quiz-step-label"),
  stepPercent: document.getElementById("quiz-step-percent"),
  progressBar: document.getElementById("quiz-progress-bar"),
  progress: document.querySelector(".quiz-progress"),
  card: document.getElementById("quiz-card"),
  section: document.getElementById("quiz"),
};

/** Экранирование пользовательских/статических строк при вставке в HTML */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Есть ли валидный ответ на текущий вопрос */
function hasAnswer(qIndex) {
  const q = QUESTIONS[qIndex];
  if (!q) return true;
  const ans = state.answers[q.id];
  if (q.type === "multi") return Array.isArray(ans) && ans.length > 0;
  return typeof ans === "string" && ans.length > 0;
}

/** Найти label варианта по id вопроса и id варианта */
function optionLabel(questionId, optionId) {
  const q = QUESTIONS.find((x) => x.id === questionId);
  if (!q) return optionId;
  const o = q.options.find((x) => x.id === optionId);
  return o ? o.label : optionId;
}

/** Форматирование суммы с валютой: 15000 -> «15 000 ₽» */
function formatMoney(n) {
  return `${fmt(n)} ${CURRENCY}`;
}

/**
 * Подпись под вариантом вопроса «type» — базовая цена «от 15 000 ₽».
 * Для «Пока не знаю» подпись не выводим.
 */
function typeBaseNote(optionId) {
  if (optionId === "unknown" || BASE_PRICE[optionId] == null) return "";
  return `от ${formatMoney(BASE_PRICE[optionId].min)}`;
}

/** Подпись «+10% к стоимости» под вариантом «Нужен дизайн с нуля» (вопрос "design") */
function designNote(optionId) {
  return optionId === "scratch" ? `+${DESIGN_PCT}% к стоимости` : "";
}

/** Чип справа с процентом срочности «+10%» / «+5%» (вопрос "deadline") */
function urgencyChip(optionId) {
  const pct = URGENCY_PCT[optionId] || 0;
  return pct ? `+${pct}%` : "";
}

/**
 * Количество функций, влияющих на ступеньку, на текущем шаге Q3.
 * «Форма обратной связи» бесплатна и не учитывается.
 */
function q3FeatureCount() {
  const arr = Array.isArray(state.answers.features) ? state.answers.features : [];
  return arr.filter((id) => id !== "feedback").length;
}

/** Процент надбавки за количество функций по ступеньке FEATURE_STEPS */
function featureStepPercent(count) {
  for (const step of FEATURE_STEPS) {
    if (count >= step.min) return step.pct;
  }
  return 0;
}

/** Обновить живой индикатор «Надбавка за функции: +20% (выбрано 4)» на шаге Q3 */
function updateFeaturePct() {
  const box = document.getElementById("quiz-feature-pct");
  if (!box) return;
  const count = q3FeatureCount();
  box.querySelector(".fp-pct").textContent = `+${featureStepPercent(count)}%`;
  box.querySelector(".fp-count").textContent = `(выбрано ${count})`;
}

/* ============================================================
   4. РЕНДЕР ШАГОВ
   ============================================================ */

/** Обновление верхней панели прогресса */
function updateProgress() {
  const totalSteps = QUESTIONS.length; // прогресс считаем по вопросам
  const shownStep = Math.min(state.current + 1, totalSteps);

  if (state.current < RESULT_INDEX) {
    el.head.style.display = "";
    el.stepLabel.textContent = `Шаг ${shownStep} из ${totalSteps}`;
    const percent = Math.round((state.current / totalSteps) * 100);
    el.stepPercent.textContent = `${percent}%`;
    el.progressBar.style.width = `${percent}%`;
    el.progress.setAttribute("aria-valuenow", String(percent));
  } else {
    // На экране результата прогресс скрываем (100% пройдено)
    el.head.style.display = "none";
  }
}

/** Построить HTML одного вопроса */
function buildQuestionHTML(qIndex) {
  const q = QUESTIONS[qIndex];
  const isMulti = q.type === "multi";
  const singleCol = q.options.length > 6 || q.options.some((o) => o.label.length > 34);

  const optionsHTML = q.options
    .map((opt) => {
      const selected = isMulti
        ? Array.isArray(state.answers[q.id]) && state.answers[q.id].includes(opt.id)
        : state.answers[q.id] === opt.id;

      // Подпись под названием: базовая цена (type) или процент дизайна (design)
      let note = "";
      if (q.id === "type") note = typeBaseNote(opt.id);
      else if (q.id === "design") note = designNote(opt.id);
      const noteHTML = note
        ? `<span class="option-note">${escapeHtml(note)}</span>`
        : "";

      // Чип справа: процент срочности — только для вопроса «deadline»
      const add = q.id === "deadline" ? urgencyChip(opt.id) : "";
      const addHTML = add
        ? `<span class="option-price">${escapeHtml(add)}</span>`
        : "";

      return `
        <button class="option${selected ? " selected" : ""}"
                type="button"
                data-multi="${isMulti}"
                data-question="${q.id}"
                data-option="${opt.id}"
                aria-pressed="${selected}">
          <span class="option-marker" aria-hidden="true"></span>
          <span class="option-body">
            <span class="option-label">${escapeHtml(opt.label)}</span>
            ${noteHTML}
          </span>
          ${addHTML}
        </button>`;
    })
    .join("");

  const hint = q.hint
    ? `<p class="quiz-hint">${escapeHtml(q.hint)}</p>`
    : "";

  // Живой индикатор надбавки за количество функций — только на шаге функций
  const subtotalHTML =
    q.id === "features"
      ? `<div class="quiz-subtotal" id="quiz-feature-pct">
           Надбавка за функции:
           <strong class="fp-pct">+${featureStepPercent(q3FeatureCount())}%</strong>
           <span class="fp-count">(выбрано ${q3FeatureCount()})</span>
         </div>`
      : "";

  return `
    <div class="quiz-screen" data-screen="question">
      <h2 class="quiz-question">${escapeHtml(q.title)}</h2>
      ${hint}
      <div class="options${singleCol ? " options-single-col" : ""}">
        ${optionsHTML}
      </div>
      ${subtotalHTML}
    </div>`;
}

/** Отрисовать текущий шаг (без анимации ухода) */
function renderStep(direction) {
  // direction: "next" | "prev" | undefined
  if (state.current >= RESULT_INDEX) {
    renderResult();
    updateProgress();
    updateNav();
    return;
  }

  el.stage.innerHTML = buildQuestionHTML(state.current);

  // Анимация появления в зависимости от направления
  const screen = el.stage.querySelector(".quiz-screen");
  if (direction === "prev" && screen) {
    screen.classList.add("entering-prev");
  }

  // Навесить обработчики на варианты
  el.stage.querySelectorAll(".option").forEach((btn) => {
    btn.addEventListener("click", onOptionClick);
  });

  updateProgress();
  updateNav();
}

/** Переход между шагами с анимацией fade+slide */
function transitionTo(newIndex, direction) {
  const outClass = direction === "next" ? "leaving-next" : "leaving-prev";
  const current = el.stage.querySelector(".quiz-screen");

  const finish = () => {
    state.current = newIndex;
    renderStep(direction);
    // Плавно подвести к началу карточки квиза, если ушли ниже
    keepQuizInView();
  };

  if (current) {
    current.classList.add(outClass);
    // По завершении анимации ухода — рендерим новый шаг
    current.addEventListener("animationend", finish, { once: true });
    // Подстраховка на случай, если animationend не сработает
    setTimeout(() => {
      if (state.current !== newIndex) finish();
    }, 320);
  } else {
    finish();
  }
}

/** Держим верх квиз-карточки в поле зрения при переходах */
function keepQuizInView() {
  const rect = el.card.getBoundingClientRect();
  const headerH = 80;
  if (rect.top < headerH || rect.top > window.innerHeight * 0.4) {
    const y = window.scrollY + rect.top - headerH;
    window.scrollTo({ top: y, behavior: "smooth" });
  }
}

/* ============================================================
   5. НАВИГАЦИЯ И ВЫБОР ОТВЕТА
   ============================================================ */

/** Клик по варианту ответа */
function onOptionClick(e) {
  const btn = e.currentTarget;
  const qId = btn.dataset.question;
  const optId = btn.dataset.option;
  const q = QUESTIONS.find((x) => x.id === qId);
  if (!q) return;

  if (q.type === "multi") {
    // Множественный выбор — тумблер
    const arr = Array.isArray(state.answers[qId]) ? state.answers[qId].slice() : [];
    const pos = arr.indexOf(optId);
    if (pos === -1) arr.push(optId);
    else arr.splice(pos, 1);
    state.answers[qId] = arr;

    btn.classList.toggle("selected");
    btn.setAttribute("aria-pressed", btn.classList.contains("selected"));

    // Обновить живой индикатор надбавки за функции (шаг функций)
    if (qId === "features") updateFeaturePct();
  } else {
    // Одиночный выбор
    state.answers[qId] = optId;
    el.stage.querySelectorAll(".option").forEach((o) => {
      const on = o.dataset.option === optId;
      o.classList.toggle("selected", on);
      o.setAttribute("aria-pressed", on);
    });
  }

  updateNav();
}

/** Обновить состояние кнопок «Назад»/«Далее» */
function updateNav() {
  // «Назад» скрыта на первом шаге
  el.prev.style.visibility = state.current === 0 ? "hidden" : "visible";

  if (state.current >= RESULT_INDEX) {
    // На результате навигацию квиза прячем целиком
    el.nav.style.display = "none";
    el.nav.classList.remove("is-active");
    return;
  }
  updateStickyNav();
  el.nav.style.display = "";

  // Последний вопрос -> кнопка «Показать результат»
  const isLast = state.current === QUESTIONS.length - 1;
  el.next.textContent = isLast ? "Показать результат" : "Далее";

  // Нельзя идти дальше без ответа
  el.next.disabled = !hasAnswer(state.current);
}

/** Кнопка «Далее» */
function goNext() {
  if (!hasAnswer(state.current)) {
    // Подсветить, что нужно выбрать
    flashOptions();
    return;
  }
  if (state.current < QUESTIONS.length - 1) {
    transitionTo(state.current + 1, "next");
  } else {
    // Переход к результату
    transitionTo(RESULT_INDEX, "next");
  }
}

/** Кнопка «Назад» */
function goPrev() {
  if (state.current > 0) {
    transitionTo(state.current - 1, "prev");
  }
}

/** Лёгкая подсветка блока вариантов, если пытаются идти без ответа */
function flashOptions() {
  const opts = el.stage.querySelector(".options");
  if (!opts) return;
  opts.animate(
    [
      { transform: "translateX(0)" },
      { transform: "translateX(-6px)" },
      { transform: "translateX(6px)" },
      { transform: "translateX(0)" },
    ],
    { duration: 260, easing: "ease-in-out" }
  );
}

/* ============================================================
   6. РАСЧЁТ СТОИМОСТИ
   ============================================================ */

/**
 * Считает итоговый диапазон цены (процентная модель).
 * Формула:
 *   общий % = % за количество функций (ступенька)
 *           + % за дизайн с нуля
 *           + % за срочность
 *   min = base.min × (1 + общий%/100)
 *   max = base.max × (1 + общий%/100)
 * Возвращает { min, max, base, totalPct, funcPct, designPct, urgencyPct, featureCount }.
 */
function calcPrice() {
  const answers = state.answers;

  // Базовый диапазон по типу сайта
  const typeId = answers.type || "unknown";
  const base = BASE_PRICE[typeId] != null ? BASE_PRICE[typeId] : BASE_PRICE.unknown;

  // Учитываемые функции: выбранные в Q3 без «feedback» (бесплатна),
  // плюс CMS из Q4 «Да, нужен полноценный CMS» — но без задвоения (Set).
  const counted = new Set(
    (Array.isArray(answers.features) ? answers.features : []).filter(
      (id) => id !== "feedback"
    )
  );
  if (answers.edit === "cms") counted.add("cms");
  const featureCount = counted.size;

  // Проценты надбавок
  const funcPct = featureStepPercent(featureCount);
  const designPct = answers.design === "scratch" ? DESIGN_PCT : 0;
  const urgencyPct = URGENCY_PCT[answers.deadline] || 0;
  const totalPct = funcPct + designPct + urgencyPct;

  // Единый множитель применяется к обеим границам, округляем до тысяч
  const mult = 1 + totalPct / 100;
  const min = roundTo(base.min * mult, 1000);
  const max = roundTo(base.max * mult, 1000);

  return { min, max, base, totalPct, funcPct, designPct, urgencyPct, featureCount };
}

/** Округление до ближайшего кратного step */
function roundTo(value, step) {
  return Math.round(value / step) * step;
}

/** Форматирование числа: 1200 -> «1 200» */
function fmt(n) {
  return n.toLocaleString("ru-RU");
}

/* ============================================================
   7. ФИНАЛЬНЫЙ ЭКРАН + ФОРМА
   ============================================================ */

function renderResult() {
  el.nav.style.display = "none";
  el.card.classList.remove("quiz-running");

  const price = calcPrice();
  const answers = state.answers;

  // Тип сайта
  const typeLabel = answers.type ? optionLabel("type", answers.type) : "Определим вместе";

  // Основные функции (до 4 в сводке)
  const features = Array.isArray(answers.features) ? answers.features : [];
  const featureLabels = features.map((f) => optionLabel("features", f));
  const featuresText =
    featureLabels.length > 0 ? featureLabels.join(", ") : "Базовый набор";

  // Срок
  const deadlineText = answers.deadline
    ? DEADLINE_LABEL[answers.deadline] || optionLabel("deadline", answers.deadline)
    : "обсуждается";

  el.stage.innerHTML = `
    <div class="quiz-screen result" data-screen="result">
      <span class="result-badge">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        Расчёт готов
      </span>
      <h2 class="result-title">Спасибо! Мы рассчитали предварительную стоимость вашего сайта</h2>
      <p class="result-lead">Ниже — ориентировочная вилка. Оставьте контакты, чтобы получить точный расчёт под ваш проект.</p>

      <div class="price-box">
        <div class="price-label">Предварительная стоимость</div>
        <div class="price-value">${fmt(price.min)}–${fmt(price.max)} <span class="cur">${CURRENCY}</span></div>
      </div>
      <p class="price-hint">Точная стоимость зависит от дизайна, количества страниц и сложности функций.</p>

      <div class="summary">
        <div class="summary-row">
          <span class="summary-key">Тип сайта</span>
          <span class="summary-val">${escapeHtml(typeLabel)}</span>
        </div>
        <div class="summary-row">
          <span class="summary-key">Основные функции</span>
          <span class="summary-val">${escapeHtml(featuresText)}</span>
        </div>
        <div class="summary-row">
          <span class="summary-key">Ориентировочный срок</span>
          <span class="summary-val">${escapeHtml(deadlineText)}</span>
        </div>
        <div class="summary-row">
          <span class="summary-key">Диапазон стоимости</span>
          <span class="summary-val">${fmt(price.min)}–${fmt(price.max)} ${CURRENCY}</span>
        </div>
      </div>

      <form class="lead-form" id="lead-form" novalidate>
        <p class="form-title">Получить точный расчёт</p>

        <div class="field-row">
          <div class="field" data-field="name">
            <label for="lf-name">Имя</label>
            <input type="text" id="lf-name" name="name" placeholder="Как к вам обращаться" autocomplete="name" />
            <span class="field-error">Пожалуйста, укажите имя</span>
          </div>
          <div class="field" data-field="email">
            <label for="lf-email">Email</label>
            <input type="email" id="lf-email" name="email" placeholder="you@example.com" autocomplete="email" />
            <span class="field-error">Введите корректный email</span>
          </div>
        </div>

        <div class="field" data-field="contact">
          <label for="lf-contact">Telegram или телефон</label>
          <input type="text" id="lf-contact" name="contact" placeholder="@username или +7 900 000-00-00" />
          <span class="field-error">Укажите @username в Telegram или телефон</span>
        </div>

        <div class="field" data-field="comment">
          <label for="lf-comment">Комментарий</label>
          <textarea id="lf-comment" name="comment" placeholder="Расскажите подробнее о проекте (необязательно)"></textarea>
        </div>

        <label class="consent" data-field="consent">
          <input type="checkbox" id="lf-consent" name="consent" />
          <span>Я согласен на обработку персональных данных</span>
        </label>

        <div class="form-actions">
          <button class="btn btn-primary" type="submit" data-submit>Получить точный расчёт</button>
          <p class="form-status" id="form-status" role="alert"></p>
          <button class="link-reset" type="button" data-restart>Начать заново</button>
        </div>
      </form>
    </div>`;

  // Обработчики формы и «начать заново»
  const form = document.getElementById("lead-form");
  form.addEventListener("submit", onFormSubmit);
  el.stage.querySelectorAll("[data-restart]").forEach((b) =>
    b.addEventListener("click", restartQuiz)
  );

  // Снимать подсветку ошибки при вводе
  form.querySelectorAll("input, textarea").forEach((input) => {
    input.addEventListener("input", () => {
      const field = input.closest(".field, .consent");
      if (field) field.classList.remove("invalid");
    });
  });

  updateProgress();
}

/* ---------- Валидация формы ---------- */

function isValidEmail(value) {
  // Простой, но надёжный паттерн: что-то@что-то.домен
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

function isValidContact(value) {
  const v = value.trim();
  if (!v) return false;
  // Telegram-юзернейм: @ + 5+ символов (буквы/цифры/подчёркивание)
  const isTelegram = /^@[a-zA-Z0-9_]{4,}$/.test(v);
  // Телефон: 10–15 цифр, допускаются + ( ) - и пробелы
  const digits = v.replace(/[^\d]/g, "");
  const isPhone = /^[+\d][\d\s()\-]{9,}$/.test(v) && digits.length >= 10 && digits.length <= 15;
  return isTelegram || isPhone;
}

function setFieldValidity(fieldName, valid) {
  const field = document.querySelector(`[data-field="${fieldName}"]`);
  if (!field) return;
  field.classList.toggle("invalid", !valid);
}

async function onFormSubmit(e) {
  e.preventDefault();
  const form = e.currentTarget;

  const name = form.name.value.trim();
  const email = form.email.value.trim();
  const contact = form.contact.value.trim();
  const consent = form.consent.checked;

  const vName = name.length >= 2;
  const vEmail = isValidEmail(email);
  const vContact = isValidContact(contact);
  const vConsent = consent;

  setFieldValidity("name", vName);
  setFieldValidity("email", vEmail);
  setFieldValidity("contact", vContact);
  setFieldValidity("consent", vConsent);

  if (!(vName && vEmail && vContact && vConsent)) {
    // Прокрутить к первому невалидному полю
    const firstInvalid = form.querySelector(".invalid input, .invalid");
    if (firstInvalid) firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  // Собираем читаемые данные квиза (метки, а не id) — чтобы бэкенд был простым
  const answers = state.answers;
  const price = calcPrice();
  const features =
    Array.isArray(answers.features) && answers.features.length
      ? answers.features.map((id) => optionLabel("features", id))
      : [];
  const payload = {
    name,
    email,
    contact,
    comment: form.comment.value.trim(),
    siteType: answers.type ? optionLabel("type", answers.type) : "Не выбран",
    features,
    deadline: answers.deadline
      ? DEADLINE_LABEL[answers.deadline] || optionLabel("deadline", answers.deadline)
      : "Не указан",
    priceRange: `${fmt(price.min)}–${fmt(price.max)} ${CURRENCY}`,
  };

  // --- Реальная отправка через Netlify Function (токен бота живёт на сервере) ---
  const submitBtn = form.querySelector("[data-submit]");
  const statusEl = form.querySelector("#form-status");
  const btnText = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = "Отправляем…";
  if (statusEl) {
    statusEl.textContent = "";
    statusEl.classList.remove("error");
  }

  try {
    const res = await fetch("/.netlify/functions/send-lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    // Успех — показываем экран благодарности
    state.submitted = true;
    renderSent();
  } catch (err) {
    // Ошибка сети/сервера — не теряем данные, даём повторить
    console.error("Не удалось отправить заявку:", err);
    submitBtn.disabled = false;
    submitBtn.textContent = btnText;
    if (statusEl) {
      statusEl.textContent =
        "Не удалось отправить заявку. Проверьте соединение и попробуйте ещё раз.";
      statusEl.classList.add("error");
    }
  }
}

/** Экран «Заявка отправлена» */
function renderSent() {
  el.stage.innerHTML = `
    <div class="quiz-screen sent" data-screen="sent">
      <div class="sent-check">
        <svg viewBox="0 0 24 24" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
      </div>
      <h2 class="sent-title">Заявка отправлена!</h2>
      <p class="sent-text">Мы свяжемся с вами для уточнения деталей и подготовим точный расчёт под ваш проект.</p>
      <button class="btn btn-primary" type="button" data-restart>Начать заново</button>
    </div>`;

  el.stage.querySelectorAll("[data-restart]").forEach((b) =>
    b.addEventListener("click", restartQuiz)
  );
  keepQuizInView();
}

/* ============================================================
   Запуск и сброс квиза
   ============================================================ */

/** Запустить квиз (скролл к нему + активная мобильная навигация) */
function startQuiz() {
  state.started = true;
  el.card.classList.add("quiz-running");

  // Если квиз уже пройден — начинаем сначала
  if (state.current >= RESULT_INDEX || state.submitted) {
    restartQuiz(false);
  } else {
    renderStep();
  }

  updateStickyNav();
  el.section.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Сброс к первому вопросу */
function restartQuiz(doScroll = true) {
  state.current = 0;
  state.answers = {};
  state.submitted = false;
  state.started = true;
  el.card.classList.add("quiz-running");
  el.nav.style.display = "";
  renderStep();
  updateStickyNav();
  if (doScroll !== false) {
    el.section.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

/**
 * Мобильная sticky-панель «Назад/Далее» должна быть видна только пока
 * пользователь находится на квизе. Показываем её, если квиз запущен,
 * это экран вопроса (не результат) и карточка квиза в поле зрения.
 */
function updateStickyNav() {
  const active =
    state.started &&
    state.current < RESULT_INDEX &&
    state.quizInView;
  el.nav.classList.toggle("is-active", active);
}

/** Следим, находится ли квиз-карточка в зоне видимости */
function initStickyNavObserver() {
  state.quizInView = false;
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        state.quizInView = entries[0].isIntersecting;
        updateStickyNav();
      },
      { threshold: 0.05 }
    );
    io.observe(el.card);
  } else {
    // Фолбэк: считаем квиз всегда видимым
    state.quizInView = true;
  }
}

/* ============================================================
   8. ДОПОЛНИТЕЛЬНЫЙ ИНТЕРАКТИВ
   ============================================================ */

/** Аккордеон FAQ */
function initAccordion() {
  const items = document.querySelectorAll(".acc-item");
  items.forEach((item) => {
    const trigger = item.querySelector(".acc-trigger");
    const panel = item.querySelector(".acc-panel");
    trigger.addEventListener("click", () => {
      const isOpen = item.classList.contains("open");
      // Закрыть остальные (классический аккордеон)
      items.forEach((other) => {
        if (other !== item) {
          other.classList.remove("open");
          other.querySelector(".acc-trigger").setAttribute("aria-expanded", "false");
          other.querySelector(".acc-panel").style.maxHeight = null;
        }
      });
      // Переключить текущий
      item.classList.toggle("open", !isOpen);
      trigger.setAttribute("aria-expanded", String(!isOpen));
      panel.style.maxHeight = isOpen ? null : panel.scrollHeight + "px";
    });
  });
}

/** Плавный скролл по якорям + запуск квиза по кнопкам */
function initScrollAndButtons() {
  // Кнопки, запускающие квиз
  document.querySelectorAll("[data-start-quiz]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      startQuiz();
    });
  });

  // Якорные ссылки с data-scroll
  document.querySelectorAll("[data-scroll]").forEach((link) => {
    link.addEventListener("click", (e) => {
      const href = link.getAttribute("href");
      if (href && href.startsWith("#")) {
        const target = document.querySelector(href);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    });
  });
}

/** Появление секций при скролле + тень шапки */
function initReveal() {
  const header = document.querySelector(".site-header");

  // Тень шапки при скролле
  const onScroll = () => {
    header.classList.toggle("scrolled", window.scrollY > 10);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Reveal-анимация
  const revealEls = document.querySelectorAll(".section-head, .masonry, .timeline, .portfolio-grid, .reviews-grid, .accordion");
  revealEls.forEach((elm) => elm.classList.add("reveal"));

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    revealEls.forEach((elm) => io.observe(elm));
  } else {
    revealEls.forEach((elm) => elm.classList.add("visible"));
  }
}

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
function init() {
  // Кнопки навигации квиза
  el.next.addEventListener("click", goNext);
  el.prev.addEventListener("click", goPrev);

  // Первый рендер вопроса (квиз виден на странице сразу, но без sticky-навигации)
  renderStep();

  // На старте — до запуска — не «running», чтобы не резервировать место под sticky
  el.card.classList.remove("quiz-running");

  initAccordion();
  initScrollAndButtons();
  initReveal();
  initStickyNavObserver();

  // Поддержка клавиатуры: стрелки листают шаги, когда фокус в квизе
  document.addEventListener("keydown", (e) => {
    if (state.current >= RESULT_INDEX) return;
    if (e.target.matches("input, textarea")) return;
    if (e.key === "ArrowRight" && !el.next.disabled) goNext();
    if (e.key === "ArrowLeft" && state.current > 0) goPrev();
  });
}

document.addEventListener("DOMContentLoaded", init);
