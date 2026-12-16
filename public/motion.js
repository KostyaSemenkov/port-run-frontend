// The server simulates at 20 Hz. Space samples by that clock, correcting
// drift gradually so a pair of packets arriving together isn't a speed boost.
const TICK = 50;
const clamp = (v,lo,hi) => Math.min(hi,Math.max(lo,v));
const arc = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));

export function createMotion() {
  const players = new Map(), patrols = new Map();
  let time, displayed;

  function clear() {
    players.clear();
    patrols.clear();
    time = displayed = undefined;
  }

  function update(group, frame, shift) {
    const seen = new Set();
    for (const target of frame) {
      const {id,x,y,angle,mode} = target;
      seen.add(id);
      let p = group.get(id);
      if (!p || mode !== p.target.mode || Math.hypot(x-p.target.x,y-p.target.y)>90) {
        // A respawn or getting out of a car isn't part of the previous path.
        p = {x,y,angle,samples:[],dx:0,dy:0,da:0};
        group.set(id,p);
      }
      p.target = target;
      const s = p.samples;
      if (shift) for (const point of s) point.time += shift;
      s.push({time,x,y,angle});
      if (s.length>7) s.shift();
      if (s.length>1 && displayed!==undefined && (shift || displayed>s.at(-2).time)) {
        // A late sample revised a position we already rendered. Keep that
        // frame continuous and fade just the prediction error, not velocity.
        const old = pose(s,displayed);
        p.dx = p.x-old.x;
        p.dy = p.y-old.y;
        p.da = arc(old.angle,p.angle);
      }
    }
    for (const id of group.keys()) if (!seen.has(id)) group.delete(id);
  }

  function push(people, cars, now) {
    const expected = time === undefined ? now : time+TICK;
    const next = expected + clamp((now-expected)*.08,-3,3);
    // Rebase a burst as a group. Don't play an unbounded queue of stale
    // states, or discard the position already visible on screen.
    time = clamp(next,now-20,now+160);
    update(players,people,time-next);
    update(patrols,cars,time-next);
  }

  function sample(now) {
    const at = now-TICK;
    const elapsed = Math.max(0,at-(displayed ?? at));
    const decay = Math.exp(-elapsed/100);
    displayed = at;
    for (const group of [players,patrols]) for (const p of group.values()) {
      const pos = pose(p.samples,at);
      const error = Math.hypot(p.dx,p.dy);
      // For long stalls bound the correction to roughly one car's top
      // speed. A background tab should resume directly at the latest pose.
      const keep = elapsed>250 ? 0 : Math.max(decay,1-elapsed*.27/Math.max(1,error));
      p.dx *= keep;
      p.dy *= keep;
      p.da *= keep;
      p.x = pos.x+p.dx;
      p.y = pos.y+p.dy;
      p.angle = pos.angle+p.da;
      // An old correction must not push the prediction past its last
      // possible point and then pull the car backwards during a stall.
      const b = p.samples.at(-1), a = p.samples.at(-2);
      if (a && at>b.time) {
        const vx=b.x-a.x, vy=b.y-a.y;
        if ((p.x-b.x)*vx+(p.y-b.y)*vy > vx*vx+vy*vy) {
          p.x=b.x+vx;
          p.y=b.y+vy;
        }
      }
    }
  }

  return {players,patrols,clear,push,sample};
}

function pose(samples, at) {
  if (samples.length===1 || at<=samples[0].time) return samples[0];
  let i = 1;
  while (i<samples.length-1 && at>samples[i].time) i++;
  const a = samples[i-1], b = samples[i];
  // Extrapolate at most one server tick when the next packet is late.
  const f = Math.min(2,(at-a.time)/(b.time-a.time));
  return {x:a.x+(b.x-a.x)*f, y:a.y+(b.y-a.y)*f, angle:a.angle+arc(a.angle,b.angle)*f};
}
