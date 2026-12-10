// Tactile micro-feedback ("juice"): heart/sparkle particles, haptics, screen flash.
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function vibrate(pattern = 15) {
  if (reducedMotion()) return;
  try { navigator.vibrate?.(pattern); } catch (e) { /* unsupported */ }
}

export function burstHearts(anchor, count = 7, symbols = ['♡', '✦', '♥']) {
  if (reducedMotion()) return;
  let x = window.innerWidth * 0.5;
  let y = window.innerHeight * 0.5;
  if (anchor && typeof anchor.getBoundingClientRect === 'function') {
    const r = anchor.getBoundingClientRect();
    if (r.width || r.height) { x = r.left + r.width / 2; y = r.top + r.height / 2; }
  } else if (anchor && typeof anchor.x === 'number' && typeof anchor.y === 'number') {
    x = anchor.x; y = anchor.y;
  }
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'fx-particle';
    p.textContent = symbols[i % symbols.length];
    const angle = (-Math.PI / 2) + (Math.random() - 0.5) * 1.8;
    const dist = 36 + Math.random() * 58;
    p.style.left = x + 'px';
    p.style.top = y + 'px';
    p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--dy', `${Math.sin(angle) * dist - 14}px`);
    p.style.setProperty('--rot', `${(Math.random() - 0.5) * 44}deg`);
    p.style.animationDelay = `${i * 22}ms`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 820);
  }
}

export function screenFlash(cls = 'good') {
  if (reducedMotion()) return;
  const f = document.createElement('div');
  f.className = 'fx-flash ' + cls;
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 420);
}
