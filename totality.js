/*! Totality 0.3.0 | © 2026 CipherLaw | https://www.cipher.law/ | MIT | https://github.com/CipherLaw/totality */
(() => {
  'use strict';
  if (window.totality) return;
  const root = document.documentElement;
  const options = document.currentScript?.dataset || {};
  const prefix = options.key || 'totality';
  const key = prefix + '-theme';
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const manual = value => value === 'dark' || value === 'light';
  let button, channel;
  let resetGesture;

  function read() {
    try {
      const value = sessionStorage.getItem(key);
      if (manual(value)) return value;
    } catch {}
    return 'system';
  }

  let choice = read();
  const theme = () => choice === 'system' ? (dark.matches ? 'dark' : 'light') : choice;
  const get = () => ({ choice, theme: theme() });

  function reflect() {
    root.dataset.theme = theme();
    root.dataset.themeChoice = choice;
    button?.setAttribute('aria-checked', String(theme() === 'dark'));
    resetGesture?.();
  }

  function set(value, fromTab = false) {
    if (!manual(value) && value !== 'system') return;
    choice = value;
    try {
      if (manual(value)) sessionStorage.setItem(key, value);
      else sessionStorage.removeItem(key);
    } catch {}
    if (!fromTab) share();
    reflect();
  }

  function share() {
    // Keep the message format compatible with older tabs on the same channel.
    try { channel?.postMessage({ choice, contrast: null }); } catch {}
  }

  // Apply the first theme synchronously, before the body is parsed.
  reflect();
  dark.addEventListener('change', () => { if (choice === 'system') reflect(); });
  window.addEventListener('pageshow', event => {
    if (event.persisted) { choice = read(); reflect(); }
  });
  if (options.sync === 'tabs') {
    try {
      channel = new BroadcastChannel(prefix + '-sync');
      channel.onmessage = ({ data }) => {
        if (data?.ask === true) {
          if (manual(choice)) share();
        } else if (data?.choice !== choice) set(data?.choice, true);
      };
      if (!manual(choice)) channel.postMessage({ ask: true });
    } catch {}
  }

  window.totality = { get, set: value => set(value) };

  function init() {
    button = document.querySelector('button.totality');
    if (!button) return;
    reflect();
    enable(button);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();

  function enable(button) {
    const sky = document.body;
    const calm = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    const current = () => Number(theme() === 'dark');
    const clamp = n => Math.max(0, Math.min(1, n));
    let scale = 1, p = current(), target = p, frame = 0, gesture, swallow = false;
    const layer = document.createElement('div');
    layer.className = 'sky-shadow';
    layer.setAttribute('aria-hidden', 'true');
    const corona = layer.appendChild(document.createElement('div'));

    function prepare() {
      if (calm.matches) return;
      const rect = button.getBoundingClientRect();
      const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      layer.style.setProperty('--origin', x + 'px ' + y + 'px');
      corona.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + Math.min(1100, 2 * radius) + 'px';
      scale = Math.max(1, 2 * radius / 1100);
      if (!layer.isConnected) {
        layer.style.opacity = '0';
        sky.append(layer);
      }
    }

    // Ease the palette at the two ends and at midnight without slowing the lens.
    const smooth = t => t * t * (3 - 2 * t);

    function paint(value) {
      p = clamp(value);
      button.style.setProperty('--totality-p', p);
      button.style.setProperty('--totality-angle', (p - .5) * 190 + 'deg');
      if (calm.matches) return;
      const blend = smooth(clamp(2 * p));
      const night = smooth(clamp(2 * p - 1));
      const total = Math.sin(Math.PI * p) ** 2;
      // Keep the discrete label for hosts that use it. Colors follow the blend.
      const phase = blend < .5 ? 'day' : 'night';
      if (sky.dataset.sky !== phase) sky.dataset.sky = phase;
      sky.style.setProperty('--totality-blend', blend);
      sky.style.setProperty('--day', (1 - blend) * 100 + '%');
      sky.style.setProperty('--nightfall', night * 100 + '%');
      sky.style.setProperty('--totality', total);
      layer.style.opacity = total;
      corona.style.transform = 'translate(-50%, -50%) scale(' + (scale * (.035 + p * 1.35)) + ')';
      button.style.setProperty('--halo', total ** 3);
    }

    function release() {
      const id = gesture?.id;
      gesture = null;
      if (id != null && button.hasPointerCapture(id)) button.releasePointerCapture(id);
      button.classList.remove('totality-drag');
    }

    resetGesture = reset;
    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      release();
      p = target = current();
      layer.remove();
      delete sky.dataset.sky;
      for (const key of ['--totality', '--totality-blend', '--day', '--nightfall']) sky.style.removeProperty(key);
      for (const key of ['--totality-p', '--totality-angle', '--halo']) button.style.removeProperty(key);
      button.setAttribute('aria-checked', String(!!target));
    }

    // Ease into and out of a tap over the first and last fifth of its duration.
    // The lens and the gold arc travel at constant speed through totality.
    function sweep(t) {
      const ramp = .2;
      if (t < ramp) return t * t / (2 * ramp * (1 - ramp));
      if (t > 1 - ramp) return 1 - (1 - t) ** 2 / (2 * ramp * (1 - ramp));
      return (t - ramp / 2) / (1 - ramp);
    }

    function animate(to, tap) {
      cancelAnimationFrame(frame);
      target = to;
      const from = p;
      // Only a tap or an actual change of side overrides the device preference.
      const commit = () => {
        if (tap || to !== current()) set(to ? 'dark' : 'light');
        else reset();
      };
      if (calm.matches || document.hidden || from === to) return commit();
      prepare();
      button.setAttribute('aria-checked', String(!!to));
      const start = performance.now();
      const ms = tap ? 350 + 1000 * Math.abs(from - to) : 140 + 320 * Math.abs(from - to);
      function tick(now) {
        const t = clamp((now - start) / ms);
        if (t === 1) return commit();
        const f = tap ? sweep(t) : 1 - (1 - t) ** 3;
        paint(from + (to - from) * f);
        frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }

    button.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0 || gesture) return;
      swallow = false;
      if (!frame) p = target = current();
      const rect = button.getBoundingClientRect();
      const travel = rect.width * .48;
      const center = rect.left + rect.width / 2;
      const offset = Math.max(-.17, Math.min(.17, .5 + (e.clientX - center) / travel - p));
      gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, center, travel, offset };
      button.setPointerCapture(e.pointerId);
    });

    button.addEventListener('pointermove', e => {
      const d = gesture;
      if (!d || d.id !== e.pointerId) return;
      if (!d.active) {
        const dx = Math.abs(e.clientX - d.x);
        if (dx < 4 || dx < Math.abs(e.clientY - d.y)) return;
        d.active = swallow = true;
        cancelAnimationFrame(frame);
        target = current();
        prepare();
        button.classList.add('totality-drag');
      }
      // Ease out the grip offset toward the center without snapping to it.
      const distance = (e.clientX - d.center) / d.travel;
      d.position = clamp(.5 + distance - d.offset * Math.min(1, (2 * distance) ** 2));
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => paint(d.position));
    });

    button.addEventListener('pointerup', e => {
      const d = gesture;
      if (!d || d.id !== e.pointerId) return;
      release();
      if (!d.active) return;
      cancelAnimationFrame(frame);
      paint(d.position);
      animate(p === .5 ? current() : Number(p > .5), false);
    });

    button.addEventListener('click', e => {
      if (swallow && e.detail) { swallow = false; return; }
      if (!frame) p = target = current();
      animate(1 - target, true);
    });

    function abort() {
      if (gesture) { swallow = true; reset(); }
    }
    button.addEventListener('pointercancel', abort);
    button.addEventListener('lostpointercapture', abort);
    window.addEventListener('blur', abort);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') abort(); });
    function settle() {
      if (!gesture && frame && target !== current()) set(target ? 'dark' : 'light');
      else reset();
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) settle(); });
    window.addEventListener('pagehide', settle);
    calm.addEventListener('change', settle);
  }
})();
