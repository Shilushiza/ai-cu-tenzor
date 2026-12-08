'use strict';
(() => {
  const el = document.getElementById('boilers3d');
  if (!el || !window.DATA || !window.Boilers3D) return;
  const hour = 200;
  try {
    const scene = window.Boilers3D.mount(el, window.DATA.units, unit => scene.select(unit));
    scene.set(new Set(window.DATA.events.filter(e => hour >= e.start && hour < e.end).map(e => e.unit)));
  } catch (e) { el.parentElement.hidden = true; }
})();
