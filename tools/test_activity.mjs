import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activityStats, dayNumber, decodeActivity, noteAttempt, titles } from '../webapp/js/activity.js';
import { fromDict, state, saveAuto, createBackup, restoreBackup } from '../webapp/js/state.js';

test('local midnight, duplicate answers and calendar boundaries', () => {
  const d = dayNumber(new Date(2026,11,31,23,59));
  assert.equal(dayNumber(new Date(2027,0,1)),d+1);
  const log = decodeActivity();
  for (const id of ['a','b','a']) noteAttempt(log,id,d);
  assert.equal(activityStats(log,d).count,2);
  assert.equal(activityStats(log,d+1).count,0);
  assert.equal(activityStats(log,d+1).streak,1);
  for (let i=1; i<=6; i++) noteAttempt(log,'a',d+i);
  assert.deepEqual(activityStats(log,d+6).days.map(x=>x.n),[2,1,1,1,1,1,1]);
  assert.equal(activityStats(log,d+8).streak,0);
  noteAttempt(log,'a',d+8);
  assert.equal(log.streak,1);
  assert.equal(log.best,7);
  assert.deepEqual(activityStats(log,d+8).days.map(x=>x.n),[1,1,1,1,1,0,1]);
});

test('activity survives backup and clears on legacy load', () => {
  const store = new Map();
  globalThis.localStorage = { getItem:k=>store.get(k)??null, setItem:(k,v)=>store.set(k,v), removeItem:k=>store.delete(k) };
  const log = decodeActivity({ goal:10, title:titles[0] });
  noteAttempt(log,'abc');
  fromDict({ activity: log, bond_choices:{0:0, 35:1, 55:8, 105:1}, ending_replies:['c_part1_0','c_part1_0','cpp_part2_1','bad'] });
  saveAuto();
  const backup = createBackup();
  fromDict({exp:10});
  assert.equal(state.activity,undefined);
  assert.equal(state.ending_replies,undefined);
  assert.equal(state.bond_choices,undefined);
  restoreBackup(backup);
  assert.deepEqual(state.ending_replies,['c_part1_0','cpp_part2_1']);
  assert.deepEqual(state.activity,log);
  assert.deepEqual(state.bond_choices,{0:0,35:1});
  assert.deepEqual(decodeActivity({goal:-1,title:'bad'}),decodeActivity());
});
