// Original eyelid and mouth drawings registered to each source portrait in pixels.
// The SVG and portrait share the same centered cover crop. Never reuse a pose
// on a different illustration, even if its expression looks similar.
const poses = {
  thinking: [148,182, 67,115, 8, [
    'M27 95 Q38 82 53 92 L54 99 Q42 110 33 104Z M69 78 Q83 65 104 69 L98 82 Q91 91 76 88Z',
    'M29 99 Q40 102 52 95 M74 83 Q87 85 101 74']],
  soft_smile: [146,191, 68,126, 16],
  neutral: [147,191, 72,129, 10, [
    'M26 105 Q36 96 51 101 L54 111 Q41 121 32 115Z M72 94 Q87 80 107 85 L99 98 Q86 105 77 101Z',
    'M29 109 Q40 114 51 106 M76 97 Q90 101 103 90']],
  determined: [147,182, 72,128, 11],
  focus: [151,182, 66,131, 9],
  angry: [146,164, 72,126, 12],
  bashful: [146,182, 64,126, 9],
  blank: [151,176, 70,111, 7],
  confused: [148,171, 73,104, 8],
  frustrated: [147,164, 84,121, 9],
  pout: [147,171, 72,114, 8],
  proud: [147,182, 67,99, 12],
  puzzled: [151,171, 75,108, 8],
  relieved: [148,176, 70,98, 12],
  shy: [147,182, 70,127, 10],
  smug: [147,191, 62,112, 13],
  sulk: [147,171, 75,128, 7],
  teary: [151,164, 78,120, 9],
  tease: [147,191, 65,132, 12],
  welling: [147,164, 71,113, 9],
  wink: [147,192, 76,131, 12],
  // On open mouths, articulate the lower lip within the existing outline.
  excited: [146,192, 67,117, 19, null, 'open'],
  laugh: [147,192, 77,127, 18, null, 'open'],
  lovestruck: [147,192, 75,130, 15, null, 'open'],
  mischief: [147,176, 72,125, 13, null, 'open'],
  panic: [148,164, 74,108, 24, null, 'open'],
  shocked: [146,171, 76,110, 12, null, 'open'],
  sleepy: [147,176, 74,117, 11, null, 'open'],
  surprised: [147,171, 79,109, 10, null, 'open'],
  triumph: [147,176, 68,112, 17, null, 'open'],
  crying: [147,164, 76,126, 11, null, 'open'],
  dozing: [146,176, 75,118, 7],
};

// Individual eye corners and tilt, measured on the uncropped portraits.
// Leave stylized eyes, tears, glasses and closed eyes as drawn.
const eyes = {
  blank: [[28,93,25,8], [73,80,29,9]],
  confused: [[33,90,22,10], [74,73,28,11]],
  determined: [[30,106,23,6], [75,95,26,7]],
  pout: [[30,98,24,7], [73,81,29,8]],
  surprised: [[37,89,22,10], [78,74,27,10]],
  mischief: [[26,107,23,7], [70,92,26,7]],
  bashful: [[23,107,23,7], [63,93,26,8]],
  frustrated: [[41,106,24,6], [82,87,26,7]],
  tease: [[24,112,23,7], [67,98,28,7]],
};

let inkId = 0;
function lidsFor(expression, fill) {
  return (eyes[expression] || []).map(([x,y,w,h]) => `<g transform="translate(${x} ${y}) rotate(-15) scale(${w/24} ${h/8})">
    <path d="M0 0 Q5 -10 20 -7 Q27 -4 23 4 Q10 14 2 6Z" fill="${fill}"/>
    <path d="M0 1 Q9 7 24 1 Q12 11 2 5Z" fill="#422139"/>
  </g>`).join('');
}

// Each drawing covers the old lash first. Only the half frame exposes the lower iris.
const detailed = {
  soft_smile: [
    ['M20 111 Q25 100 42 101 L48 104 L47 108 Q33 107 24 114 Z M68 94 Q76 81 97 83 L105 85 L96 91 Q81 91 73 96 Z',
     'M20 110 Q30 106 47 107 Q37 106 25 113 Z M70 95 Q86 91 102 87 L96 91 Q87 93 70 95 Z'],
    ['M20 111 Q25 100 42 101 L48 104 L48 111 Q32 120 24 115 Z M68 94 Q76 81 97 83 L105 85 L96 96 Q81 101 73 99 Z',
     'M20 110 Q34 116 47 108 Q35 118 24 114 Z M70 96 Q85 98 101 89 L96 94 Q84 100 70 96 Z']
  ],
  puzzled: [
    ['M34 96 Q37 81 53 82 L59 86 L58 91 Q46 88 38 97 Z M75 75 Q84 58 107 65 L111 67 L101 73 Q87 70 78 78 Z',
     'M34 94 Q44 87 58 90 Q47 89 38 97 Z M76 78 Q87 68 108 69 L102 73 Q89 71 76 78 Z'],
    ['M34 96 Q37 81 53 82 L59 86 L58 96 Q44 105 38 99 Z M75 75 Q84 58 107 65 L111 67 L102 79 Q87 86 79 83 Z',
     'M34 94 Q46 100 58 93 Q47 103 38 98 Z M77 79 Q91 81 107 71 L102 77 Q89 84 77 79 Z']
  ]
};

function blinkFrames(expression, fill, id) {
  return detailed[expression].map(([mask, lash], i) => `<g class="${i ? 'closed' : 'half'}">
    <path d="${mask}" fill="${fill}" stroke="#efc1cf" stroke-width="1.7" filter="url(#${id}-soft)"/>
    <path d="${lash}" fill="#452239" stroke="#452239" stroke-width=".55" stroke-linejoin="round"/>
  </g>`).join('');
}

const motion = matchMedia('(prefers-reduced-motion: reduce)');
function stopVoices() {
  document.querySelectorAll('.portrait-ink .voice').forEach(el => el.getAnimations().forEach(a => a.cancel()));
}
motion.addEventListener('change', () => {
  if (!motion.matches) return;
  stopVoices();
  document.querySelectorAll('.portrait-ink').forEach(el => el.classList.add('still-ink'));
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stopVoices(); });

export function speak(frame, repeat = 1) {
  if (motion.matches || document.hidden) return;
  const mouth = frame.querySelector('.voice');
  if (!mouth || mouth.getAnimations().length) return;
  // Consecutive lines may reuse the portrait after reduced motion was disabled.
  mouth.closest('.portrait-ink').classList.remove('still-ink');
  const open = mouth.classList.contains('open-mouth');
  const frames = [{opacity:0, transform:'scaleY(.28)'}];
  for (let i = 0; i < repeat; i++) {
    const height = i % 2 ? .68 : 1;
    frames.push({opacity:open ? .55 : 1, transform:`scaleY(${height})`, offset:(i+.34)/repeat},
      {opacity:open ? .3 : .95, transform:'scaleY(.58)', offset:(i+.72)/repeat});
    if (i+1 < repeat) frames.push({opacity:.65, transform:'scaleY(.32)', offset:(i+1)/repeat});
  }
  frames.push(frames[0]);
  mouth.animate(frames, {duration:repeat === 1 ? 158 : 193*repeat, easing:'linear'});
}

export function drawPortrait(frame, expression) {
  frame.querySelector('.portrait-ink')?.remove();
  const pose = poses[expression];
  if (!pose || !Element.prototype.animate) return;
  const [w,h,x,y,width,lids,style] = pose;
  const id = 'lid-tone-' + (++inkId);
  const fill = `url(#${id})`;
  frame.insertAdjacentHTML('beforeend', `<svg class="portrait-ink${motion.matches ? ' still-ink' : ''}" style="--blink-time:${4.6+Math.random()*1.45}s" aria-hidden="true"
    viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">
    <defs><radialGradient id="${id}" cy="54%" r="52%">
      <stop offset="0" stop-color="#ffdae1"/>
      <stop offset=".65" stop-color="#eabdcf"/>
      <stop offset="1" stop-color="#daa7bd"/>
    </radialGradient>
    <filter id="${id}-soft" x="-10%" y="-30%" width="120%" height="160%">
      <feGaussianBlur stdDeviation=".85"/>
    </filter></defs>
    ${detailed[expression] ? `<g class="blink detailed">${blinkFrames(expression, fill, id)}</g>` : lids ? `<g class="blink">
      <path d="${lids[0]}" fill="${fill}"/>
      <path d="${lids[1]}" fill="none" stroke="#422139" stroke-width="2.9" stroke-linecap="round"/>
    </g>` : eyes[expression] ? `<g class="blink">${lidsFor(expression, fill)}</g>` : ''}
    <g transform="translate(${x} ${y}) rotate(-14) scale(${width/12} 1)">
    <g class="voice${style === 'open' ? ' open-mouth' : ''}">
      ${style === 'open' ? `<path d="M-6 0 Q-1 -5 6 0 Q0 7 -6 0" fill="#ffb3bd" fill-opacity=".68"/>` : expression === 'puzzled' ?
        `<path d="M-6 0 Q-4 -4 4 -1 Q7 2 2 3 Q-5 4 -6 0" fill="#924c65"/>` : `
      <path d="M-6 -1 Q0 0 6 -1 Q4 4 0 4 Q-4 4 -6 -1" fill="#863c55" stroke="#7e4058" stroke-width=".8"/>
      <path d="M-3 3 Q0 1 3 3 Q0 5 -3 3" fill="#ef97a9"/>`}
    </g></g>
  </svg>`);
}
