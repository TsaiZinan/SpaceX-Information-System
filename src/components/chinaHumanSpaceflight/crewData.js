import missions from './missions.json';

export { missions };
export const verifiedAt = '2026-12-01T04:00:00Z';

// A landing belongs to a person. The spacecraft they left Earth in may return without them.
export function getCrewStats(records, nowMs = Date.parse(verifiedAt)) {
  const cutoff = Math.min(nowMs, Date.parse(verifiedAt));
  const people = new Map();
  for (const mission of records) {
    const start = Date.parse(mission.launch);
    if (start > cutoff) continue;
    for (const name of mission.crew) {
      const seat = mission.personOverrides?.[name];
      const landing = seat && 'landing' in seat ? seat.landing : mission.landing;
      const landedAt = landing ? Date.parse(landing) : null;
      const active = landedAt === null || landedAt > cutoff;
      const end = active ? null : landedAt;
      const durationMs = (active ? cutoff : end) - start;
      const returnVehicle = active ? null : seat?.returnVehicle || mission.returnVehicle;
      if (!people.has(name)) people.set(name, { name, totalMs: 0, longestMs: 0, active: false, flights: [] });
      const person = people.get(name);
      person.flights.push({ mission, start, end, durationMs, active, landing: active ? null : landing, returnVehicle });
      person.totalMs += durationMs;
      person.longestMs = Math.max(person.longestMs, durationMs);
      person.active = person.active || active;
    }
  }
  for (const person of people.values()) person.flights.sort((a, b) => b.start - a.start);
  return [...people.values()].sort((a, b) => b.totalMs - a.totalMs || a.name.localeCompare(b.name, 'zh-CN'));
}

export function formatDuration(ms) {
  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  return [days && days + '天', hours && hours + '小时', minutes && minutes + '分'].filter(Boolean).join(' ') || '0分';
}
