// node --test tools/test_review.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { nextReview, reviewQueue } from '../webapp/js/review.js';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 12);

test('first answers initialize the schedule and counters', () => {
  assert.deepEqual(nextReview(undefined, false, NOW), {
    due: NOW, level: 0, attempts: 1, hits: 0,
  });
  assert.deepEqual(nextReview(undefined, true, NOW), {
    due: NOW + DAY, level: 1, attempts: 1, hits: 1,
  });
});

test('a correct answer at each deadline advances the interval and caps at 30 days', () => {
  let now = NOW;
  let previous;
  for (const [i, days] of [1, 3, 7, 14, 30, 30].entries()) {
    const result = nextReview(previous, true, now);
    assert.deepEqual(result, {
      due: now + days * DAY, level: Math.min(i + 1, 5), attempts: i + 1, hits: i + 1,
    });
    previous = { ...result, correct: true };
    now = result.due;
  }
});

test('early practice counts without moving the deadline, late practice starts from today', () => {
  const previous = { correct: true, due: NOW, level: 2, attempts: 4, hits: 3 };
  const early = nextReview(previous, true, NOW - 1);
  assert.deepEqual(early, { due: NOW, level: 2, attempts: 5, hits: 4 });
  assert.deepEqual(nextReview({ ...early, correct: true }, true, NOW + 2 * DAY), {
    due: NOW + 9 * DAY, level: 3, attempts: 6, hits: 5,
  });
});

test('a mistake immediately resets even a mastered question, then recovery starts at one day', () => {
  const mastered = { correct: true, due: NOW + 30 * DAY, level: 5, attempts: 7, hits: 6 };
  const missed = nextReview(mastered, false, NOW);
  assert.deepEqual(missed, { due: NOW, level: 0, attempts: 8, hits: 6 });
  assert.deepEqual(nextReview({ ...missed, correct: false }, true, NOW), {
    due: NOW + DAY, level: 1, attempts: 9, hits: 7,
  });
});

test('legacy correct answers start at level one when reviewed', () => {
  const legacy = { correct: true, chosen: 2, rewarded: true };
  const result = nextReview(legacy, true, NOW);
  assert.equal(result.level, 1);
  assert.equal(result.due, NOW + DAY);
});

test('queue prioritizes mistakes, sorts each group by deadline, and includes the deadline itself', () => {
  const index = Object.fromEntries(
    ['due', 'recentMiss', 'future', 'olderMiss', 'unseen', 'overdue'].map(id => [id, { id }])
  );
  const records = {
    recentMiss: { correct: false, due: NOW },
    due: { correct: true, due: NOW },
    removed: { correct: false, due: NOW - DAY },
    olderMiss: { correct: false, due: NOW - DAY },
    future: { correct: true, due: NOW + 1 },
    overdue: { correct: true, due: NOW - 8 * DAY },
  };
  assert.deepEqual(reviewQueue(index, records, NOW), ['olderMiss', 'recentMiss', 'overdue', 'due']);
  assert.deepEqual(reviewQueue(index, {}, NOW), []);
});

test('legacy records are eligible, unanswered questions are excluded, and there is no batch cap', () => {
  const ids = Array.from({ length: 80 }, (_, i) => 'q' + i);
  const index = Object.fromEntries([...ids, 'unseen'].map(id => [id, { id }]));
  const records = Object.fromEntries(ids.map((id, i) => [id, { chosen: 0, correct: i % 2 === 0 }]));
  const queue = reviewQueue(index, records, NOW);
  assert.equal(queue.length, ids.length);
  assert.deepEqual(new Set(queue), new Set(ids));
  assert.ok(queue.slice(0, 40).every(id => !records[id].correct));
});
