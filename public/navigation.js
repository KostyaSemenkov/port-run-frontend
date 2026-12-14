// Route along the street grid, including the actual lane occupied by the
// driver and the kerb where the delivery marker is located.
const offset = (coord, roads) => Math.min(...roads.map(v => Math.abs(v-coord)));
const axis = values => [...new Set(values)].sort((a,b) => a-b);

function streetGraph(world, start, end, yard) {
  const {roadsX, roadsY, roadWidth, buildings} = world;
  const radius = start.mode === 'foot' ? 6 : 12;
  const cols = [...roadsX, start.x, end.x], rows = [...roadsY, start.y, end.y];
  // Only if the car is stranded off the grid, include paths around the
  // buildings in its block. The margins match server-side collisions.
  if (yard) {
    const bounds = (v, roads, size) => [roads.filter(r => r < v).at(-1) ?? 0, roads.find(r => r > v) ?? size];
    const [left,right] = bounds(start.x,roadsX,world.width);
    const [top,bottom] = bounds(start.y,roadsY,world.height);
    for (const b of buildings) {
      if (b.x > right || b.y > bottom || b.x+b.w < left || b.y+b.h < top) continue;
      cols.push(b.x-radius, b.x+b.w+radius);
      rows.push(b.y-radius, b.y+b.h+radius);
    }
  }
  const xs = axis(cols).filter(x => x >= radius && x <= world.width-radius);
  const ys = axis(rows).filter(y => y >= radius && y <= world.height-radius);
  const nodes = ys.map(y => xs.map(x => ({x,y,edges:[],cost:[]})));
  function connect(a,b,dir,lateral,across) {
    const street = lateral <= roadWidth/2 || across;
    if ((!street && !yard) || buildings.some(r =>
      a.x < r.x+r.w+radius && b.x > r.x-radius &&
      a.y < r.y+r.h+radius && b.y > r.y-radius)) return;
    // Discourage long stretches hugging the edge of the pavement.
    const weight = !street ? 5 : across || lateral <= roadWidth/4 ? 1 : 1.35;
    const cost = (b.x-a.x+b.y-a.y) * weight;
    a.edges.push({to:b,dir,cost});
    b.edges.push({to:a,dir:dir+2,cost});
  }
  nodes.forEach((row,j) => row.forEach((node,i) => {
    const right = row[i+1], below = nodes[j+1]?.[i];
    // A short lateral move can join the centreline from either lane.
    if (right) connect(node, right, 0, offset(node.y,roadsY),
      roadsX.some(x => Math.max(x-node.x, right.x-x) <= roadWidth/2));
    if (below) connect(node, below, 1, offset(node.x,roadsX),
      roadsY.some(y => Math.max(y-node.y, below.y-y) <= roadWidth/2));
  }));
  const at = p => nodes[ys.indexOf(p.y)]?.[xs.indexOf(p.x)];
  return [at(start),at(end)];
}

// Dijkstra with a separate cost for each incoming direction. Equally short
// itineraries favour fewer turns, especially over immediate U-turns.
function search(start, end, heading) {
  if (!start || !end) return [];
  const queue = [{node:start, dir:heading, cost:0}];
  while (queue.length) {
    const step = queue.pop();
    const {node,dir,cost} = step;
    if (cost > node.cost[dir]) continue;
    if (node === end) {
      const path = [];
      let outgoing;
      for (let s=step; s; s=s.prev) {
        if (!s.prev || s.dir !== outgoing) path.push({x:s.node.x,y:s.node.y});
        outgoing = s.dir;
      }
      return path.reverse();
    }
    for (const edge of node.edges) {
      const turn = dir == null || dir === edge.dir ? 0 : Math.abs(dir-edge.dir) === 2 ? 100 : 36;
      const next = cost + edge.cost + turn;
      if (next >= (edge.to.cost[edge.dir] ?? Infinity)) continue;
      edge.to.cost[edge.dir] = next;
      let i = queue.length;
      while (i && queue[i-1].cost < next) i--;
      queue.splice(i,0,{node:edge.to,dir:edge.dir,cost:next,prev:step});
    }
  }
  return [];
}

export function createNavigation(world) {
  let lastKey, lastRoute;
  return (driver,target) => {
    if (!driver || !target || Math.hypot(driver.x-target.x,driver.y-target.y) <= 52) return [];
    const heading = driver.mode === 'car'
      ? (Math.round(driver.angle/(Math.PI/2)) + (driver.speed < 0 ? 2 : 0) + 4) % 4 : null;
    const key = [driver.x,driver.y,heading,driver.mode,target.x,target.y].join(',');
    if (key === lastKey) return lastRoute;
    lastKey = key;
    lastRoute = search(...streetGraph(world,driver,target,false),heading);
    if (!lastRoute.length) lastRoute = search(...streetGraph(world,driver,target,true),heading);
    return lastRoute;
  };
}
