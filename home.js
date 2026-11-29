// Mossbie and the butterfly: plays once, rests on today's picture. A tap plays it again,
// or stops it while it plays. He blinks a few times after the first play, then stays still.
(() => {
  const art = document.querySelector('.home .art');
  // Reduced motion is checked again whenever it changes, not only at load.
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  if (!art || calm.matches) return;
  const box = art.querySelector('.mossbie');
  const fly = art.querySelector('.fly');
  const wings = fly.querySelector('img');
  // The faces sit over the picture, whose own face is "base". One that fails
  // to load is never shown, so there is no broken-picture box.
  const overlays = {};
  const loaded = Promise.all(['right', 'up', 'upleft', 'eep', 'brave', 'happy'].map(n => {
    const i = new Image(493, 425);
    i.className = 'face';
    i.alt = '';
    i.src = `face-${n}.webp`;
    return i.decode().then(() => { i.hidden = true; box.append(i); overlays[n] = i; }, () => {});
  }));
  let shown = 'base';
  const show = n => {
    if (n === shown) return;
    if (overlays[shown]) overlays[shown].hidden = true;
    if (overlays[n]) overlays[n].hidden = false;
    shown = n;
  };

  // Butterfly path: [seconds, x, y, tilt] with x, y as fractions of Mossbie's picture.
  // null x means "its own resting spot".
  const path = [
    [0.0, null, null, 18], [1.0, 0.80, 0.01, -6], [1.9, 0.52, -0.02, -14], [2.8, 0.14, 0.04, -24],
    [3.7, 0.12, 0.30, 10], [4.3, 0.26, 0.36, 16], [5.0, 0.20, 0.10, -8], [5.9, 0.33, -0.045, 4],
    [8.0, 0.33, -0.045, 4], [8.8, 0.55, -0.03, 20], [10.0, null, null, 18],
  ];
  const faces = [[0, 'base'], [1.7, 'up'], [2.5, 'upleft'], [3.9, 'eep'], [5.6, 'upleft'], [6.2, 'brave'], [7.0, 'happy'], [8.5, 'upleft'], [9.2, 'up'], [9.7, 'base']];
  const END = 10.0;
  let start = null, frame = 0, rest = null, playing = false;

  const measure = () => {
    fly.style.transform = '';
    const a = box.getBoundingClientRect(), f = fly.getBoundingClientRect();
    rest = { x: (f.left + f.width / 2 - a.left) / a.width, y: (f.top + f.height / 2 - a.top) / a.height, w: a.width, h: a.height };
  };
  const spline = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  const at = (s) => {
    let i = 0;
    while (i < path.length - 2 && s >= path[i + 1][0]) i++;
    const t = Math.min(1, Math.max(0, (s - path[i][0]) / (path[i + 1][0] - path[i][0])));
    const e = t * t * (3 - 2 * t);
    const p = k => { const q = path[Math.min(path.length - 1, Math.max(0, k))]; return { x: q[1] ?? rest.x, y: q[2] ?? rest.y, r: q[3] }; };
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    const still = b.x === c.x && b.y === c.y;
    return {
      x: still ? b.x : spline(a.x, b.x, c.x, d.x, e), y: still ? b.y : spline(a.y, b.y, c.y, d.y, e),
      r: b.r + (c.r - b.r) * e, still,
    };
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    playing = false;
    start = null;
    fly.style.transform = '';
    wings.style.transform = '';
    box.classList.remove('eep');
    show('base');
  };
  const tick = (now) => {
    start ??= now;
    const s = (now - start) / 1000;
    if (s >= END) { stop(); return; }
    const p = at(s);
    const bob = p.still ? 0 : Math.sin(s * 11) * 0.012;
    fly.style.transform = `translate(${(p.x - rest.x) * rest.w}px, ${(p.y + bob - rest.y) * rest.h}px) rotate(${p.r}deg)`;
    // Quick wingbeats in the air, slow ones while it sits on him.
    const beat = p.still ? 0.72 + 0.28 * Math.cos(s * 4) : 0.45 + 0.55 * Math.abs(Math.cos(s * 13));
    wings.style.transform = `scaleX(${beat})`;
    show(faces.filter(f => f[0] <= s).pop()[1]);
    box.classList.toggle('eep', s > 3.9 && s < 5.2);
    frame = requestAnimationFrame(tick);
  };
  const play = () => { stop(); if (calm.matches) return; measure(); playing = true; frame = requestAnimationFrame(tick); };
  // The first play waits a moment; a tap before then counts as the visitor's choice.
  let autoplay = 0, chosen = false;
  const toggle = () => { chosen = true; clearTimeout(autoplay); if (playing) stop(); else play(); };

  // A few blinks while he rests, then none (motion that never ends is tiring).
  let blinks = 3;
  const blink = () => setTimeout(() => {
    if (start === null && shown === 'base' && !document.hidden && !calm.matches) {
      blinks--;
      show('eep');
      setTimeout(() => { if (start === null) show('base'); }, 140);
    }
    if (blinks > 0) blink();
  }, 3500 + Math.random() * 3000);

  art.classList.add('live');
  art.setAttribute('role', 'button');
  art.setAttribute('tabindex', '0');
  art.setAttribute('aria-label', 'Mossbie, a round mossy troll in a red scarf, watching a small butterfly. Tap to play or stop the animation.');
  art.addEventListener('click', toggle);
  art.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  // (Only a width change moves things; phones also "resize" while scrolling.)
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; if (playing) stop(); } });
  calm.addEventListener('change', () => { if (calm.matches) { clearTimeout(autoplay); stop(); } });
  loaded.then(() => { if (!chosen) autoplay = setTimeout(play, 700); blink(); });
})();
