// Open pack ice beyond the edge of the station.
export function polarTile() {
  const tile = document.createElement('canvas');
  tile.width = 196;
  tile.height = 156;
  const c = tile.getContext('2d');
  c.fillStyle = '#6eabc5';
  c.fillRect(0, 0, tile.width, tile.height);
  for (const [x, y, size] of [[48, 58, 1], [135, 117, .82], [154, 26, .44], [27, 128, .31]]) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    c.beginPath();
    c.moveTo(-44, 2);
    c.lineTo(-32, -31);
    c.lineTo(14, -38);
    c.lineTo(46, -3);
    c.lineTo(23, 24);
    c.lineTo(-19, 30);
    c.closePath();
    c.fillStyle = '#a4d5e6';
    c.fill();
    c.strokeStyle = '#c9e8ef';
    c.lineWidth = 3;
    c.stroke();
    c.restore();
  }
  return tile;
}

export function paintPolar(c, w, art) {
  const {box, polygon, line, circle, stencil, randomSeed} = art;
  const rand = randomSeed(7081);
  const white = '#f6ffff', ice = '#d7eaf3', ink = '#253e56', red = '#ee5634', gold = '#ffcb59';
  const half = w.roadWidth / 2;
  const runway = w.roadsX[2];

  // Snowdrifts and the overhanging shelf at the coast.
  box(c, '#4995b4', 0, 0, w.width, w.height + 13);
  box(c, '#94c9de', 0, 0, w.width, w.height + 7);
  for (let x = 0; x < w.width - 42; x += 38) {
    box(c, '#71b2ca', x, w.height, 40, 9 + rand() * 22);
    box(c, ice, x, w.height, 40, rand() * 10);
    box(c, white, x, -rand() * 13, 40, 17);
  }
  for (let y = 0; y < w.height - 45; y += 42) {
    const overhang = rand() * 13;
    box(c, white, -overhang, y, 22, 42);
    box(c, ice, w.width - 1, y, 4 + rand() * 11, 42);
  }
  box(c, ice, 0, 0, w.width, w.height);
  for (let i = 0; i < 4600; i++) {
    const x = rand() * w.width, y = rand() * w.height;
    box(c, i % 2 ? '#c9e0ed' : '#e5f3fb', x, y, 5 + rand() * 26, 2 + rand() * 5);
  }

  // Keep intersections free of lane paint. The middle avenue doubles as runway 36.
  for (const [color, pad] of [['#b4d2e6', 13], [white, 9], ['#93b7cb', 3], ['#5b7187', 0]]) {
    for (const x of w.roadsX) box(c, color, x - half - pad, 0, w.roadWidth + 2 * pad, w.height);
    for (const y of w.roadsY) box(c, color, 0, y - half - pad, w.width, w.roadWidth + 2 * pad);
  }
  function lanes(length, junctions, strip = false) {
    let start = 0;
    for (const cross of [...junctions, length + half]) {
      const end = cross - half, span = end - start;
      if (strip) box(c, '#41566d', start, -half, span, w.roadWidth);
      for (const side of [-1, 1]) {
        const edge = (half - 8) * side;
        box(c, '#a3bfce', start, edge, span, 2);
        for (const track of [29, 43]) box(c, '#253b501e', start, side * track, span, 6);
        for (let x = start + 8; x < end; x += 36) {
          box(c, '#314658', x - 2, edge - 2, 9, 6);
          box(c, strip ? '#75fff0' : gold, x, edge, 5, 2);
          box(c, '#d2e4ef', x - 2, side * half - 2, 3 + rand() * 19, 2 + rand() * 5);
        }
        if (strip && span > 120) {
          const x = side === 1 ? start + 12 : end - 38;
          for (let i = -54; i <= 54; i += 12) box(c, ice, x, i - 3, 26, 6);
        }
      }
      if (strip) {
        for (let x = start + 64; x < end - 74; x += 54) box(c, ice, x, -2, 28, 4);
      } else {
        for (let x = start + 7; x < end - 18; x += 36) box(c, '#f7d184', x, -2, 16, 3);
        for (const x of [start + 8, end - 12]) {
          for (let y = -half + 18; y < half - 12; y += 13) box(c, '#bbccdb', x, y, 5, 7);
        }
      }
      start = cross + half;
    }
  }
  for (const y of w.roadsY) {
    c.save(); c.translate(0, y); lanes(w.width, w.roadsX); c.restore();
  }
  for (const x of w.roadsX) {
    c.save(); c.translate(x, 0); c.rotate(Math.PI / 2);
    lanes(w.height, w.roadsY, x === runway); c.restore();
  }
  for (const y of [w.roadsY[1], w.roadsY[3]]) {
    box(c, '#41566d', runway - 35, y - half - 117, 70, 53);
    stencil(c, '36', runway, y - half - 89, 46, white, 'center');
  }

  // Painted landing circles are shortcuts, unlike the physical buildings.
  for (const [x, y, r] of [[1520, 960, 88], [1732, 399, 71], [1690, 1308, 63]]) {
    circle(c, '#a1bdcc', x, y, r + 4);
    circle(c, '#536d82', x, y, r);
    circle(c, gold, x, y, r - 11);
    circle(c, '#536d82', x, y, r - 15);
    stencil(c, 'H', x, y + 3, r, white, 'center');
    for (let i = 0; i < 12; i++) {
      circle(c, white, x + Math.cos(i * Math.PI / 6) * (r - 5), y + Math.sin(i * Math.PI / 6) * (r - 5), 2);
    }
  }

  function radar(x, y, size) {
    c.save(); c.translate(x, y); c.scale(size / 180, size / 180);
    circle(c, '#567c9588', 8, 12, 86);
    circle(c, ink, 0, 0, 86);
    circle(c, '#628ca2', 0, 0, 81);
    circle(c, '#8cb3c7', 0, 0, 75);
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      box(c, i % 2 ? white : red, -3, 75, 7, 5);
    }
    box(c, ink, -35, 40, 70, 25);
    box(c, red, -32, 43, 64, 18);
    for (let x = -24; x < 30; x += 12) box(c, gold, x, 47, 7, 6);
    c.rotate(-.43);
    function dish(color, y, rx, ry) {
      c.beginPath();
      c.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2);
      c.fillStyle = color;
      c.fill();
    }
    dish(ink, 8, 74, 49);
    dish('#597e99', 8, 70, 45);
    dish(white, -6, 74, 43);
    dish('#a4c6dc', -7, 67, 37);
    dish('#c5ddeb', -4, 63, 34);
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      line(c, '#86adc7', 1, 0, -6, Math.cos(a) * 67, Math.sin(a) * 37 - 6);
    }
    for (const [dx, dy] of [[-60, -21], [60, -21], [0, 29]]) {
      line(c, ink, 4, dx, dy, 0, -59);
      line(c, white, 2, dx, dy - 1, 0, -60);
    }
    circle(c, ink, 0, -59, 10);
    circle(c, red, 0, -59, 8);
    circle(c, gold, -2, -62, 3);
    c.restore();
  }

  function station({x, y, w: width, h, kind}, index) {
    if (kind === 'radar') {
      // The visible fence follows the rectangular collision boundary.
      box(c, '#537089', x, y, width, h);
      box(c, '#b7d2e3', x + 3, y + 3, width - 6, h - 6);
      for (const px of [x, x + width - 9]) for (const py of [y, y + h - 9]) {
        box(c, ink, px, py, 9, 9);
        box(c, gold, px + 2, py + 2, 5, 5);
      }
      radar(x + width / 2, y + h / 2, Math.min(width, h) - 7);
      return;
    }
    const main = kind === 'station', hangar = kind === 'warehouse';
    const color = {station: red, warehouse: '#348497', tower: '#e98924', apartment: '#d44736', depot: '#4f7498'}[kind];
    const face = y + h - 24;
    box(c, '#50748e55', x + 7, y + 11, width + 4, h);
    box(c, ink, x, y, width, h);
    box(c, color, x + 3, y + 3, width - 6, h - 6);
    for (let dx = 10; dx < width - 19; dx += 19) {
      box(c, ink, x + dx, face + 6, 14, 11);
      box(c, rand() < .7 ? gold : '#83ddf1', x + dx + 2, face + 8, 10, 5);
    }
    if (hangar || main) {
      box(c, ink, x + 9, face + 3, 46, 21);
      for (let i = 0; i < 4; i++) box(c, '#83a2ab', x + 12, face + 6 + i * 4, 40, 3);
    }
    box(c, '#1a374864', x + 3, face - 3, width - 6, 8);
    box(c, white, x + 5, y + 5, width - 10, h - 30);
    box(c, '#a2bbcc', x + 5, face - 6, width - 10, 5);
    box(c, color, x + 9, y + 10, width - 18, h - 48);
    for (let dx = 15; dx < width - 12; dx += 10) {
      box(c, '#ffffff40', x + dx, y + 10, 3, h - 49);
      box(c, '#2445603d', x + dx + 3, y + 10, 1, h - 49);
      box(c, white, x + dx - 5, y + 9, 10, rand() * 8);
    }
    if (main) {
      box(c, '#ae382a', x + 17, y + 26, width - 34, 54);
      const label = y > w.roadsY[2] ? 'ЦОД 02' : x < w.roadsX[1] ? 'БАЗА 01' : 'Cloud.ru';
      stencil(c, label, x + width / 2, y + 54, 31, white, 'center');
    } else if (hangar && x < w.roadsX[1] && y < w.roadsY[1]) {
      box(c, ink, x + 17, y + 20, 98, 36);
      stencil(c, 'МЕТЕО', x + 66, y + 39, 23, white, 'center');
    } else {
      box(c, ink, x + 14, y + 16, 32, 22);
      stencil(c, String(index + 1).padStart(2, '0'), x + 30, y + 28, 16, white, 'center');
    }
    if (h > (main ? 143 : 94)) {
      const count = width > 114 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const vx = x + width - 28 - 27 * i;
        box(c, ink, vx - 11, face - 39, 23, 22);
        box(c, '#6d8392', vx - 9, face - 37, 19, 18);
        for (let n = 0; n < 4; n++) box(c, '#cde4ed', vx - 6, face - 35 + n * 4, 13, 2);
      }
    }
    if (main || kind === 'tower') {
      box(c, ink, x + width - 13, y - 25, 4, 42);
      polygon(c, red, [x + width - 10, y - 24, x + width + 19, y - 20, x + width - 10, y - 11]);
      box(c, white, x + width - 10, y - 20, 11, 4);
    }
  }
  w.buildings.forEach(station);
}
