import { plaques } from "./demo.js";
import { paintNeon, neonTile } from "./neon.js";
import { paintPolar, polarTile } from "./polar.js";
import { createMotion } from "./motion.js";

// The terrain is painted once at world resolution. Moving entities use the same
// world coordinates as the server, independent of screen size and pixel density.
const TAU = Math.PI * 2;
const INK = '#243333';
const ASPHALT = '#404a4e';
const AQUA = '#79f0db';
const GOLD = '#ffc66c';
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, weight) => a + (b - a) * weight;

function randomSeed(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function box(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function polygon(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
}

function line(ctx, color, size, x, y, ex, ey) {
  ctx.strokeStyle = color;
  ctx.lineWidth = size;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(ex, ey);
  ctx.stroke();
}

function circle(ctx, color, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
}

function stencil(ctx, text, x, y, size, color, align = 'left') {
  ctx.font = 'bold ' + size + 'px Consolas, monospace';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function paintTree(c, x, y, scale, rand) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(scale, scale);
  const warm = rand() > .5;
  box(c, '#49574d', -6, 3, 25, 16);
  box(c, '#52644b', -12, 0, 27, 16);
  box(c, '#283d36', -15, -7, 28, 16);
  box(c, '#283d36', -10, -14, 21, 28);
  box(c, warm ? '#526c4b' : '#4b7461', -14, -8, 24, 15);
  box(c, warm ? '#678558' : '#5c9174', -10, -13, 17, 15);
  box(c, warm ? '#86a465' : '#81a980', -11, -9, 8, 6);
  box(c, '#aec592', -7, -11, 5, 3);
  box(c, '#345546', 6, 4, 6, 5);
  c.restore();
}

const roofPalette = {
  warehouse: ['#9ca8a3', '#759797', '#b38870', '#a2aaa0'],
  shops: ['#bc8b77', '#c2ad92', '#89a399', '#bb927f'],
  apartment: ['#b2b1a1', '#a6a8ad', '#ad9189', '#c8b7a0'],
  depot: ['#78939a', '#a5a99c', '#9c8b73', '#a77b69'],
  tower: ['#859ca2', '#aeb8b3', '#8d96a2', '#afab95'],
};

function paintVent(c, x, y, w = 17) {
  box(c, '#57605c', x + 3, y + 4, w, 14);
  box(c, '#4e605f', x, y, w, 14);
  box(c, '#c7ccc0', x + 1, y + 1, w - 3, 10);
  for (let i = 4; i < w - 4; i += 3) box(c, '#7b8d85', x + i, y + 3, 1, 6);
}

function paintBuilding(c, b, index) {
  const { x, y, w, h, kind } = b;
  const rand = randomSeed(x * 37 + y * 197 + index);
  const palette = roofPalette[kind] || roofPalette.apartment;
  const roof = b.color || palette[Math.floor(rand() * palette.length)];
  const face = Math.min(kind === 'tower' ? 23 : kind === 'apartment' ? 15 : 10, h / 4);
  const bottom = y + h - face;
  box(c, 'rgba(24,39,39,.32)', x + 7, y + 9, w + 3, h + 2);
  box(c, INK, x, y, w, h);
  box(c, '#626c69', x + 2, bottom, w - 4, face - 2);
  box(c, '#86938a', x + 3, bottom + 2, w - 6, 2);
  const industrial = kind === 'warehouse' || kind === 'depot';
  for (let i = x + 9; i < x + w - 13; i += industrial ? 28 : 18) {
    box(c, '#394d4e', i, bottom + 4, industrial ? 18 : 10, Math.max(3, face - 6));
    box(c, rand() > .6 ? '#d9bb8a' : '#9eb6ac', i + 1, bottom + 4, industrial ? 3 : 6, 3);
  }
  box(c, '#435956', x + 1, y + 1, w - 2, h - face);
  box(c, '#d2cdb5', x + 2, y + 2, w - 5, h - face - 4);
  box(c, roof, x + 5, y + 5, w - 10, h - face - 10);
  c.save();
  c.beginPath();
  c.rect(x + 6, y + 6, w - 12, Math.max(1, h - face - 12));
  c.clip();
  if (industrial) {
    for (let row = y + 8; row < bottom - 4; row += 6) {
      box(c, 'rgba(255,244,218,.26)', x + 6, row, w - 12, 1);
      box(c, 'rgba(40,54,51,.13)', x + 6, row + 2, w - 12, 1);
    }
    // Raised industrial skylights with individual glass panes.
    for (let col = x + 17; col < x + w - 26; col += 58) {
      const length = Math.min(37, w - (col - x) - 11);
      box(c, '#576d68', col + 2, y + 18, length + 2, 18);
      box(c, '#d1d1b6', col, y + 15, length, 18);
      box(c, '#536d6d', col + 2, y + 17, length - 4, 13);
      for (let p = col + 3; p < col + length - 7; p += 8) {
        box(c, '#899f99', p, y + 18, 6, 8);
        box(c, '#aac2ba', p, y + 18, 6, 2);
      }
    }
    if (w >= 100 && h >= 84) {
      stencil(c, kind === 'depot' ? 'ДЕПО' : 'СКЛАД', x + 16, bottom - 23, 16, '#455953');
      box(c, '#d5b070', x + w - 24, bottom - 17, 14, 4);
    }
  } else {
    for (let col = x + 22; col < x + w; col += 29) box(c, 'rgba(55,64,62,.13)', col, y + 6, 1, h);
    for (let row = y + 28; row < bottom; row += 27) box(c, 'rgba(55,64,62,.11)', x + 6, row, w, 1);
    if (w > 72 && h > 67) {
      const liftW = Math.min(w * .47, 84), liftH = Math.min(h * .31, 39);
      box(c, '#626f68', x + 17, y + 20, liftW, liftH);
      box(c, '#d1d3c3', x + 13, y + 14, liftW, liftH);
      box(c, '#96a398', x + 15, y + 16, liftW - 4, liftH - 4);
      if (kind === 'tower') {
        for (let j = 0; j < liftW - 12; j += 12) box(c, '#5d7980', x + 18 + j, y + 20, 8, liftH - 12);
      } else {
        paintVent(c, x + 19, y + 20, 20);
      }
    }
    if (kind === 'shops') {
      const awning = ['#b96450','#5d9388','#ca9b48'][index % 3];
      for (let i = 7; i < w - 8; i += 12) {
        box(c, awning, x + i, bottom - 14, 7, 8);
        box(c, '#e3d6af', x + i + 7, bottom - 14, 5, 8);
      }
    }
  }
  if (w > 50 && h > 44) paintVent(c, x + w - 29, bottom - 23);
  c.restore();
}

function paintRoads(c, world) {
  const { width, height, roadWidth: rw, roadsX, roadsY } = world;
  const half = rw / 2;
  for (const [color, pad] of [['#8b958a', 13], ['#b3bbae', 5], ['#333f42', 1], [ASPHALT, 0]]) {
    for (const x of roadsX) box(c, color, x - half - pad, 0, rw + 2 * pad, height);
    for (const y of roadsY) box(c, color, 0, y - half - pad, width, rw + 2 * pad);
  }
  const rand = randomSeed(919);
  for (let i = 0; i < 8700; i++) {
    const x = rand() * width, y = rand() * height;
    if (roadsX.some(rx => Math.abs(rx - x) < half) || roadsY.some(ry => Math.abs(ry - y) < half)) {
      box(c, i % 2 ? '#455053' : '#3b4548', x, y, 2 + rand() * 4, 1);
    }
  }
  // Draw each street segment independently to keep intersection interiors clear.
  function roadSegment(start, end) {
    if (end <= start) return;
    for (const sign of [-1, 1]) {
      box(c, '#a99864', start, sign * 2, end - start, 1);
      for (let x = start + 12; x < end - 14; x += 44) box(c, '#a2a79c', x, sign * rw / 4, 16, 2);
      box(c, '#717c78', start, sign * (half - 5), end - start, 1);
    }
    const mid = Math.floor((start + end) / 2);
    box(c, '#394448', mid + 15, -half + 12, 16, 6);
    box(c, '#697575', mid + 17, -half + 13, 12, 1);
    for (let i = 0; i < 6; i++) box(c, '#89908a', mid + 14 + i * 3, half - 8, 1, 4);
    // Driving direction chevrons, stencilled on both carriageways.
    if (end - start > 100) {
      for (const sign of [-1, 1]) {
        const x = mid + sign * 39, y = sign * rw * .15;
        polygon(c, '#8a9390', [x + 7 * sign,y, x - 2*sign,y - 4, x - 2*sign,y - 2, x - 9*sign,y - 2,
          x - 9*sign,y + 2, x - 2*sign,y + 2, x - 2*sign,y + 4]);
      }
    }
  }
  for (const y of roadsY) {
    c.save(); c.translate(0, y);
    let start = 0;
    for (const x of roadsX) { roadSegment(start, x - half - 15); start = x + half + 15; }
    roadSegment(start, width); c.restore();
  }
  for (const x of roadsX) {
    c.save(); c.translate(x, 0); c.transform(0, 1, -1, 0, 0, 0);
    let start = 0;
    for (const y of roadsY) { roadSegment(start, y - half - 15); start = y + half + 15; }
    roadSegment(start, height); c.restore();
  }
  for (const x of roadsX) for (const y of roadsY) {
    for (const sign of [-1, 1]) {
      for (let t = -half + 10; t <= half - 11; t += 11) {
        box(c, '#b9bdb0', x + t, y + sign * (half + 5), 5, 9);
        box(c, '#b9bdb0', x + sign * (half + 5), y + t, 9, 5);
      }
      const lx = x + sign * (half + 7), ly = y - sign * (half + 7);
      box(c, '#52615d', lx + 2, ly + 3, 7, 6);
      box(c, '#293c3d', lx, ly - 3, 6, 8);
      box(c, sign > 0 ? '#99ca82' : '#ea9b68', lx + 1, ly - 2, 3, 3);
    }
  }
}

function freighter(c, x, y, dir) {
  c.save(); c.translate(x,y); c.scale(1,dir);
  polygon(c, '#193f44', [-28,-110,0,-148,26,-112,26,106,16,121,-21,121,-30,105]);
  polygon(c, '#c99c80', [-26,-107,0,-140,23,-108,23,105,14,115,-18,115,-26,103]);
  polygon(c, '#607978', [-23,-105,0,-132,20,-105,20,103,12,110,-17,110,-23,102]);
  for(let i=0;i<5;i++) for(let j=0;j<2;j++) {
    const px=-19+j*20,py=-88+i*28;
    box(c, ['#ba785e','#d2a951','#859ba1','#d8bc8d','#659b93'][(i*3+j)%5],px,py,17,25);
    for(let k=3;k<24;k+=4) box(c,'rgba(34,54,52,.28)',px+1,py+k,14,1);
  }
  box(c,'#d7d1b7',-20,59,39,32); box(c,'#718f91',-17,63,33,8);
  box(c,'#a5afa4',-13,78,27,13); box(c,'#42575a',-3,79,8,7);
  line(c,'#c8d2bb',2,-19,-112,18,-112);
  c.restore();
}

function paintWharf(c, world) {
  const h = world.height, w = world.width;
  box(c, '#223d3e', -7, 0, 7, h); box(c, '#bac0a6', 0, 0, 4, h);
  box(c, '#263e42', w, 0, 7, h); box(c, '#b6b495', w-4, 0, 4, h);
  box(c, '#334945', 0, h, w, 6); box(c, '#adaf93', 0, 0, w, 3);
  for (let y=27; y<h; y+=49) {
    box(c,'#223b3b',-9,y,6,9); box(c,'#d9af66',0,y,5,8);
  }
  for (let y=104; y<h-80; y+=302) {
    box(c,'#345052',-109,y+6,115,22);
    box(c,'#a9987c',-110,y,110,19);
    for(let x=-106;x<-2;x+=6) box(c,'#7f796a',x,y+1,1,16);
    for(let x=-104;x<-1;x+=41) {box(c,'#5e675e',x,y-2,4,22);box(c,'#c6bda0',x,y-3,4,3);}
  }
  freighter(c,-70,world.roadsY[1]+24,-1);
  freighter(c,-67,h-340,1);
}

function paintLand(c, w) {
  const rand = randomSeed(2884);
  box(c,'#818b7e',0,0,w.width,w.height);
  for(let n=0;n<10000;n++) {
    box(c, n%2 ? '#899286' : '#7b8679', rand()*w.width, rand()*w.height,3+rand()*8,2);
  }
  const nearRoad = (value, roads, gap) => roads.some(p=>Math.abs(p-value)<w.roadWidth/2+gap);
  for (let y=27;y<w.height-12;y+=35) for(let x=28;x<w.width-12;x+=41) {
    const px=x+rand()*14,py=y+rand()*16;
    if(nearRoad(px,w.roadsX,14) || nearRoad(py,w.roadsY,14)) continue;
    if(w.buildings.some(b=>px>b.x-18&&px<b.x+b.w+18&&py>b.y-15&&py<b.y+b.h+19)) continue;
    if(rand()>.36) paintTree(c,px,py,.55+rand()*.45,rand);
  }
  paintRoads(c,w);
  paintWharf(c,w);
  w.buildings.forEach((b,index)=>paintBuilding(c,b,index));
}

function waterTile() {
  const tile=document.createElement('canvas'); tile.width=196; tile.height=156;
  const c=tile.getContext('2d'), rand=randomSeed(1708);
  box(c,'#30666c',0,0,tile.width,tile.height);
  for(let i=0;i<140;i++) {
    const x=rand()*196,y=rand()*156,width=2+rand()*18;
    box(c,i%5?'#356f75':'#488388',x,y,width,1+rand()*2);
    if(i%11===0) box(c,'#609391',x+width,y-1,4,1);
  }
  return tile;
}

const art = {box, polygon, line, circle, stencil, randomSeed, paintBuilding, paintTree, paintRoads};
const themes = {
  port: {paint: paintLand, tile: waterTile, mini: ['#293b3a','#415450','#70817a'], sign: '#77d0c0'},
  neon: {paint: paintNeon, tile: neonTile, mini: ['#10142e','#382960','#56639e'], sign: '#ff5da9'},
  polar: {paint: paintPolar, tile: polarTile, mini: ['#2b4a61','#517288','#84a4b8'], sign: '#90d8ff'},
};

function terrainLayer(world, theme) {
  const layer=document.createElement('canvas'), margin=160;
  layer.width=world.width+margin*2; layer.height=world.height+margin*2;
  const c=layer.getContext('2d');
  c.translate(margin,margin); theme.paint(c,world,art);
  for (const plaque of world.plaques ?? plaques) {
    const {x,y,title,caption}=plaque;
    box(c,"rgba(17,34,39,.32)",x-64,y-25,134,37);
    box(c,"#a4ad97",x-67,y-29,134,37);
    box(c,"#223b3c",x-65,y-27,130,33);
    box(c,theme.sign,x-65,y-27,4,33);
    stencil(c,title,x+2,y-14,12,"#e7e9be","center");
    stencil(c,caption,x+2,y-2,8,"#9cbbb0","center");
  }
  return {layer,margin};
}

function car(c, x, y, angle, color, moving) {
  c.save(); c.translate(x,y); c.rotate(angle);
  if(moving) {
    const glow=c.createLinearGradient(13,0,66,0);
    glow.addColorStop(0,'rgba(255,223,145,.26)'); glow.addColorStop(1,'rgba(255,223,145,0)');
    polygon(c,glow,[13,-8,64,-18,65,-3,15,-3]);
    polygon(c,glow,[13,3,65,3,64,18,15,8]);
  }
  box(c,'rgba(12,27,31,.45)',-16,-7,36,19);
  for(const wx of [-11,9]) for(const wy of [-9,6]) box(c,'#1b2b30',wx,wy,6,4);
  polygon(c,'#212f31',[-18,-6,-15,-9,12,-9,18,-6,19,4,15,9,-15,9,-18,6]);
  polygon(c,color,[-16,-5,-13,-7,11,-7,16,-5,17,4,13,7,-14,7,-16,5]);
  box(c,'#30454b',-10,-6,18,12); box(c,'#86a6a2',4,-5,3,9);
  box(c,'#689097',-9,-4,3,8); box(c,color,-5,-5,8,10);
  box(c,'rgba(255,255,255,.48)',-4,-5,8,2);
  box(c,'rgba(255,255,255,.25)',9,-6,5,2);
  box(c,'#ffe9a7',15,-6,2,4); box(c,'#ffe9a7',15,3,2,4);
  box(c,'#ee7860',-16,-5,2,3); box(c,'#ee7860',-16,3,2,3);
  c.restore();
}

function walker(c,p) {
  c.save();c.translate(p.x,p.y);c.rotate(p.angle);
  box(c,'rgba(24,35,34,.5)',-2,-3,9,10);
  box(c,'#263838',-5,-6,8,12);box(c,p.color,-4,-5,7,10);
  box(c,'#e0bfa1',0,-3,6,6);box(c,'#474138',-2,-3,4,6);
  c.restore();
}

function patrolCar(c,p,now) {
  const alert=Boolean(p.target.chasing);
  const pulse=.5+.5*Math.sin(now*.009);
  car(c,p.x,p.y,p.angle,'#dae5e7',true);
  c.save();c.translate(p.x,p.y);c.rotate(p.angle);
  box(c,'#284464',8,-5,7,10);
  box(c,'#284464',-14,-5,4,10);
  box(c,'#26383e',-4,-6,5,12);
  if(alert) {
    circle(c,`rgba(65,164,255,${.16*pulse})`,-2,-5,15);
    circle(c,`rgba(255,97,82,${.16*(1-pulse)})`,-2,5,15);
  }
  box(c,alert&&pulse>.5?'#e1faff':'#4392d4',-3,-5,3,4);
  box(c,alert&&pulse<.5?'#ffebc4':'#c75452',-3,1,3,4);
  c.restore();
}

function cargoBeacon(c,x,y,t) {
  c.save(); c.translate(x,y);
  c.fillStyle='rgba(255,192,99,.17)';
  c.beginPath(); c.arc(0,0,20,0,TAU); c.fill();
  c.strokeStyle=GOLD;c.lineWidth=2;
  for(let i=0;i<4;i++){c.beginPath();c.arc(0,0,21,i*Math.PI/2+.1,i*Math.PI/2+1.12);c.stroke();}
  const bob=Math.sin(t*0.003)*2;
  c.translate(0,-25+bob);
  polygon(c,'#273b3a',[-11,-10,11,-10,11,7,0,14,-11,7]);
  box(c,GOLD,-6,-5,12,10);box(c,'#634e35',-1,-5,2,4);
  c.restore();
}

function diamond(c,x,y,r,color) {
  polygon(c,color,[x,y-r,x+r,y,x,y+r,x-r,y]);
}

function deliveryZone(c,stop,active,now) {
  // Match the server's interaction radius. Draw the pad below cars and names.
  const radius=52, ink='#102f34', pulse=.5+.5*Math.sin(now*.005);
  c.save();
  c.translate(stop.x,stop.y);
  circle(c,active?'#13dcb34a':'#136a6a55',0,0,radius);
  c.strokeStyle=ink; c.lineWidth=active?7:4; c.stroke();
  c.strokeStyle=AQUA; c.lineWidth=active?4:2;
  if (!active) c.setLineDash([12,5]);
  c.stroke();
  if (active) {
    c.beginPath();
    c.arc(0,0,radius+4+7*pulse,0,TAU);
    c.strokeStyle='#e7fffb'; c.lineWidth=2; c.stroke();
    for(let i=0;i<4;i++) {
      c.rotate(Math.PI/2);
      polygon(c,ink,[-10,-48,10,-48,0,-36]);
      polygon(c,AQUA,[-7,-47,7,-47,0,-39]);
    }
    box(c,ink,-57,-88,114,24);
    box(c,AQUA,-55,-86,110,20);
    stencil(c,'СДАТЬ ЗДЕСЬ',10,-75,13,ink,'center');
    box(c,ink,-48,-83,2,15);
    for(let row=0; row<3; row++) for(let col=0; col<4; col++) {
      box(c,(row+col)%2?ink:'#fff',-46+col*3,-83+row*3,3,3);
    }
  }
  diamond(c,0,0,active?25:17,ink);
  diamond(c,0,0,active?21:15,AQUA);
  if(active) {
    line(c,ink,4,-9,0,-3,6); line(c,ink,4,-4,6,9,-7);
  } else {
    diamond(c,0,0,11,ink);
    box(c,ink,-27,21,54,17);
    stencil(c,'СДАЧА',0,30,12,AQUA,'center');
  }
  c.restore();
}

function weaponBeacon(c,item) {
  const heavy=item.weapon==='machinegun', color=heavy?'#ff8b67':'#b6cbff';
  c.save();
  c.translate(item.x,item.y);
  circle(c,'rgba(24,38,44,.86)',0,0,14);
  c.lineWidth=1.5; c.strokeStyle=color; c.stroke();
  polygon(c,color,[-9,2,-5,-3,3,-3,3,-4,9,-4,9,-2,4,-2,4,0,1,0,0,5,-3,5,-2,1,-7,3]);
  if(heavy)box(c,color,2,1,4,4);
  c.restore();
}

function miniBase(w, [ground, buildings, roads]) {
  const m=document.createElement('canvas');m.width=240;m.height=Math.round(240*w.height/w.width);
  const c=m.getContext('2d');c.scale(m.width/w.width,m.height/w.height);
  box(c,ground,0,0,w.width,w.height);
  for(const b of w.buildings)box(c,buildings,b.x,b.y,b.w,b.h);
  for(const x of w.roadsX)box(c,roads,x-w.roadWidth*.30,0,w.roadWidth*.60,w.height);
  for(const y of w.roadsY)box(c,roads,0,y-w.roadWidth*.30,w.width,w.roadWidth*.60);
  return m;
}

// Project the objective onto the screen edge. If an overlay covers it, slide
// the pointer to the nearest free edge of the overlay without changing its bearing.
function waypointArrow(c,x,y,delivery,width,height,obstacles) {
  const pad=delivery?23:18;
  const dx=x-width/2, dy=y-height/2;
  const zoom=Math.min(1,(width/2-pad)/Math.max(1,Math.abs(dx)),(height/2-pad)/Math.max(1,Math.abs(dy)));
  const tx=width/2+dx*zoom, ty=height/2+dy*zoom;
  const clear=(px,py)=>obstacles.every(r=>px<=r.left-pad||px>=r.right+pad||py<=r.top-pad||py>=r.bottom+pad);
  let ax=tx, ay=ty;
  if (!clear(tx,ty)) {
    // On a narrow screen the radio and the minimap may block adjacent edges.
    // Keep the car clear even if the pointer has to move around both overlays.
    const xs=[tx,pad,width-pad], ys=[ty,pad,height-pad];
    for (const r of obstacles) {
      xs.push(r.left-pad,r.right+pad);
      ys.push(r.top-pad,r.bottom+pad);
    }
    let best=Infinity;
    for (const px of xs) for (const py of ys) {
      if (px<pad || px>width-pad || py<pad || py>height-pad || !clear(px,py)) continue;
      if (Math.hypot(px-width/2,py-height/2)<pad+40) continue;
      const distance=(px-tx)**2+(py-ty)**2;
      if (distance<best) { best=distance; ax=px; ay=py; }
    }
    if (!Number.isFinite(best)) return;
  } else if (zoom===1) return;
  c.save();
  c.translate(ax,ay);
  c.rotate(Math.atan2(dy,dx));
  if (delivery) {
    circle(c,'#082b30',0,0,20);
    circle(c,AQUA,0,0,17);
    polygon(c,'#082b30',[-9,-10,12,0,-9,10,-4,0]);
  } else {
    circle(c,'#283b39',0,0,13);
    polygon(c,GOLD,[-5,-6,7,0,-5,6,-2,0]);
  }
  c.restore();
}

function roadGuidance(c, route, me, visible) {
  if (!me || !route.length) return;
  c.save();
  c.lineJoin='round';
  c.lineCap='round';
  c.beginPath();
  c.moveTo(me.x,me.y);
  for (let i=1;i<route.length;i++) c.lineTo(route[i].x,route[i].y);
  c.strokeStyle='#0e383a80'; c.lineWidth=7; c.stroke();
  c.strokeStyle='#79f0db99'; c.lineWidth=3; c.stroke();
  // Space chevrons from the next turn so they stay fixed on the asphalt.
  for (let i=1;i<route.length;i++) {
    const a=route[i-1], b=route[i], dx=b.x-a.x, dy=b.y-a.y;
    const length=Math.hypot(dx,dy);
    for (let d=i===route.length-1?78:27;d<length-18;d+=64) {
      const x=b.x-dx*d/length, y=b.y-dy*d/length;
      if (!visible(x,y,12) || Math.hypot(me.x-x,me.y-y)<40) continue;
      c.save(); c.translate(x,y); c.rotate(Math.atan2(dy,dx));
      polygon(c,'#10383b',[-8,-9,7,0,-8,9,-8,3,-3,0,-8,-3]);
      polygon(c,AQUA,[-6,-6,4,0,-6,6,-6,3,-1,0,-6,-3]);
      c.restore();
    }
  }
  c.restore();
}

export function createRenderer(canvas) {
  const c=canvas.getContext('2d',{alpha:false});
  let water='#20302e';
  let world=null,terrain=null,mini=null,mission=null,myId=null;
  let cargo=[],weapons=[],shots=[],deliveryStops=[],route=[];
  let cw=0,ch=0,pixel=1,request=0,previous=0,camera=null,observerMode=true,destroyed=false;
  let paused=false;
  const motion=createMotion();
  const {players:entities,patrols}=motion;
  let miniBounds;
  function resize() {
    cw=Math.max(1,canvas.clientWidth);ch=Math.max(1,canvas.clientHeight);
    // Keep high DPI on small displays without drawing an entire 4K buffer.
    pixel=Math.min(window.devicePixelRatio || 1,2,Math.sqrt(2400000/(cw*ch)));
    const width=Math.round(cw*pixel),height=Math.round(ch*pixel);
    if(canvas.width!==width || canvas.height!==height) {
      canvas.width=width; canvas.height=height;
    }
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
  const overlays=canvas.parentElement?.querySelectorAll('.map-label,.car-hud,.speed,.plaque-action,.radio-note') ?? [];
  let hud=[];
  const hudObserver=new ResizeObserver(()=>{
    const origin=canvas.getBoundingClientRect();
    hud=Array.from(overlays).filter(el=>!el.hidden).map(el=>{
      const r=el.getBoundingClientRect();
      return {left:r.left-origin.left,right:r.right-origin.left,top:r.top-origin.top,bottom:r.bottom-origin.top};
    });
  });
  hudObserver.observe(canvas);
  for (const element of overlays) hudObserver.observe(element);
  function miniMap(me,target,now) {
    const mw=Math.round(cw<500?clamp((cw-180)/2,72,100):clamp(cw*.18,120,176));
    const mh=Math.round(mw*world.height/world.width);
    const x=12,y=ch-mh-14,scale=mw/world.width;
    box(c,'#19282a',x-3,y-3,mw+6,mh+6);box(c,'#82938c',x-1,y-1,mw+2,mh+2);
    c.drawImage(mini,x,y,mw,mh);
    if (route.length) {
      c.save();
      c.lineJoin='round'; c.lineCap='round';
      c.beginPath();
      if (me) c.moveTo(x+me.x*scale,y+me.y*scale);
      for (let i=1;i<route.length;i++) c.lineTo(x+route[i].x*scale,y+route[i].y*scale);
      c.strokeStyle='#072c32'; c.lineWidth=mw<110?4:5; c.stroke();
      c.strokeStyle=AQUA; c.lineWidth=mw<110?2:2.8; c.stroke();
      c.restore();
    }
    for(const patrol of patrols.values()) {
      const tx=x+patrol.x*scale,ty=y+patrol.y*scale;
      box(c,patrol.target.chasing===myId?'#ff765e':'#8fcdfa',tx-2,ty-2,4,4);
    }
    for (const stop of cargo) {
      box(c,GOLD,x+stop.x*scale-2,y+stop.y*scale-2,4,4);
    }
    for (const item of weapons) {
      const tx=x+item.x*scale,ty=y+item.y*scale;
      const color=item.weapon==='machinegun'?'#ff8b67':'#b6cbff';
      box(c,color,tx-2,ty-1,5,2); box(c,color,tx,ty,2,3);
    }
    for(const entity of entities.values()) {
      if(entity===me)continue;
      circle(c,entity.target.color,x+entity.x*scale,y+entity.y*scale,2.1);
    }
    for (const stop of deliveryStops) {
      const tx=x+stop.x*scale,ty=y+stop.y*scale;
      const size=mw<110?4:5;
      if (stop===target) {
        circle(c,'#103a3c',tx,ty,size+3+Math.sin(now*.005));
        c.strokeStyle='#fff'; c.lineWidth=1.5; c.stroke();
        diamond(c,tx,ty,size+1,AQUA);
      } else {
        diamond(c,tx,ty,size+1.5,'#07212a');
        diamond(c,tx,ty,size,AQUA);
        diamond(c,tx,ty,size-2,'#07212a');
      }
    }
    if(me){
      c.save();c.translate(x+me.x*scale,y+me.y*scale);c.rotate(me.angle);
      polygon(c,'#102321',[-4,-4,7,0,-4,4]);polygon(c,'#fff5d5',[-3,-3,5,0,-3,3]);c.restore();
    }
    return {left:x-3,top:y-3,right:x+mw+3,bottom:y+mh+3};
  }
  function draw(now) {
    if(destroyed || paused)return;
    if (now-previous>250) camera=null;
    const dt=clamp((now-previous)/1000,0,.09);previous=now;
    c.setTransform(pixel,0,0,pixel,0,0);
    if(!world) { c.fillStyle=water; c.fillRect(0,0,cw,ch); }
    if(world) {
      const me=entities.get(myId),preview=!me;
      const zoom=preview?clamp(Math.min(cw/965,ch/490),.3,1.15):clamp(cw/770,.76,1.35);
      motion.sample(now);
      const tx=preview ? (world.preview?.x ?? 318)+Math.sin(now*.000062)*24 : me.x;
      const ty=preview ? (world.preview?.y ?? world.roadsY[1])+Math.sin(now*.000047)*26 : me.y;
      if(!camera || preview!==observerMode || Math.hypot(camera.x-tx,camera.y-ty)>200) camera={x:tx,y:ty};
      observerMode=preview;
      const follow=1-Math.exp(-9*dt);
      camera.x=lerp(camera.x,tx,follow);camera.y=lerp(camera.y,ty,follow);
      const ox=cw/2-camera.x*zoom,oy=ch/2-camera.y*zoom;
      const left=-ox/zoom,top=-oy/zoom,right=left+cw/zoom,bottom=top+ch/zoom;
      const visible=(x,y,r)=>x+r>=left && x-r<=right && y+r>=top && y-r<=bottom;
      c.save();c.translate(ox,oy);c.scale(zoom,zoom);
      if(left<1 || top<1 || right>world.width-1 || bottom>world.height-1) {
        c.fillStyle=water;c.fillRect(left-1,top-1,cw/zoom+2,ch/zoom+2);
      }
      const x0=Math.floor(left)-1, y0=Math.floor(top)-1;
      const w=Math.ceil(right)-x0+1, h=Math.ceil(bottom)-y0+1;
      c.drawImage(terrain.layer,x0+terrain.margin,y0+terrain.margin,w,h,x0,y0,w,h);
      roadGuidance(c,route,me,visible);
      const target=mission?deliveryStops.find(s=>s.id===mission.target):null;
      for(const stop of deliveryStops) if(visible(stop.x,stop.y,90)) deliveryZone(c,stop,stop===target,now);
      for(const stop of cargo) if(visible(stop.x,stop.y,40)) cargoBeacon(c,stop.x,stop.y,now);
      for(const item of weapons) if(visible(item.x,item.y,16)) weaponBeacon(c,item);
      for(const patrol of patrols.values()) if(visible(patrol.x,patrol.y,70)) patrolCar(c,patrol,now);
      for(const p of entities.values()) {
        const t=p.target;
        const x=t.mode==='foot'?t.carX:p.x, y=t.mode==='foot'?t.carY:p.y;
        const showCar=visible(x,y,70);
        if(t.mode==='foot'){
          if(showCar) car(c,x,y,t.carAngle,t.hit?'#ffe9d6':t.color,false);
          if(visible(p.x,p.y,12)) walker(c,{...t,x:p.x,y:p.y,angle:p.angle});
        }else if(showCar) car(c,x,y,p.angle,t.hp===0?'#364249':t.hit?'#ffe9d6':t.color,Math.abs(t.speed)>6);
        if(!showCar) continue;
        if(t.shield) {
          c.strokeStyle='rgba(180,237,251,.63)';
          c.lineWidth=1;
          c.beginPath(); c.arc(x,y,21,0,TAU); c.stroke();
        }
        for(let i=0;i<4;i++) box(c,i<t.hp?'#86ddbb':'#633f3a',x-11+i*6,y+14,4,2);
      }
      for(const shot of shots) {
        if(!visible(shot.x,shot.y,18)) continue;
        c.save(); c.translate(shot.x,shot.y); c.rotate(shot.angle);
        box(c,'#f3a44d',-16,-1,15,2); box(c,'#fff6ba',-4,-1.5,6,3);
        c.restore();
      }
      c.restore();
      for(const [id,p] of entities){
        const px=p.x*zoom+ox,py=p.y*zoom+oy;
        if(px<0||py<0||px>cw||py>ch)continue;
        const name=id===myId?'ВЫ':p.target.name;
        c.font='bold 11px Consolas, monospace';
        const width=c.measureText(name).width+12;
        box(c,'rgba(27,41,40,.91)',px-width/2,py-29,width,15);
        stencil(c,name,px,py-21,11,id===myId?'#fff0c1':'#e0ece3','center');
      }
      const nearbyCargo=me&&cargo.reduce((best,s)=>best&&Math.hypot(me.x-best.x,me.y-best.y)<=Math.hypot(me.x-s.x,me.y-s.y)?best:s,null);
      const waypoint=target ? route[1] : nearbyCargo;
      miniBounds=miniMap(me,target,now);
      if(waypoint&&me&&Math.hypot(me.x-waypoint.x,me.y-waypoint.y)>52) {
        waypointArrow(c,waypoint.x*zoom+ox,waypoint.y*zoom+oy,Boolean(target),cw,ch,[miniBounds,...hud]);
      }
    }
    request=requestAnimationFrame(draw);
  }
  request=requestAnimationFrame(draw);
  return {
    setPaused(value) {
      if(paused===value || destroyed) return;
      paused=value;
      if(paused) cancelAnimationFrame(request);
      else request=requestAnimationFrame(draw);
    },
    onMiniMap(x,y) {
      return miniBounds && x>=miniBounds.left && x<=miniBounds.right && y>=miniBounds.top && y<=miniBounds.bottom;
    },
    paintOverview(ctx) {
      ctx.drawImage(terrain.layer,terrain.margin,terrain.margin,world.width,world.height,
                    0,0,ctx.canvas.width,ctx.canvas.height);
    },
    setWorld(w){
      const theme=themes[w.id ?? 'port'];
      const newTerrain=terrainLayer(w,theme), newMini=miniBase(w,theme.mini);
      water=c.createPattern(theme.tile(),'repeat');
      if (terrain) terrain.layer.width=0;
      world=w;terrain=newTerrain;mini=newMini;camera=null;
      motion.clear();
      deliveryStops=w.stops.filter(s=>w.deliveryStops.includes(s.id));
    },
    setFrame(players,id,task,patrolFrame=[],objects={}){
      myId=id; mission=task;
      ({cargo=[],weapons=[],shots=[],route=[]}=objects);
      if (id==null) motion.clear();
      else motion.push(players,patrolFrame,performance.now());
    },
    destroy(){destroyed=true;cancelAnimationFrame(request);observer.disconnect();hudObserver.disconnect();motion.clear();terrain=null;mini=null;}
  };
}
