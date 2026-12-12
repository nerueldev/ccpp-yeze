// Original eyelid and mouth drawings registered to each source portrait in pixels.
// The SVG and portrait share the same centered cover crop. Never reuse a pose
// on a different illustration, even if its expression looks similar.
const poses = {
  thinking: [149,182, 67,115, 8, [
    'M27 95 Q38 82 53 92 L54 99 Q42 110 33 104Z M69 78 Q83 65 104 69 L98 82 Q91 91 76 88Z',
    'M29 99 Q40 102 52 95 M74 83 Q87 85 101 74']],
  soft_smile: [146,191, 68,126, 15, [
    'M21 107 Q34 97 47 102 L49 112 Q35 121 27 116Z M68 93 Q81 79 103 83 L96 96 Q85 104 73 101Z',
    'M23 110 Q34 115 47 107 M71 96 Q84 101 99 88']],
  neutral: [147,191, 72,129, 10, [
    'M26 105 Q36 96 51 101 L54 111 Q41 121 32 115Z M72 94 Q87 80 107 85 L99 98 Q86 105 77 101Z',
    'M29 109 Q40 114 51 106 M76 97 Q90 101 103 90']],
  determined: [146,182, 72,128, 11],
  focus: [150,182, 66,132, 9],
};

export function drawPortrait(frame, expression) {
  frame.querySelector('.portrait-ink')?.remove();
  const pose = poses[expression];
  if (!pose || !Element.prototype.animate) return;
  const [w,h,x,y,width,lids] = pose;
  frame.insertAdjacentHTML('beforeend', `<svg class="portrait-ink" aria-hidden="true"
    viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">
    ${lids ? `<g class="blink">
      <path d="${lids[0]}" fill="#f2c7d6"/>
      <path d="${lids[1]}" fill="none" stroke="#422139" stroke-width="2.9" stroke-linecap="round"/>
    </g>` : ''}
    <g transform="translate(${x} ${y}) rotate(-14) scale(${width/12} 1)" class="voice">
      <path d="M-6 -1 Q0 -3 6 -1 Q5 6 0 6 Q-5 6 -6 -1" fill="#863c55" stroke="#7e4058" stroke-width=".8"/>
      <path d="M-4 3 Q0 0 4 3 Q0 8 -4 3" fill="#ef97a9"/>
    </g>
  </svg>`);
}
