// Original eyelid and mouth drawings registered to each source portrait in pixels.
// The SVG and portrait share the same centered cover crop. Never reuse a pose
// on a different illustration, even if its expression looks similar.
const poses = {
  thinking: [148,182, 67,115, 8],
  soft_smile: [146,191, 68,126, 16],
  neutral: [147,191, 72,129, 10],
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
  excited: [146,192, 67,117],
  laugh: [147,192, 77,127],
  lovestruck: [147,192, 75,130],
  mischief: [147,176, 72,125],
  panic: [148,164, 74,108],
  shocked: [146,171, 76,110],
  sleepy: [147,176, 74,117],
  surprised: [147,171, 79,109],
  triumph: [147,176, 68,112],
  crying: [147,164, 76,126, 15],
  dozing: [146,176, 75,118, 7],
};

// Each eye has its own corners and upper/lower curve depths in image pixels.
// Use a tapered mask so the lid ends at the lash instead of covering the bangs.
const eyes = {
  neutral:    [[26,109,53,105,8,8],[73,96,106,88,8,9]],
  thinking:   [[28,99,53,92,8,8],[70,82,104,72,9,11]],
  blank:      [[27,94,52,89,7,9],[73,78,102,73,8,10]],
  confused:   [[31,92,56,87,12,12],[76,72,107,65,11,11]],
  determined: [[29,105,53,108,6,7],[75,96,103,89,6,8]],
  pout:       [[30,98,54,94,6,7],[74,80,102,73,7,10]],
  surprised:  [[36,91,59,87,11,10],[79,74,108,67,11,12]],
  mischief:   [[23,103,49,105,5,7],[70,98,101,83,4,6]],
  bashful:    [[23,105,46,105,5,7],[63,95,94,85,6,8]],
  frustrated: [[39,104,63,103,5,6],[82,91,108,82,6,8]],
  tease:      [[22,109,46,109,6,7],[65,100,97,91,6,9]],
};

function eyeFrames(expression) {
  return [false, true].map(closed => {
    let mask = '', lash = '';
    for (const [x,y,r,t,up,down] of eyes[expression]) {
      const mid = (x+r)/2, base = (y+t)/2;
      const bottom = base + (closed ? down*1.44 : -.3);
      const line = base + (closed ? down*1.1 : -up*.48);
      mask += `M${x} ${y} Q${mid} ${base-2*up} ${r} ${t} C${r-2} ${bottom+(t-y)*.28} ${x+4} ${bottom+(y-t)*.28} ${x} ${y}Z`;
      lash += `M${x} ${y} Q${mid} ${line-1.5} ${r} ${t} Q${mid} ${line+2} ${x} ${y}Z`;
    }
    return [mask,lash];
  });
}

// Mouth-local coordinates after undoing the portrait tilt. Each path follows
// the lower edge only, leaving teeth, highlights and mouth corners untouched.
const lowerLips = {
  excited:   ['M-12 -4 Q0 9 13 -4 L14 8 H-14 Z', '#f1d2e3'],
  laugh:     ['M-10 -3 Q0 8 11 -4 L12 7 H-12 Z', '#f5d6e7'],
  lovestruck:['M-9 -3 Q1 6 10 -4 L11 6 H-11 Z', '#f6d7e7'],
  mischief:  ['M-8 -3 Q2 3 9 -5 L10 4 H-10 Z', '#f5d4e6'],
  panic:     ['M-18 -3 Q-16 3 -8 1 Q0 -1 9 2 Q15 3 16 -3 L16 9 H-19 Z', '#f2d5e6'],
  shocked:   ['M-9 -2 Q0 4 9 -2 L10 5 H-10 Z', '#f5d6e6'],
  sleepy:    ['M-5 -2 Q-1 5 8 -2 L9 6 H-6 Z', '#f5d6e6'],
  surprised: ['M-6 -2 Q0 3 6 -2 L7 4 H-7 Z', '#f5d6e6'],
  triumph:   ['M-10 -3 Q1 8 11 -3 L12 7 H-12 Z', '#f4d3e4'],
};

function lowerLip(expression, id) {
  const [path, tone] = lowerLips[expression];
  const edge = path.split(' L')[0];
  return `<path d="${path}" fill="${tone}" filter="url(#${id}-soft)"/>
    <path d="${edge}" stroke="#b76281" stroke-opacity=".48" stroke-width=".65" fill="none"/>`;
}

function closedMouth(expression, id) {
  const tense = ['puzzled','confused','thinking','blank','pout','sulk','frustrated','angry','teary','welling','neutral','shocked','determined','focus','dozing'].includes(expression);
  // Keep the painted corners visible. Only articulate the centre of the lip.
  const line = expression === 'crying' ? 'M-5 .3 Q-3 -1 -2 -.5 Q0 0 2 -1 Q4 -1.6 5 .2 Q2 1.4 0 1 Q-3 1.5 -5 .3'
    : tense ? 'M-5 .3 Q-3 -1.6 .3 -1.4 Q4 -1.1 5 .3 Q3 1.4 0 1.5 Q-3 1.6 -5 .3'
    : 'M-5.7 -.5 Q-1 .3 5.7 -.8 Q3.3 2.6 -.5 2.6 Q-4 2.4 -5.7 -.5';
  return `<path d="${line}" fill="url(#${id}-lip)" stroke="#944f68" stroke-width=".38" stroke-linejoin="round"/>`;
}

// Keep one clock across pose changes on the same character.
const blinkClocks = new WeakMap();
function blinkStyle(frame) {
  const now = performance.now();
  if (!blinkClocks.has(frame)) blinkClocks.set(frame, {start:now, period:13 + Math.random()*2});
  const {start, period} = blinkClocks.get(frame);
  return `--blink-time:${period}s;--blink-delay:${(start-now) % (period*1000)}ms`;
}

let inkId = 0;
// Each drawing covers the old lash first. Only the half frame exposes the lower iris.
const detailed = {
  ...Object.fromEntries(Object.keys(eyes).map(key => [key, eyeFrames(key)])),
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
  // Keep the two eyes in separate gradient spaces. A shared bounding box
  // puts both outer corners in shadow and leaves a bright band at the nose.
  return detailed[expression].map(([mask, lash], i) => {
    const lashes = lash.trim().split(/(?=M)/);
    const parts = mask.trim().split(/(?=M)/).map((shape, side) => {
      const outline = lashes[side];
      const [x,y,r,t] = eyes[expression]?.[side] ?? (expression === 'soft_smile'
        ? [20,110,102,88] : [34,94,108,70]);
      const corner = side ? [r,t] : [x,y];
      return `<path d="${shape}" fill="${fill}" stroke="#edc1d2" stroke-width="2.2" filter="url(#${id}-soft)"/>
        <g filter="url(#${id}-ink)">
          <path d="${outline}" transform="translate(0 -2.6)" opacity=".18" fill="#8a4961"/>
          <path d="${outline}" transform="translate(0 .9)" opacity=".42" fill="#ab607c"/>
          <path d="${outline}" fill="#492b47" stroke="#41233e" stroke-width=".32" stroke-linejoin="round"/>
          <path transform="translate(${corner.join(' ')}) scale(${side ? 1 : -1} 1) rotate(${side ? -25 : 8})"
            d="M-5 1 Q-1 .5 1 -1 Q0 1 -3 1.4 M-3 1 Q-.5 1 2 0 Q0 2 -3 1.8" fill="#40213e"/>
        </g>`;
    });
    return `<g class="${i ? 'closed' : 'half'}">${parts.join('')}</g>`;
  }).join('');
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

// Keep Korean close vowels smaller than open vowels. This is text timing,
// not audio playback, so skip missed syllables after a slow frame.
function aperture(letter) {
  const code = letter.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return /[iu]/i.test(letter) ? .56 : .86;
  const vowel = Math.floor(code / 28) % 21;
  if ([13,17,18,19,20].includes(vowel)) return .57;
  return [0,2,4,6,9,14].includes(vowel) ? 1 : .76;
}

export function restMouth(frame) {
  const mouth = frame.querySelector('.voice');
  if (!mouth || !mouth.getAnimations().length) return;
  const {opacity, transform} = getComputedStyle(mouth);
  mouth.getAnimations().forEach(a => a.cancel());
  if (!motion.matches && !document.hidden && +opacity > .05) {
    mouth.animate([{opacity,transform}, {opacity:0,transform:mouth.classList.contains('open-mouth') ? 'translateY(3px)' : 'scaleY(.3)'}],
      {duration:56,easing:'ease-out'});
  }
}

export function speak(frame, repeat = 1, letters = '') {
  if (motion.matches || document.hidden) return;
  const mouth = frame.querySelector('.voice');
  if (!mouth || mouth.getAnimations().length) return;
  // Consecutive lines may reuse the portrait after reduced motion was disabled.
  mouth.closest('.portrait-ink').classList.remove('still-ink');
  const open = mouth.classList.contains('open-mouth');
  const pose = (amount, opacity) => open
    ? {opacity:amount*.76, transform:`translateY(${(1-amount)*2.4}px)`}
    : {opacity, transform:`scale(${.87 + amount*.13}, ${.25 + amount*.75})`};
  // Animate a short phrase as one envelope. Keep the lip partly open between
  // beats so the source mouth doesn't flash through at every syllable.
  const beats = letters ? Array.from(letters, aperture) : [1,.58,.82,.66].slice(0, repeat);
  const frames = [pose(0, 0)];
  let duration = 0;
  for (const [i, peak] of beats.entries()) {
    const length = 128 + peak*54 + (i%2 ? 12 : 0);
    frames.push({...pose(peak, .95), at:duration+length*.34});
    duration += length;
    if (i+1 < beats.length) frames.push({...pose(.23, .69), at:duration-18});
  }
  frames.push({...pose(0, 0), at:duration});
  mouth.animate(frames.map(({at = 0, ...frame}) => ({
    ...frame, offset:at/duration, easing:'ease-in-out'
  })), {duration});
}

export function drawPortrait(frame, expression) {
  frame.querySelector('.portrait-ink')?.remove();
  const pose = poses[expression];
  if (!pose || !Element.prototype.animate) return;
  const [w,h,x,y,width] = pose;
  const open = !!lowerLips[expression];
  const id = 'lid-tone-' + (++inkId);
  const fill = `url(#${id})`;
  frame.insertAdjacentHTML('beforeend', `<svg class="portrait-ink${motion.matches ? ' still-ink' : ''}" style="${blinkStyle(frame)}" aria-hidden="true"
    viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">
    <defs><linearGradient id="${id}" x2=".2" y2="1">
      <stop offset="0" stop-color="#d99eb6"/>
      <stop offset=".48" stop-color="#efc2d4"/>
      <stop offset="1" stop-color="#f5d2e1"/>
    </linearGradient>
    <linearGradient id="${id}-lip" x2="0" y2="1">
      <stop stop-color="#78384f"/><stop offset=".52" stop-color="#ad5770"/><stop offset="1" stop-color="#ef9cac"/>
    </linearGradient>
    <filter id="${id}-ink" x="-20%" y="-50%" width="140%" height="200%">
      <feGaussianBlur stdDeviation=".36"/>
    </filter>
    <filter id="${id}-soft" x="-10%" y="-30%" width="120%" height="160%">
      <feGaussianBlur stdDeviation="1.05"/>
    </filter></defs>
    ${detailed[expression] ? `<g class="blink detailed">${blinkFrames(expression, fill, id)}</g>` : ''}
    <g transform="translate(${x} ${y}) rotate(-14) scale(${open ? 1 : width/12} 1)">
    <g class="voice${open ? ' open-mouth' : ''}">
      ${open ? lowerLip(expression, id) : closedMouth(expression, id)}
    </g></g>
  </svg>`);
}
