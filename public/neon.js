// Reflections continue beyond the promenade into the harbour.
export function neonTile() {
  const tile = document.createElement('canvas');
  tile.width = 196;
  tile.height = 156;
  const c = tile.getContext('2d');
  c.fillStyle = '#0c102a';
  c.fillRect(0, 0, tile.width, tile.height);
  for (let i = 0; i < 165; i++) {
    c.fillStyle = ['#111b3a', '#172141', '#0b152d', '#16183a'][i % 4];
    c.fillRect(i * 83 % 196, i * i * 41 % 157, 3 + i * 7 % 17, 2);
  }
  return tile;
}

export function paintNeon(c, w, art) {
  const {box, polygon, line, circle, stencil, randomSeed, paintRoads} = art;
  const rand = randomSeed(8077);
  const blue = '#43e7ff', pink = '#ff5da9', lilac = '#b08bff', mint = '#5cf7bd', gold = '#ffae60';
  const ink = '#10142e', colors = [blue, lilac, pink, gold, mint];

  function glow(x, y, radius, color) {
    const light = c.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color + '60');
    light.addColorStop(1, color + '00');
    box(c, light, x - radius, y - radius, radius * 2, radius * 2);
  }
  function lit(color, paint) {
    c.save();
    c.shadowColor = color;
    c.shadowBlur = 9;
    paint();
    c.restore();
  }
  function border(x, y, width, height, color, size = 2) {
    c.strokeStyle = color;
    c.lineWidth = size;
    c.strokeRect(x, y, width, height);
  }
  function sign(text, x, y, size, color) {
    const width = Math.ceil(text.length * size * .63) + 18;
    box(c, ink, x - width / 2, y - size, width, size * 2);
    lit(color, () => {
      border(x - width / 2, y - size, width, size * 2, color);
      stencil(c, text, x, y, size, color, 'center');
    });
  }

  // The sidewalks use the same edges as the server's street network.
  box(c, '#575475', 0, 0, w.width, w.height);
  for (let x = 0; x < w.width; x += 16) box(c, '#454766', x, 0, 1, w.height);
  for (let y = 0; y < w.height; y += 16) box(c, '#454766', 0, y, w.width, 1);
  paintRoads(c, w);
  box(c, 'rgba(13,11,57,.67)', 0, 0, w.width, w.height);
  const half = w.roadWidth / 2;
  function avenue(length, crossings, accent) {
    let start = 0;
    for (const crossing of [...crossings, length + half]) {
      const end = crossing - half;
      for (const dir of [-1, 1]) {
        const edge = dir * (half + 6);
        box(c, '#444979', start, edge, end - start, 2);
        for (let x = start + 18; x < end - 10; x += 44) {
          box(c, '#8489ac', x, dir * 36, 12, 2);
          box(c, '#ed986d', x, dir * 2, 4, 1);
        }
        for (let x = start + 19; x < end - 14; x += 109) {
          glow(x, edge, 73, accent);
          box(c, ink, x - 10, edge - 4, 20, 8);
          box(c, accent, x - 8, edge - 2, 16, 4);
          box(c, '#f2fbff', x - 5, edge - 1, 10, 2);
          for (let i = 0; i < 18; i++) {
            const d = 8 + rand() * 40;
            box(c, accent + '40', x - 8 + rand() * 11, edge - dir * d, 2 + rand() * 10, 1);
          }
        }
      }
      start = crossing + half;
    }
  }
  w.roadsY.forEach((y, i) => {
    c.save();
    c.translate(0, y);
    avenue(w.width, w.roadsX, i % 2 ? lilac : blue);
    c.restore();
  });
  w.roadsX.forEach((x, i) => {
    c.save();
    c.translate(x, 0);
    c.rotate(Math.PI / 2);
    avenue(w.height, w.roadsY, i % 2 ? pink : blue);
    c.restore();
  });
  border(1, 1, w.width - 2, w.height - 2, '#4b599b', 4);
  for (const x of [0, w.width]) {
    for (let y = 30; y < w.height; y += 85) {
      const color = x ? pink : blue;
      box(c, color, x - 2, y, 5, 14);
      glow(x, y + 6, 32, color);
      for (let n = 0; n < 34; n++) {
        box(c, color + '42', x + (x ? 1 : -1) * (rand() * 115 + 14), y + rand() * 18, 8, 1);
      }
    }
  }

  // Striped sunset over a wireframe valley on the cinema rooftop.
  function cinema(width, height) {
    c.save();
    c.beginPath();
    c.rect(10, 10, width - 20, height - 20);
    c.clip();
    c.translate(width / 2, 0);
    const horizon = 135;
    const sky = c.createLinearGradient(0, 15, 0, horizon);
    sky.addColorStop(0, '#241655');
    sky.addColorStop(1, '#a82593');
    box(c, sky, -width / 2, 0, width, horizon);
    for (let i = 0; i < 80; i++) box(c, '#eabef1', rand() * width - width / 2, 15 + rand() * 98, 2, 2);
    glow(0, 90, 133, pink);
    for (let row = -30; row < 30; row++) {
      if (row > 0 && row % 5 < 2) continue;
      const span = Math.floor(Math.sqrt(900 - row * row)) * 2;
      box(c, ['#ffe490', '#ffbc58', '#ff9747', '#ff6b67', '#fc497b', '#fc399b'][Math.floor((row + 30) / 10)], -span, 86 + row * 2, span * 2, 2);
    }
    for (const dir of [-1, 1]) {
      c.save();
      c.scale(dir, 1);
      polygon(c, '#432275', [0,135, 47,101, 57,110, 108,62, 148,99, 185,71, 185,135]);
      polygon(c, '#8451ce', [62,105, 108,62, 86,98, 84,91]);
      polygon(c, '#19183f', [12,135, 65,104, 79,116, 135,87, 181,115, 181,135]);
      line(c, lilac, 2, 79, 116, 135, 87);
      c.restore();
    }
    for (let i = -10; i <= 10; i++) line(c, '#8248d0', 2, i * 8, horizon, i * 78, height);
    for (const y of [0, 5, 13, 26, 45, 70]) box(c, y ? '#8248d0' : pink, -width / 2, horizon + y, width, 2);
    sign('ОРБИТА', 0, height - 44, 20, pink);
    c.restore();
  }

  function cloud(width, height) {
    const mid = width / 2;
    for (let x = 32; x < width - 20; x += 22) {
      for (let y = 25; y < height - 18; y += 16) {
        box(c, rand() > .83 ? '#1b5b69' : '#1a374e', x, y, 18, 12);
      }
    }
    glow(mid, 90, 145, mint);
    box(c, '#0f263d', mid - 112, 33, 224, 159);
    border(mid - 112, 33, 224, 159, '#248b90');
    lit(mint, () => {
      // Eight-bit cloud with an upload arrow.
      const rows = [
        '       #####       ',
        '     ##     ##     ',
        '    #         #    ',
        '  ##     #    ###  ',
        ' #      ###      # ',
        '#      #####      #',
        '#        #        #',
        ' #       #       # ',
        '  ####       ####  ',
      ];
      rows.forEach((row, y) => [...row].forEach((cell, x) => {
        if (cell === '#') box(c, mint, mid - 76 + x * 8, 53 + y * 8, 8, 8);
      }));
      stencil(c, 'Cloud.ru', mid, 155, 33, '#dcfff8', 'center');
    });
    for (const side of [22, width - 39]) {
      for (let i = 0; i < 10; i++) box(c, i % 4 ? '#398188' : mint, side, 45 + i * 14, 17, 5);
    }
  }
  function vinyl(width) {
    const mid = width / 2;
    glow(mid, 102, 145, lilac);
    circle(c, ink, mid, 107, 85);
    for (let r = 83; r > 20; r -= 6) {
      c.beginPath();
      c.arc(mid, 107, r, 0, Math.PI * 2);
      c.strokeStyle = r === 83 ? pink : '#393468';
      c.stroke();
    }
    for (const d of [-1, 1]) {
      polygon(c, '#a889ff50', [mid + d*14, 107 - d*16, mid + d*38, 107 - d*69, mid + d*68, 107 - d*37]);
    }
    circle(c, pink, mid, 107, 25);
    circle(c, ink, mid, 107, 6);
    sign('ВИНИЛ', mid, 192, 17, lilac);
  }

  function rooftop(b, width, height, color) {
    if (b.kind === 'cloud') return cloud(width, height);
    if (b.kind === 'sunset') return cinema(width, height);
    if (b.kind === 'vinyl') return vinyl(width);
    if (b.kind === 'garage') {
      for (let y = 25; y < height - 12; y += 24) {
        for (const x of [12, width - 51]) box(c, '#71699f', x, y, 39, 2);
      }
      sign('P', width / 2, height / 2, 33, blue);
      return;
    }
    for (let y = 18; y < height - 26; y += 35) {
      for (let x = 14; x < width - 32; x += 32) {
        box(c, '#49466c', x, y, 26, 24);
        box(c, '#202242', x + 2, y + 2, 22, 21);
        for (let n = 0; n < 4; n++) box(c, '#363965', x + 5, y + 5 + n * 4, 16, 2);
        box(c, rand() > .8 ? color : '#777baa', x + 15, y + 3, 5, 2);
      }
    }
    if (b.kind === 'arcade') {
      sign('АРКАДА', width / 2, height / 2, 16, pink);
      for (let x = 18; x < width - 18; x += 13) box(c, x % 2 ? gold : pink, x, height - 18, 5, 5);
    } else if (b.sign) {
      sign(b.sign, width / 2, height / 2, 15, color);
    } else if (b.kind === 'tower') {
      const mid = width / 2;
      box(c, '#171a3c', mid - 15, 12, 30, height - 24);
      for (let y = 18; y < height - 19; y += 10) box(c, color, mid - 11, y, 22, 3);
    }
  }
  w.buildings.forEach((b, i) => {
    const color = {cloud:mint, sunset:pink, vinyl:lilac, garage:blue}[b.kind] || colors[i % colors.length];
    const width = b.w, face = b.h > 135 ? 28 : 15, height = b.h - face;
    c.save();
    c.translate(b.x, b.y);
    box(c, '#0f0b2a99', 8, 12, width, b.h);
    box(c, '#0d1130', 0, 0, width, b.h);
    for (let x = 7; x < width - 10; x += 11) {
      for (let y = height + 5; y < b.h - 5; y += 7) {
        box(c, rand() > .53 ? color : '#333361', x, y, 7, 4);
      }
    }
    box(c, '#494a76', 2, 2, width - 4, height - 2);
    box(c, '#1a1d3c', 7, 7, width - 14, height - 12);
    lit(color, () => {
      line(c, color, 2, 5, 5, width - 5, 5);
      line(c, color, 2, width - 5, 5, width - 5, height - 3);
      line(c, color, 2, 5, height - 3, width - 5, height - 3);
    });
    rooftop(b, width, height, color);
    c.restore();
  });

  // Pedestrian square with a lit dance floor and cherry trees.
  for (let y = 0; y < 8; y++) for (let x = 0; x < 11; x++) {
    box(c, [pink, lilac, blue][Math.floor(rand() * 3)] + '6f', 1605 + x * 16, 1054 + y * 16, 14, 14);
  }
  for (const x of [1572, 1811]) for (let y = 1057; y <= 1180; y += 40) {
    glow(x, y, 34, pink);
    box(c, '#451d57', x - 12, y - 10, 25, 23);
    box(c, '#933676', x - 14, y - 9, 26, 17);
    box(c, '#ce4988', x - 9, y - 14, 18, 17);
    box(c, '#fc72a1', x - 10, y - 10, 9, 7);
    box(c, '#ffc1d9', x + 3, y - 5, 4, 4);
  }
}
