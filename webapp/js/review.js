// No dependencies on browser APIs. Timestamps are milliseconds since the epoch.
const intervals = [0, 1, 3, 7, 14, 30];
export function nextReview(previous, ok, now = Date.now()) {
  const attempts = (previous?.attempts ?? 0) + 1;
  const hits = (previous?.hits ?? 0) + Number(ok);
  if (ok && previous?.level && previous.due > now) {
    return { attempts, hits, level: previous.level, due: previous.due };
  }
  const level = ok ? Math.min((previous?.level ?? 0) + 1, intervals.length - 1) : 0;
  return { attempts, hits, level, due: now + intervals[level] * 86400000 };
}

export function reviewQueue(index, records, now = Date.now()) {
  return Object.keys(index).filter(id => {
    const r = records[id];
    return r && (!r.correct || !r.due || r.due <= now);
  }).sort((a, b) => Number(records[a].correct) - Number(records[b].correct)
    || (records[a].due || 0) - (records[b].due || 0));
}
