// Calendar dates in the device's local timezone. UTC here only numbers days,
// so a daylight-saving change cannot turn one calendar day into two.
export function dayNumber(now = new Date()) {
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
}

export const goals = [3, 5, 10, 20];
export const titles = ['첫 컴파일', '디버거', '코드 수집가', '끝까지 읽는 힘', '시험장 정복', '우리의 앨범', '삼일의 약속', '일주일의 동행'];

export function decodeActivity(raw) {
  const activity = { goal: 5, title: '', day: 0, ids: [], streak: 0, best: 0, recent: {} };
  if (!raw || typeof raw !== 'object') return activity;
  if (goals.includes(raw.goal)) activity.goal = raw.goal;
  if (titles.includes(raw.title)) activity.title = raw.title;
  if (Number.isSafeInteger(raw.day) && raw.day > 0 && raw.day < 100000000) activity.day = raw.day;
  if (Array.isArray(raw.ids)) activity.ids = [...new Set(raw.ids.filter(id => typeof id === 'string' && id))];
  if (Number.isSafeInteger(raw.streak) && raw.streak > 0 && raw.streak <= activity.day) activity.streak = raw.streak;
  activity.best = Number.isSafeInteger(raw.best) ? Math.max(activity.streak, raw.best) : activity.streak;
  for (let i = 1; i <= 6; i++) {
    const n = raw.recent?.[activity.day - i];
    if (Number.isSafeInteger(n) && n > 0) activity.recent[activity.day - i] = n;
  }
  return activity;
}

export function noteAttempt(log, id, today = dayNumber()) {
  if (log.day !== today) {
    const prior = log.day;
    if (log.ids.length) log.recent[prior] = log.ids.length;
    for (const d of Object.keys(log.recent)) {
      if (+d < today - 6 || +d >= today) delete log.recent[d];
    }
    log.streak = prior === today - 1 ? log.streak + 1 : 1;
    log.best = Math.max(log.best, log.streak);
    log.ids = [];
    log.day = today;
  }
  if (!log.ids.includes(id)) log.ids.push(id);
}

export function activityStats(log = decodeActivity(), today = dayNumber()) {
  const count = log.day === today ? log.ids.length : 0;
  const streak = [today,today-1].includes(log.day) ? log.streak : 0;
  const days = Array.from({ length:7 }, (_, i) => {
    const d = today - 6 + i;
    const n = d === log.day ? log.ids.length : log.recent[d] || 0;
    return { label: '일월화수목금토'[new Date(d * 86400000).getUTCDay()], n };
  });
  return { count, streak, best:log.best, goal:log.goal, days };
}
