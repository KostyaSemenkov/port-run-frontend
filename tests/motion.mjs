import test from 'node:test';
import assert from 'node:assert/strict';
import {createMotion} from '../public/motion.js';

const car = (x,angle=0,mode='car') => Object.freeze({id:'a',x,y:40,angle,mode});
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);

function drive(hz,times) {
  const motion=createMotion(), positions=[];
  let n=0;
  for (let i=0;i<times.at(-1)*hz/1000;i++) {
    const t=i*1000/hz;
    while (n<times.length && times[n]<=t+.00001) {
      const actor=car(10*n);
      motion.push([actor],[actor],times[n++]);
    }
    motion.sample(t);
    const x=motion.players.get('a').x;
    near(motion.patrols.get('a').x,x);
    positions.push(x);
  }
  return positions.slice(1).map((x,i)=>x-positions[i]);
}

for (const hz of [30,60,120,144]) {
  test(`20 Hz snapshots give constant velocity at ${hz} Hz`,()=>{
    const steps=drive(hz,Array.from({length:101},(_,i)=>i*50));
    for (const step of steps.slice(hz)) near(step,200/hz);
  });
}

test('ordinary jitter does not turn into surges in velocity',()=>{
  const delays=[0,18,10,35,0,7,8,2];
  const steps=drive(60,Array.from({length:101},(_,i)=>i*50+delays[i%delays.length])).slice(60);
  const rms=Math.sqrt(steps.reduce((sum,x)=>sum+(x-200/60)**2,0)/steps.length);
  assert.ok(rms<.12);
});

test('delayed bursts catch up without a teleport or a backward step',()=>{
  const times=[0,50,100,450,450,451,451,452,452,452,502,1400];
  for (let i=0;i<26;i++) times.push(1401+i/3);
  times.push(1500,1550,1600,1650,1700,1750,1800,1850,1900,1950,2000,2050,2100);
  const steps=drive(60,times);
  assert.ok(Math.min(...steps)>-1e-6);
  assert.ok(Math.max(...steps)<9);
});

test('interpolation follows the short arc and prediction stops after one tick',()=>{
  const motion=createMotion();
  motion.push([car(0,2*Math.PI-.1)],[],0);
  motion.push([car(10,.1)],[],50);
  motion.sample(75);
  const player=motion.players.get('a');
  near(player.x,5);
  near(Math.cos(player.angle),1);
  motion.sample(200);
  near(player.x,20);
  motion.sample(5000);
  near(player.x,20);
  near(player.target.x,10);
});

test('stop, respawn, dismount, disconnect and level change reset stale movement',()=>{
  const motion=createMotion();
  motion.push([car(5)],[car(2)],0);
  motion.push([car(15)],[],50);
  motion.push([car(15)],[],100);
  motion.sample(180);
  near(motion.players.get('a').x,15);
  assert.equal(motion.patrols.size,0);
  motion.push([car(25,0,'foot')],[],200);
  motion.sample(205);
  near(motion.players.get('a').x,25);
  motion.push([car(25,0,'wreck')],[],250);
  motion.push([car(1200)],[],300);
  motion.sample(301);
  near(motion.players.get('a').x,1200);
  motion.push([car(1700)],[],350);
  motion.sample(351);
  near(motion.players.get('a').x,1700);
  motion.push([],[],400);
  assert.equal(motion.players.size,0);
  motion.clear();
  motion.push([car(0)],[],5000);
  motion.sample(5001);
  near(motion.players.get('a').x,0);
});
