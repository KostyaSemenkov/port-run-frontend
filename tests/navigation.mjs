// Run with Node 22+ from a checkout with the backend maps in ../backend.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createNavigation} from '../public/navigation.js';

const maps = ['world','neon','polar'].map(name =>
  JSON.parse(readFileSync(new URL('../../backend/'+name+'.json', import.meta.url),'utf8')));
const xy = ({x,y}) => ({x,y});
const car = (x,y,angle=0) => ({x,y,angle,mode:'car',speed:110});

function check(world,path,start,end,streetOnly=true) {
  if (Math.hypot(start.x-end.x,start.y-end.y)<=52) return assert.deepEqual(path,[]);
  assert.deepEqual(path[0],xy(start));
  assert.deepEqual(path.at(-1),xy(end));
  for (let i=1; i<path.length; i++) {
    const a=path[i-1], b=path[i];
    assert.ok((a.x===b.x)!==(a.y===b.y),'nonzero axis-aligned leg');
    const left=Math.min(a.x,b.x), right=Math.max(a.x,b.x);
    const top=Math.min(a.y,b.y), bottom=Math.max(a.y,b.y);
    const r=start.mode==='foot'?6:12;
    assert.ok(!world.buildings.some(box => left < box.x+box.w+r && right > box.x-r &&
      top < box.y+box.h+r && bottom > box.y-r),'clears buildings');
    if (streetOnly) assert.ok(
      world.roadsX.some(x=>Math.max(x-left,right-x)<=world.roadWidth/2) ||
      world.roadsY.some(y=>Math.max(y-top,bottom-y)<=world.roadWidth/2),
      JSON.stringify({a,b}));
  }
}

for (const world of maps) {
  test(world.id+' / streets, starts, intersections and all five destinations', () => {
    const nav=createNavigation(world);
    const starts=world.spawns.map(p=>car(p.x,p.y));
    for (const x of world.roadsX) for (const y of world.roadsY) {
      starts.push(car(x,y));
      if (x<world.roadsX.at(-1)) starts.push(car(x+110,y-22));
      if (y>world.roadsY[0]) starts.push(car(x-22,y-115,-Math.PI/2));
    }
    for (const goal of world.stops.filter(p=>world.deliveryStops.includes(p.id))) {
      for (const start of starts) check(world,nav(start,goal),start,goal);
      assert.deepEqual(nav(car(goal.x+52,goal.y),goal),[]);
    }
  });
}

test('passed turn, wrong street, lost cargo and new destination', () => {
  const world=maps[0], nav=createNavigation(world);
  const goal=world.stops.find(p=>p.id==='arcade');
  const before=car(1200,900), missed=car(1800,1060,Math.PI/2);
  assert.deepEqual(nav(before,goal),[xy(before),{x:1400,y:900},xy(goal)]);
  const rerouted=nav(missed,goal);
  check(world,rerouted,missed,goal);
  assert.ok(!rerouted.some(p=>p.x===1200));
  assert.equal(nav(missed,goal),rerouted);
  assert.deepEqual(nav(missed,null),[]);
  const next=world.stops.find(p=>p.id==='customs');
  check(world,nav(missed,next),missed,next);
});

test('the way out of a courtyard avoids walls', () => {
  const world=maps[0], nav=createNavigation(world);
  const start=car(400,370), end=world.stops.find(p=>p.id==='market');
  check(world,nav(start,end),start,end,false);
});
