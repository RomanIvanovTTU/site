/**
 * ROMAN IVANOV — Unified Shell Controller (test)
 * Renders Header, Footer, Video Background & Mood Switcher across all pages
 */
(function () {
  const PAGE_ID = document.body.dataset.page || 'main';
  const ROOT_PATH = document.body.dataset.root || './';

  // Контекстные названия переключателя режимов для каждого раздела
  const THEME_LABELS = {
    main: {
      ru: ['тёмная тема', 'светлая тема'],
      en: ['dark theme', 'light theme'],
      et: ['tume teema', 'hele teema']
    },
    science: {
      ru: ['low light intensity', 'high light intensity'],
      en: ['low light intensity', 'high light intensity'],
      et: ['low light intensity', 'high light intensity']
    },
    photography: {
      ru: ['негатив', 'позитив'],
      en: ['negative', 'positive'],
      et: ['negatiiv', 'positiiv']
    },
    events: {
      ru: ['ночь', 'день'],
      en: ['night', 'day'],
      et: ['öö', 'päev']
    },
    add: {
      ru: ['ночь', 'день'],
      en: ['night', 'day'],
      et: ['öö', 'päev']
    },
    subscription: {
      ru: ['ночь', 'день'],
      en: ['night', 'day'],
      et: ['öö', 'päev']
    },
    cluboc: {
      ru: ['tenebrae', 'lux'],
      en: ['tenebrae', 'lux'],
      et: ['tenebrae', 'lux']
    },
    spadaefiore: {
      ru: ['HEMA', 'Olympic'],
      en: ['HEMA', 'Olympic'],
      et: ['HEMA', 'Olympic']
    }
  };

  const MOOD_PREFIX = {
    ru: 'Настроение:',
    en: 'Mood:',
    et: 'Meeleolu:'
  };

  // =========================================================
  // 1. ВНЕДРЕНИЕ ФОНОВОГО ВИДЕО, ШАПКИ И ПОДВАЛА
  // =========================================================
  const videoWrap = document.createElement('div');
  videoWrap.className = 'bg-video-wrap';
  videoWrap.setAttribute('aria-hidden', 'true');
  videoWrap.innerHTML = `<video class="bg-video" id="shellBgVideo" autoplay loop muted playsinline preload="auto"></video>`;

  const vignette = document.createElement('div');
  vignette.className = 'film-vignette';
  vignette.setAttribute('aria-hidden', 'true');

  document.body.prepend(vignette);
  document.body.prepend(videoWrap);

  const pageEl = document.querySelector('.page');
  if (!pageEl) return;

  const brandBreadcrumbHTML = PAGE_ID === 'main'
    ? `<nav class="sys-brand" aria-label="Location">
         <a href="${ROOT_PATH}" class="sys-crumb-root is-active">romanivanov.ee</a>
       </nav>`
    : `<nav class="sys-brand" aria-label="Breadcrumb">
         <a href="${ROOT_PATH}" class="sys-crumb-root">romanivanov.ee</a>
         <span class="sys-crumb-sep" aria-hidden="true">/</span>
         <span class="sys-crumb-current">${PAGE_ID}</span>
       </nav>`;

  const headerHTML = `
    <header class="site-header">
      ${brandBreadcrumbHTML}

      <nav class="sys-switcher theme-switcher" aria-label="Theme switcher">
        <button type="button" class="sys-btn" data-theme-btn="negative"></button>
        <span class="sys-sep">|</span>
        <button type="button" class="sys-btn" data-theme-btn="positive"></button>
      </nav>

      <nav class="sys-switcher lang-switcher" aria-label="Language switcher">
        <button type="button" class="sys-btn" data-lang="et">et</button>
        <span class="sys-sep">|</span>
        <button type="button" class="sys-btn" data-lang="en">en</button>
        <span class="sys-sep">|</span>
        <button type="button" class="sys-btn" data-lang="ru">ru</button>
      </nav>
    </header>
  `;

  const footerHTML = `
    <footer class="site-footer">
      <div class="mood-wrap" id="moodWrap">
        <span class="mood-label" id="moodPrefix">Настроение:</span>
        <button type="button" class="mood-trigger" id="moodTrigger" aria-expanded="false">...</button>
        <div class="mood-menu" id="moodMenu" role="menu"></div>
      </div>

      <nav class="sys-switcher theme-switcher" aria-label="Theme switcher footer">
        <button type="button" class="sys-btn" data-theme-btn="negative"></button>
        <span class="sys-sep">|</span>
        <button type="button" class="sys-btn" data-theme-btn="positive"></button>
      </nav>

      ${brandBreadcrumbHTML}
    </footer>
  `;

  pageEl.insertAdjacentHTML('afterbegin', headerHTML);
  pageEl.insertAdjacentHTML('beforeend', footerHTML);

  // =========================================================
  // 2. УПРАВЛЕНИЕ ТЕМОЙ (NEGATIVE / POSITIVE)
  // =========================================================
  let currentTheme = localStorage.getItem('ri_site_theme') === 'positive' ? 'positive' : 'negative';
  let currentLang = detectInitialLang();

  function detectInitialLang() {
    const saved = localStorage.getItem('ri_site_lang');
    if (saved && ['et', 'en', 'ru'].includes(saved)) return saved;
    const nav = (navigator.language || '').toLowerCase().slice(0, 2);
    if (['et', 'en', 'ru'].includes(nav)) return nav;
    return 'en';
  }

  function applyTheme(theme) {
    currentTheme = theme === 'positive' ? 'positive' : 'negative';
    document.documentElement.setAttribute('data-theme', currentTheme);
    localStorage.setItem('ri_site_theme', currentTheme);

    document.querySelectorAll('.sys-btn[data-theme-btn]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.themeBtn === currentTheme);
    });
  }

  document.querySelectorAll('.sys-btn[data-theme-btn]').forEach(btn => {
    btn.addEventListener('click', () => applyTheme(btn.dataset.themeBtn));
  });

  // =========================================================
  // 3. ВИДЕОФОНЫ И НАСТРОЕНИЯ (assets/video/list.txt)
  // =========================================================
  const videoEl = document.getElementById('shellBgVideo');
  const moodWrap = document.getElementById('moodWrap');
  const moodTrigger = document.getElementById('moodTrigger');
  const moodMenu = document.getElementById('moodMenu');
  const moodPrefix = document.getElementById('moodPrefix');

  let availableVideos = [];
  let selectedVideoFile = localStorage.getItem(`ri_video_${PAGE_ID}`) || '';

  async function loadVideoManifest() {
    const fallback = [
      { file: 'video_bg_a01_1080p.mp4', sections: ['all'], ru: 'пепел', en: 'ash', et: 'tuhk' }
    ];

    try {
      const res = await fetch(`${ROOT_PATH}assets/video/list.txt`, { cache: 'no-cache' });
      if (!res.ok) throw new Error('list.txt not found');
      const text = await res.text();
      const parsed = [];

      text.split(/\r?\n/).forEach(rawLine => {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) return;
        const parts = line.split('|').map(s => s.trim());
        if (parts.length < 5) return;

        const [file, secStr, ru, en, et] = parts;
        const sections = secStr.split(',').map(s => s.trim().toLowerCase());
        if (sections.includes('all') || sections.includes(PAGE_ID.toLowerCase())) {
          parsed.push({ file, sections, ru, en, et });
        }
      });

      availableVideos = parsed.length ? parsed : fallback;
    } catch (e) {
      availableVideos = fallback;
    }

    if (!availableVideos.some(v => v.file === selectedVideoFile)) {
      selectedVideoFile = availableVideos[0].file;
    }

    setVideoSource(selectedVideoFile);
    renderMoodUI();
  }

  function setVideoSource(fileName) {
    selectedVideoFile = fileName;
    localStorage.setItem(`ri_video_${PAGE_ID}`, fileName);
    const fullSrc = `${ROOT_PATH}assets/video/${fileName}`;
    if (videoEl && videoEl.getAttribute('src') !== fullSrc) {
      videoEl.setAttribute('src', fullSrc);
      videoEl.load();
      videoEl.play().catch(() => {});
    }
  }

  function renderMoodUI() {
    if (!availableVideos.length) return;
    moodPrefix.textContent = MOOD_PREFIX[currentLang] || MOOD_PREFIX.en;

    const currentItem = availableVideos.find(v => v.file === selectedVideoFile) || availableVideos[0];
    moodTrigger.textContent = currentItem[currentLang] || currentItem.en;

    moodMenu.innerHTML = '';
    availableVideos.forEach(item => {
      const opt = document.createElement('button');
      opt.type = 'button';
      opt.className = 'mood-option' + (item.file === selectedVideoFile ? ' active' : '');
      opt.textContent = item[currentLang] || item.en;
      opt.addEventListener('click', () => {
        setVideoSource(item.file);
        renderMoodUI();
        moodMenu.classList.remove('is-open');
        moodTrigger.setAttribute('aria-expanded', 'false');
      });
      moodMenu.appendChild(opt);
    });
  }

  moodTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = moodMenu.classList.toggle('is-open');
    moodTrigger.setAttribute('aria-expanded', String(isOpen));
  });

  document.addEventListener('click', (e) => {
    if (!moodWrap.contains(e.target)) {
      moodMenu.classList.remove('is-open');
      moodTrigger.setAttribute('aria-expanded', 'false');
    }
  });

  // =========================================================
  // 4. ЯЗЫКИ И ТЕКСТЫ ПЕРЕКЛЮЧАТЕЛЕЙ
  // =========================================================
  function applyLang(lang) {
    currentLang = ['et', 'en', 'ru'].includes(lang) ? lang : 'en';
    localStorage.setItem('ri_site_lang', currentLang);
    document.documentElement.lang = currentLang;

    document.querySelectorAll('.sys-btn[data-lang]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.lang === currentLang);
    });

    // Обновляем подписи тем для текущей страницы
    const pairSet = THEME_LABELS[PAGE_ID] || THEME_LABELS.main;
    const [negLabel, posLabel] = pairSet[currentLang] || pairSet.en;

    document.querySelectorAll('.sys-btn[data-theme-btn="negative"]').forEach(btn => {
      btn.textContent = negLabel;
    });
    document.querySelectorAll('.sys-btn[data-theme-btn="positive"]').forEach(btn => {
      btn.textContent = posLabel;
    });

    // Перевод контента страницы через TRANSLATIONS (если подключён)
    if (typeof TRANSLATIONS !== 'undefined') {
      const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (dict[key] !== undefined) el.textContent = dict[key];
      });
      document.querySelectorAll('[data-i18n-html]').forEach(el => {
        const key = el.getAttribute('data-i18n-html');
        if (dict[key] !== undefined) el.innerHTML = dict[key];
      });
    }

    renderMoodUI();
    window.dispatchEvent(new CustomEvent('ri:langchange', { detail: { lang: currentLang } }));
  }

  document.querySelectorAll('.sys-btn[data-lang]').forEach(btn => {
    btn.addEventListener('click', () => applyLang(btn.dataset.lang));
  });

  // Запуск
  applyTheme(currentTheme);
  applyLang(currentLang);
  loadVideoManifest();
})();
