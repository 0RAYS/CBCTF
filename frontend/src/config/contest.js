export const DEFAULT_CONTEST_IMAGE =
  'https://images.unsplash.com/photo-1562813733-b31f71025d54?q=80&w=2069&auto=format&fit=crop';

export function getContestStatus(contest, nowMs = Date.now()) {
  // A paused contest only stops scoring when it is resumed, so it never ends.
  if (contest.paused) return 'paused';

  const start = new Date(contest.start).getTime();
  const end = start + contest.duration * 1000;

  if (nowMs < start) return 'upcoming';
  if (nowMs > end) return 'ended';
  return 'active';
}

export function getContestTimeRange(startTime, durationSeconds) {
  const startDate = new Date(startTime);
  const endDate = new Date(startDate.getTime() + durationSeconds * 1000);
  return { startTime: startDate.toISOString(), endTime: endDate.toISOString() };
}
