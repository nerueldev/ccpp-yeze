// Original eyelid and mouth drawings registered to each source portrait in pixels.
// The SVG and portrait share the same centered cover crop. Never reuse a pose
// on a different illustration, even if its expression looks similar.
const poses = {
  thinking: [148,182, 67,115, 8, [
    'M27 95 Q38 82 53 92 L54 99 Q42 110 33 104Z M69 78 Q83 65 104 69 L98 82 Q91 91 76 88Z',
    'M29 99 Q40 102 52 95 M74 83 Q87 85 101 74']],
  soft_smile: [146,191, 68,126, 15, [
    'M21 107 Q34 97 47 102 L49 112 Q35 121 27 116Z M68 93 Q81 79 103 83 L96 96 Q85 104 73 101Z',
    'M23 110 Q34 115 47 107 M71 96 Q84 101 99 88']],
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
  puzzled: [[35,93,22,10], [76,75,29,10]],
  surprised: [[37,89,22,10], [78,74,27,10]],
  mischief: [[26,107,23,7], [70,92,26,7]],
  bashful: [[23,107,23,7], [63,93,26,8]],
  frustrated: [[41,106,24,6], [82,87,26,7]],
  tease: [[24,112,23,7], [67,98,28,7]],
  welling: [[29,98,24,9], [72,81,28,10]],
  teary: [[36,102,23,7], [77,86,28,8]],
  wink: [[31,109,26,8]],
};

let inkId = 0;
function lidsFor(expression, fill) {
  return (eyes[expression] || []).map(([x,y,w,h]) => `<g transform="translate(${x} ${y}) rotate(-15) scale(${w/24} ${h/8})">
    <path d="M0 0 Q5 -10 20 -7 Q27 -4 23 4 Q10 14 2 6Z" fill="${fill}"/>
    <path d="M0 1 Q9 7 24 1 Q12 11 2 5Z" fill="#422139"/>
  </g>`).join('');
}

const motion = matchMedia('(prefers-reduced-motion: reduce)');
export function speak(frame, repeat = 1) {
  if (motion.matches || document.hidden) return;
  const mouth = frame.querySelector('.voice');
  if (!mouth || mouth.getAnimations().length) return;
  mouth.animate([{opacity:0}, {opacity:1, offset:.25}, {opacity:.95, offset:.65}, {opacity:0}],
    { duration:repeat === 1 ? 132 : 210, iterations:repeat });
}

export function drawPortrait(frame, expression) {
  frame.querySelector('.portrait-ink')?.remove();
  const pose = poses[expression];
  if (!pose || !Element.prototype.animate) return;
  const [w,h,x,y,width,lids,style] = pose;
  const id = 'lid-tone-' + (++inkId);
  const fill = `url(#${id})`;
  frame.insertAdjacentHTML('beforeend', `<svg class="portrait-ink" aria-hidden="true"
    viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">
    <defs><radialGradient id="${id}" cy="48%" r="57%">
      <stop offset="0" stop-color="#f8d3dd"/>
      <stop offset=".65" stop-color="#eabdcf"/>
      <stop offset="1" stop-color="#dca7bf" stop-opacity=".38"/>
    </radialGradient></defs>
    ${lids ? `<g class="blink">
      <path d="${lids[0]}" fill="${fill}"/>
      <path d="${lids[1]}" fill="none" stroke="#422139" stroke-width="2.9" stroke-linecap="round"/>
    </g>` : eyes[expression] ? `<g class="blink">${lidsFor(expression, fill)}</g>` : ''}
    <g transform="translate(${x} ${y}) rotate(-14) scale(${width/12} 1)" class="voice">
      ${style === 'open' ? `<path d="M-6 0 Q-1 -5 6 0 Q0 7 -6 0" fill="#ffb3bd" fill-opacity=".68"/>` : `
      <path d="M-6 -1 Q0 -3 6 -1 Q5 6 0 6 Q-5 6 -6 -1" fill="#863c55" stroke="#7e4058" stroke-width=".8"/>
      <path d="M-4 3 Q0 0 4 3 Q0 8 -4 3" fill="#ef97a9"/>`}
    </g>
  </svg>`);
}
