/**
 * ROMAN IVANOV — Ambient Floating & Optical Focus Engine
 */
(function () {
  const navItems = Array.from(document.querySelectorAll('.nav-item'));
  const tiles = Array.from(document.querySelectorAll('.tile'));
  const tilesGrid = document.getElementById('tilesGrid');

  if (!navItems.length || !tiles.length) return;

  const isTouch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const cfg = {
    driftRadius: isTouch ? 6 : 11,
    driftSpeed: 0.72,
    driftRotate: isTouch ? 1.8 : 3.2,
    blurMin: 1.8,
    blurMax: 7.5,
    blurSpeed: 0.52,
    glowSize: 22,
    glowAlpha: 0.36
  };

  let activeSection = null;
  let clearTimer = null;

  function setActive(section) {
    clearTimeout(clearTimer);
    activeSection = section;

    navItems.forEach(item => {
      item.classList.toggle('is-active', Boolean(section && item.dataset.section === section));
    });

    tiles.forEach(tile => {
      tile.classList.toggle('is-active', Boolean(section && tile.dataset.section === section));
    });
  }

  function scheduleClear() {
    clearTimeout(clearTimer);
    clearTimer = setTimeout(() => setActive(null), 90);
  }

  navItems.forEach(item => {
    const link = item.querySelector('.nav-link');
    const sec = item.dataset.section;
    item.addEventListener('mouseenter', () => setActive(sec));
    item.addEventListener('mouseleave', scheduleClear);
    if (link) {
      link.addEventListener('focus', () => setActive(sec));
      link.addEventListener('blur', scheduleClear);
    }
  });

  tiles.forEach(tile => {
    const sec = tile.dataset.section;
    tile.addEventListener('mouseenter', () => setActive(sec));
    tile.addEventListener('mouseleave', scheduleClear);
    tile.addEventListener('focus', () => setActive(sec));
    tile.addEventListener('blur', scheduleClear);
  });

  if (tilesGrid) {
    tilesGrid.addEventListener('mouseleave', scheduleClear);
  }

  // =========================================================
  // ДВИЖОК ДРЕЙФА И ОПТИЧЕСКОГО РАЗМЫТИЯ
  // =========================================================
  const state = tiles.map((tile, i) => {
    const floatEl = tile.querySelector('.tile-float') || tile;
    const focusEl = tile.querySelector('.tile-focus') || tile;

    return {
      tile,
      floatEl,
      focusEl,
      sec: tile.dataset.section,
      phaseX: i * 1.37 + 0.4,
      phaseY: i * 2.11 + 1.1,
      phaseR: i * 1.73 + 0.7,
      phaseB: i * 1.19 + 0.2,
      freqX: 0.85 + (i % 3) * 0.14,
      freqY: 0.78 + ((i + 1) % 3) * 0.15,
      freqR: 0.65 + (i % 2) * 0.18,
      freqB: 0.90 + (i % 4) * 0.11,
      currX: 0,
      currY: 0,
      currRot: 0,
      currBlur: cfg.blurMin,
      currOpacity: 0.58,
      currScale: 1,
      currGlowAlpha: 0
    };
  });

  let lastTime = performance.now();

  function animate(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const t = now / 1000;
    const alpha = 1 - Math.exp(-dt * 7.5);

    const isPositive = document.documentElement.getAttribute('data-theme') === 'positive';
    const glowRgb = isPositive ? '0, 0, 0' : '255, 255, 255';

    for (let i = 0; i < state.length; i++) {
      const o = state[i];
      const isFocused = activeSection === o.sec;
      const someoneElseFocused = activeSection !== null && !isFocused;

      let targetX = 0;
      let targetY = 0;
      let targetRot = 0;
      let targetBlur = 0;
      let targetOpacity = 1;
      let targetScale = 1;
      let targetGlowAlpha = 0;

      if (prefersReducedMotion) {
        targetBlur = isFocused ? 0 : (someoneElseFocused ? cfg.blurMax : cfg.blurMin);
        targetOpacity = isFocused ? 1 : (someoneElseFocused ? 0.24 : 0.62);
        targetScale = isFocused ? 1.03 : 1.0;
        targetGlowAlpha = isFocused ? cfg.glowAlpha : 0;
      } else if (isFocused) {
        targetX = 0;
        targetY = 0;
        targetRot = 0;
        targetBlur = 0;
        targetOpacity = 1.0;
        targetScale = 1.045;
        targetGlowAlpha = cfg.glowAlpha;
      } else if (someoneElseFocused) {
        const sp = cfg.driftSpeed * 0.65;
        targetX = Math.sin(t * sp * o.freqX + o.phaseX) * (cfg.driftRadius * 0.6);
        targetY = Math.cos(t * sp * o.freqY + o.phaseY) * (cfg.driftRadius * 0.6);
        targetRot = Math.sin(t * sp * o.freqR + o.phaseR) * (cfg.driftRotate * 0.5);
        targetBlur = cfg.blurMax + 1.4;
        targetOpacity = 0.22;
        targetScale = 0.97;
        targetGlowAlpha = 0;
      } else {
        const sp = cfg.driftSpeed;
        targetX = Math.sin(t * sp * o.freqX + o.phaseX) * cfg.driftRadius;
        targetY = Math.cos(t * sp * o.freqY + o.phaseY) * cfg.driftRadius;
        targetRot = Math.sin(t * sp * o.freqR + o.phaseR) * cfg.driftRotate;

        const wave = 0.5 + 0.5 * Math.sin(t * cfg.blurSpeed * o.freqB + o.phaseB);
        targetBlur = cfg.blurMin + wave * (cfg.blurMax - cfg.blurMin);
        targetOpacity = 0.62 - wave * 0.22;
        targetScale = 1.0;
        targetGlowAlpha = 0;
      }

      o.currX += (targetX - o.currX) * alpha;
      o.currY += (targetY - o.currY) * alpha;
      o.currRot += (targetRot - o.currRot) * alpha;
      o.currBlur += (targetBlur - o.currBlur) * alpha;
      o.currOpacity += (targetOpacity - o.currOpacity) * alpha;
      o.currScale += (targetScale - o.currScale) * alpha;
      o.currGlowAlpha += (targetGlowAlpha - o.currGlowAlpha) * alpha;

      o.floatEl.style.transform = `translate3d(${o.currX.toFixed(2)}px, ${o.currY.toFixed(2)}px, 0) rotate(${o.currRot.toFixed(2)}deg)`;

      const glowAlpha = isPositive ? o.currGlowAlpha * 0.55 : o.currGlowAlpha;
      const blurStr = o.currBlur > 0.02 ? `blur(${o.currBlur.toFixed(2)}px)` : 'blur(0px)';
      const glowStr = (glowAlpha > 0.01 && cfg.glowSize > 0)
        ? ` drop-shadow(0 0 ${cfg.glowSize}px rgba(${glowRgb}, ${glowAlpha.toFixed(3)}))`
        : '';

      o.focusEl.style.filter = blurStr + glowStr;
      o.focusEl.style.opacity = o.currOpacity.toFixed(3);
      o.focusEl.style.transform = `scale(${o.currScale.toFixed(4)})`;
    }

    requestAnimationFrame(animate);
  }

  requestAnimationFrame(animate);
})();
