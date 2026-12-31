import {expect, test} from "bun:test";
import {photoQueue} from "./photoQueue";
import type {Tile} from "./geo";

test("moving the plan never requests the same pending or loaded picture twice",async()=>{
  const keys=Array.from({length:10},(_,i):Tile=>[19,i,1]);
  const calls:number[]=[], done:(()=>void)[]=[];
  const queue=photoQueue(async ([,x])=>{
    calls.push(x);
    await new Promise<void>(resolve=>{done[x]=resolve;});
    return {photo:"image"+x,source:"test",credit:"credit"};
  },()=>{});
  queue.show(keys);
  expect(calls).toHaveLength(4);
  queue.show([...keys].reverse());
  expect(calls).toHaveLength(4);
  done[0]();
  await Bun.sleep(0);
  expect(calls.at(-1)).toBe(9);
  queue.show([]);
  for (const x of calls) done[x]();
  await Bun.sleep(0);
  expect(calls).toHaveLength(5);
  queue.show(keys);
  expect(new Set(calls).size).toBe(calls.length);
  expect(calls).toHaveLength(9);
  queue.close();
});

test("one failed load can retry without reloading successful tiles or filling empty coverage with guesses",async()=>{
  const calls:number[]=[], keys:Tile[]=[[19,0,1],[19,1,1],[19,2,1]];
  const queue=photoQueue(async ([,x])=>{
    calls.push(x);
    if (!x) return null;
    if (x===1 && calls.length<=3) throw new Error("offline");
    return {photo:"image"+x,source:"test",credit:"credit"};
  },()=>{});
  queue.show(keys);
  await Bun.sleep(0);
  expect(calls).toEqual([0,1,2]);
  queue.show(keys);
  await Bun.sleep(0);
  expect(calls).toEqual([0,1,2,1]);
  queue.close();
});
