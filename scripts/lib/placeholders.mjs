// Simple line-art placeholder per topic (16:8 SVG). Each topic id gets its own motif;
// unknown ids fall back to a dot grid.

const W = 1600;
const H = 800;
const LINE = '#343842';
const ACCENT = '#C6F432';

const wrap = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden="true">` +
  `<rect width="${W}" height="${H}" fill="#1A1D23"/>` +
  `<g fill="none" stroke="${LINE}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>\n`;

const acc = (d, extra = '') => `<path d="${d}" stroke="${ACCENT}" stroke-opacity="0.7" ${extra}/>`;

const motifs = {
  // candlesticks and a trend line
  macro() {
    let s = '';
    const bars = [[300, 400, 540], [400, 330, 500], [500, 360, 480], [600, 280, 440], [700, 300, 400], [800, 220, 390], [900, 250, 360], [1000, 180, 330], [1100, 200, 300], [1200, 140, 280], [1300, 160, 250]];
    for (const [x, top, bot] of bars) s += `<path d="M${x} ${top - 50}V${bot + 50}"/><rect x="${x - 22}" y="${top}" width="44" height="${bot - top}" rx="4"/>`;
    return s + acc('M260 560C420 520 520 470 640 430S860 380 960 330 1200 220 1340 190', 'stroke-width="5"');
  },
  // classical building: pediment and columns
  reg() {
    let s = `<path d="M420 300L800 140L1180 300Z"/><path d="M400 320H1200M400 340H1200"/><path d="M400 640H1200M380 680H1220"/>`;
    for (let i = 0; i < 6; i++) s += `<path d="M${470 + i * 132} 360V620"/><path d="M${470 + i * 132 - 22} 360H${470 + i * 132 + 22}M${470 + i * 132 - 22} 620H${470 + i * 132 + 22}"/>`;
    return s + acc('M720 260L800 220L880 260', 'stroke-width="5"');
  },
  // chip with pins
  aicorp() {
    let s = `<rect x="580" y="240" width="440" height="320" rx="24"/><rect x="680" y="330" width="240" height="140" rx="12"/>`;
    for (let i = 0; i < 5; i++) {
      const o = 640 + i * 80;
      s += `<path d="M${o} 240V180M${o} 560V620"/>`;
    }
    for (let i = 0; i < 4; i++) {
      const o = 290 + i * 80;
      s += `<path d="M580 ${o + 20}H520M1020 ${o + 20}H1080"/>`;
    }
    return s + acc('M720 400H800L840 360L880 440L920 400', 'stroke-width="5"');
  },
  // network graph
  aiprax() {
    const n = [[400, 560], [620, 300], [800, 480], [1000, 260], [1200, 520], [800, 180], [1000, 600]];
    const e = [[0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [5, 3], [2, 6], [6, 4]];
    let s = e.map(([a, b]) => `<path d="M${n[a][0]} ${n[a][1]}L${n[b][0]} ${n[b][1]}"/>`).join('');
    s += n.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="22" fill="#1A1D23"/>`).join('');
    return s + acc('M620 300L800 480L1000 260', 'stroke-width="5"') + `<circle cx="800" cy="480" r="22" fill="#1A1D23" stroke="${ACCENT}" stroke-opacity="0.7" stroke-width="5"/>`;
  },
  // topographic contour lines
  ua() {
    let s = '';
    for (let i = 0; i < 7; i++) {
      const r = 60 + i * 52;
      s += `<path d="M${800 - r * 1.5} 420C${800 - r} ${420 - r} ${800 + r * 0.4} ${420 - r * 1.1} ${800 + r * 1.2} ${420 - r * 0.3}S${800 + r * 1.4} ${420 + r * 0.7} ${800 + r * 0.2} ${420 + r * 0.9}S${800 - r * 1.6} ${420 + r * 0.5} ${800 - r * 1.5} 420Z"/>`;
    }
    return s + acc('M800 420m-40 0a40 30 0 1 0 80 0a40 30 0 1 0 -80 0', 'stroke-width="5"');
  },
  // globe with meridians
  world() {
    let s = `<circle cx="800" cy="400" r="250"/><ellipse cx="800" cy="400" rx="110" ry="250"/><ellipse cx="800" cy="400" rx="210" ry="250"/><path d="M800 150V650M550 400H1050M580 280H1020M580 520H1020"/>`;
    return s + acc('M560 470C640 420 700 480 780 440S940 330 1040 360', 'stroke-width="5"');
  },
  // orbits around a nucleus
  sci() {
    let s = `<ellipse cx="800" cy="400" rx="330" ry="120"/><ellipse cx="800" cy="400" rx="330" ry="120" transform="rotate(60 800 400)"/><ellipse cx="800" cy="400" rx="330" ry="120" transform="rotate(-60 800 400)"/>`;
    s += `<circle cx="800" cy="400" r="26" fill="#1A1D23"/>`;
    return s + `<circle cx="1130" cy="400" r="14" fill="${ACCENT}" fill-opacity="0.7" stroke="none"/>`;
  },
};

function dotGrid() {
  let s = '';
  for (let x = 200; x <= 1400; x += 100) for (let y = 150; y <= 650; y += 100) s += `<circle cx="${x}" cy="${y}" r="4" fill="${LINE}" stroke="none"/>`;
  return s + acc('M300 550L700 350L1000 450L1300 250', 'stroke-width="5"');
}

export function placeholderSvg(topicId) {
  return wrap((motifs[topicId] || dotGrid)());
}
