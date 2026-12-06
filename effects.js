F/**
 * ROMAN IVANOV — Optical Drift & Focus Engine + Calibration Panel
 */
(function () {
  const STORAGE_KEY = 'ri_optics_calibration_v1';
  const SHOW_CALIBRATION_BTN = true; // Установите false, когда закончите подбор параметров

  const DEFAULTS = {
    blurMin: 1.2,      // px (нижняя граница расфокуса)
    blurMax: 2.6,      // px (верхняя граница расфокуса)
    blurPeriod: 6.5,   // сек (цикл дыхания резкости)
    focusTime: 0.5,    // сек (время доезда в центр и наведения резкости)
    glowSize: 18,      // px (радиус свечения при фокусе)
    distance: 9,       // px (амплитуда дрейфа в плоскости)
    driftSpeed: 1.0    // множитель скорости плавания
  };

  let cfg = loadConfig();

  function loadConfig() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return { ...DEFAULTS, ...JSON.parse(saved) };
      }
    } catch (e) {}
    return { ...DEFAULTS };
  }

  function saveConfig() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch (e) {}
  }

  // Инициализация элементов сетки справа
  const tiles = Array.from(document.querySelectorAll('.tile[data-section]'));
  const navItems = Array.from(document.querySelectorAll('.nav-item[data-section]'));

  // Уникальные параметры орбит для каждого из 6 элементов
  const orbits = tiles.map((tile, idx) => {
    const floatEl = tile.querySelector('.tile-float');
    const focusEl = tile.querySelector('.tile-focus');

    // Разные частоты по X и Y дают непредсказуемую траекторию Лиссажу
    const freqX = 0.42 + (idx % 3) * 0.11;
    const freqY = 0.35 + ((idx + 1) % 3) * 0.13;
    const phaseX = idx * 1.45;
    const phaseY = idx * 2.15 + 0.7;
    const phaseBlur = idx * 1.1;

    return {
      section: tile.dataset.section,
      tile,
      floatEl,
      focusEl,
      freqX,
      freqY,
      phaseX,
      phaseY,
      phaseBlur,
      // Текущие интерполируемые значения
      currX: 0,
      currY: 0,
      currRot: 0,
      currBlur: DEFAULTS.blurMin,
      currOpacity: 0.55,
      currScale: 1,
      currGlowAlpha: 0,
      // Накопленное время фазы (чтобы при изменении скорости не было скачка)
      driftTime: idx * 3.7,
      blurTime: idx * 1.9,
      isActive: false
    };
  });

  // Синхронизация состояния активности (список <-> значки)
  function setActiveSection(sectionId) {
    navItems.forEach(item => {
      item.classList.toggle('is-active', item.dataset.section === sectionId);
    });
    tiles.forEach(tile => {
      tile.classList.toggle('is-active', tile.dataset.section === sectionId);
    });
    orbits.forEach(o => {
      o.isActive = (o.section === sectionId);
    });
  }

  function clearActiveSection() {
    navItems.forEach(item => item.classList.remove('is-active'));
    tiles.forEach(tile => tile.classList.remove('is-active'));
    orbits.forEach(o => {
      o.isActive = false;
    });
  }

  [...navItems, ...tiles].forEach(el => {
    const sectionId = el.dataset.section;
    el.addEventListener('mouseenter', () => setActiveSection(sectionId));
    el.addEventListener('mouseleave', clearActiveSection);
    el.addEventListener('focusin', () => setActiveSection(sectionId));
    el.addEventListener('focusout', clearActiveSection);
  });

  // Главный цикл анимации (плавная интерполяция без рывков)
  let lastTimestamp = performance.now();
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function animate(now) {
    const dt = Math.min(0.05, (now - lastTimestamp) / 1000); // защита от скачков при смене вкладки
    lastTimestamp = now;

    // Коэффициент сглаживания, привязанный к заданному focusTime (0.5s -> ~95% пути за focusTime)
    const tau = Math.max(0.04, cfg.focusTime / 3.2);
    const alpha = 1 - Math.exp(-dt / tau);

    orbits.forEach(o => {
      if (!o.floatEl || !o.focusEl) return;

      // Продолжаем считать фазы в фоне, чтобы выход из фокуса был таким же плавным
      if (!prefersReducedMotion) {
        o.driftTime += dt * cfg.driftSpeed;
        o.blurTime += dt;
      }

      let targetX = 0;
      let targetY = 0;
      let targetRot = 0;
      let targetBlur = 0;
      let targetOpacity = 1;
      let targetScale = 1.05;
      let targetGlowAlpha = 0.42;

      if (!o.isActive) {
        // Целевые координаты на орбите
        if (!prefersReducedMotion && cfg.distance > 0 && cfg.driftSpeed > 0) {
          targetX = Math.sin(o.driftTime * o.freqX + o.phaseX) * cfg.distance;
          targetY = Math.cos(o.driftTime * o.freqY + o.phaseY) * cfg.distance;
          targetRot = Math.sin(o.driftTime * 0.3 + o.phaseX) * 1.1;
        }

        // Целевая глубина расфокуса (синусоида между blurMin и blurMax)
        const period = Math.max(1, cfg.blurPeriod);
        const wave = prefersReducedMotion
          ? 0.5
          : (Math.sin((o.blurTime * (Math.PI * 2)) / period + o.phaseBlur) + 1) * 0.5;

        const bMin = Math.min(cfg.blurMin, cfg.blurMax);
        const bMax = Math.max(cfg.blurMin, cfg.blurMax);
        targetBlur = bMin + (bMax - bMin) * wave;

// Чем ближе к фокусу, тем чуть выше прозрачность
        targetOpacity = 0.62 - wave * 0.22;
        targetScale = 1.0;
        targetGlowAlpha = 0;
      }

      // Экспоненциальное сглаживание из текущей точки к целевой
      o.currX += (targetX - o.currX) * alpha;
      o.currY += (targetY - o.currY) * alpha;
      o.currRot += (targetRot - o.currRot) * alpha;
      o.currBlur += (targetBlur - o.currBlur) * alpha;
      o.currOpacity += (targetOpacity - o.currOpacity) * alpha;
      o.currScale += (targetScale - o.currScale) * alpha;
      o.currGlowAlpha += (targetGlowAlpha - o.currGlowAlpha) * alpha;

      // Применяем трансформации на GPU
      o.floatEl.style.transform = `translate3d(${o.currX.toFixed(2)}px, ${o.currY.toFixed(2)}px, 0) rotate(${o.currRot.toFixed(2)}deg)`;

      const isPositive = document.documentElement.getAttribute('data-theme') === 'positive';
      const invertStr = isPositive ? 'invert(1) ' : '';
      const glowRgb = isPositive ? '0, 0, 0' : '255, 255, 255';
      const glowAlpha = isPositive ? o.currGlowAlpha * 0.55 : o.currGlowAlpha;

      const blurStr = o.currBlur > 0.02 ? `blur(${o.currBlur.toFixed(2)}px)` : 'blur(0px)';
      const glowStr = (glowAlpha > 0.01 && cfg.glowSize > 0)
        ? ` drop-shadow(0 0 ${cfg.glowSize}px rgba(${glowRgb}, ${glowAlpha.toFixed(3)}))`
        : '';

      o.focusEl.style.filter = invertStr + blurStr + glowStr;
      o.focusEl.style.opacity = o.currOpacity.toFixed(3);
      o.focusEl.style.transform = `scale(${o.currScale.toFixed(4)})`;
    });

    requestAnimationFrame(animate);
  }

  requestAnimationFrame(animate);

  // =========================================================
  // ВРЕМЕННАЯ ПАНЕЛЬ КАЛИБРОВКИ (ДЛЯ ПОДБОРА ПАРАМЕТРОВ)
  // =========================================================
  if (!SHOW_CALIBRATION_BTN) return;

  const style = document.createElement('style');
  style.textContent = `
    .cal-trigger {
      background: rgba(5, 5, 7, 0.55);
      border: 1px solid rgba(255, 255, 255, 0.18);
      color: rgba(245, 244, 240, 0.55);
      font-family: "Outfit", sans-serif;
      font-size: 11px;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      padding: 4px 9px;
      cursor: pointer;
      transition: all 0.2s ease;
    }
    .cal-trigger:hover, .cal-trigger.is-open {
      color: #ffffff;
      border-color: rgba(255, 255, 255, 0.6);
      background: rgba(255, 255, 255, 0.06);
    }
    .cal-panel {
      position: fixed;
      bottom: 64px;
      left: 48px;
      width: 300px;
      background: rgba(10, 10, 13, 0.94);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255, 255, 255, 0.22);
      padding: 16px 18px;
      display: none;
      flex-direction: column;
      gap: 12px;
      z-index: 100;
      font-family: "Outfit", sans-serif;
      color: #f5f4f0;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.85);
    }
    .cal-panel.is-open { display: flex; }
    .cal-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.12em;
      color: rgba(245, 244, 240, 0.65);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      padding-bottom: 8px;
    }
    .cal-close {
      background: none;
      border: none;
      color: rgba(245, 244, 240, 0.5);
      font-size: 14px;
      cursor: pointer;
    }
    .cal-close:hover { color: #fff; }
    .cal-row {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .cal-label {
      display: flex;
      justify-content: space-between;
      font-size: 11.5px;
      color: rgba(245, 244, 240, 0.72);
    }
    .cal-val {
      color: #ffffff;
      font-variant-numeric: tabular-nums;
      font-weight: 500;
    }
    .cal-slider {
      -webkit-appearance: none;
      appearance: none;
      width: 100%;
      height: 2px;
      background: rgba(255, 255, 255, 0.22);
      outline: none;
      cursor: pointer;
    }
    .cal-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 11px;
      height: 11px;
      background: #ffffff;
      cursor: pointer;
    }
    .cal-slider::-moz-range-thumb {
      width: 11px;
      height: 11px;
      background: #ffffff;
      border: none;
      border-radius: 0;
      cursor: pointer;
    }
    .cal-actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-top: 4px;
      padding-top: 8px;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
    }
    .cal-btn {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.2);
      color: #f5f4f0;
      font-family: inherit;
      font-size: 11px;
      letter-spacing: 0.06em;
      padding: 6px 8px;
      cursor: pointer;
      transition: all 0.2s;
    }
    .cal-btn:hover {
      background: #ffffff;
      color: #000000;
      border-color: #ffffff;
    }
    @media (max-width: 900px) {
      .cal-panel { left: 24px; bottom: 56px; }
    }
  `;
  document.head.appendChild(style);

  const controlsSpec = [
    { key: 'blurMin',    label: 'Blur Min (резче)',       min: 0,   max: 4,   step: 0.1, unit: 'px' },
    { key: 'blurMax',    label: 'Blur Max (мыльнее)',     min: 0,   max: 6,   step: 0.1, unit: 'px' },
    { key: 'blurPeriod', label: 'Цикл дыхания Blur',      min: 2,   max: 15,  step: 0.5, unit: 's' },
    { key: 'focusTime',  label: 'Время фокусировки',      min: 0.1, max: 1.5, step: 0.05, unit: 's' },
    { key: 'glowSize',   label: 'Свечение (Glow)',        min: 0,   max: 36,  step: 1,   unit: 'px' },
    { key: 'distance',   label: 'Амплитуда (Distance)',   min: 0,   max: 24,  step: 1,   unit: 'px' },
    { key: 'driftSpeed', label: 'Скорость плавания',      min: 0,   max: 2.5, step: 0.1, unit: '×' }
  ];

  // Вставляем кнопку в подвал слева
  const footer = document.querySelector('.footer');
  const footerLeft = document.createElement('div');
  footerLeft.style.cssText = 'display:flex;align-items:center;gap:12px;';

  const triggerBtn = document.createElement('button');
  triggerBtn.type = 'button';
  triggerBtn.className = 'cal-trigger';
  triggerBtn.textContent = 'OPTICS SETUP';

  if (footer && footer.firstElementChild) {
    const citySpan = footer.firstElementChild;
    footer.insertBefore(footerLeft, citySpan);
    footerLeft.appendChild(triggerBtn);
    footerLeft.appendChild(citySpan);
  }

  // Создаём панель
  const panel = document.createElement('div');
  panel.className = 'cal-panel';
  panel.innerHTML = `
    <div class="cal-head">
      <span>OPTICS CALIBRATION</span>
      <button type="button" class="cal-close" aria-label="Close">✕</button>
    </div>
    <div class="cal-body" style="display:flex;flex-direction:column;gap:10px;"></div>
    <div class="cal-actions">
      <button type="button" class="cal-btn" id="calResetBtn">Сброс</button>
      <button type="button" class="cal-btn" id="calCopyBtn">Копировать JSON</button>
    </div>
  `;
  document.body.appendChild(panel);

  const calBody = panel.querySelector('.cal-body');
  const sliderRefs = {};

  controlsSpec.forEach(item => {
    const row = document.createElement('div');
    row.className = 'cal-row';
    row.innerHTML = `
      <div class="cal-label">
        <span>${item.label}</span>
        <span class="cal-val" id="val_${item.key}">${cfg[item.key]}${item.unit}</span>
      </div>
      <input type="range" class="cal-slider" id="inp_${item.key}" min="${item.min}" max="${item.max}" step="${item.step}" value="${cfg[item.key]}">
    `;
    calBody.appendChild(row);

    const input = row.querySelector('input');
    const valEl = row.querySelector('.cal-val');
    sliderRefs[item.key] = { input, valEl, unit: item.unit };

    input.addEventListener('input', () => {
      cfg[item.key] = parseFloat(input.value);
      valEl.textContent = `${cfg[item.key]}${item.unit}`;
      saveConfig();
    });
  });

  triggerBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = panel.classList.toggle('is-open');
    triggerBtn.classList.toggle('is-open', isOpen);
  });

  panel.querySelector('.cal-close').addEventListener('click', () => {
    panel.classList.remove('is-open');
    triggerBtn.classList.remove('is-open');
  });

  panel.querySelector('#calResetBtn').addEventListener('click', () => {
    cfg = { ...DEFAULTS };
    saveConfig();
    controlsSpec.forEach(item => {
      sliderRefs[item.key].input.value = cfg[item.key];
      sliderRefs[item.key].valEl.textContent = `${cfg[item.key]}${item.unit}`;
    });
  });

  const copyBtn = panel.querySelector('#calCopyBtn');
  copyBtn.addEventListener('click', () => {
    const json = JSON.stringify(cfg, null, 2);
    navigator.clipboard.writeText(json).then(() => {
      copyBtn.textContent = 'Скопировано!';
      setTimeout(() => { copyBtn.textContent = 'Копировать JSON'; }, 1800);
    });
  });
})();
