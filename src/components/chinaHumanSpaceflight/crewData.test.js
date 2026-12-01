import { formatDuration, getCrewStats, missions, verifiedAt } from './crewData';

test('the December 2026 archive reconciles the crewed launches, people and seats flown', () => {
  const asOf = Date.parse('2026-12-01T04:00:00Z');
  const flights = missions.filter(mission => Date.parse(mission.launch) <= asOf);
  const people = getCrewStats(missions, asOf);
  expect(flights).toHaveLength(18);
  expect(people).toHaveLength(32);
  expect(people.reduce((sum, p) => sum + p.flights.length, 0)).toBe(50);
  expect(people.filter(p => p.active).map(p => p.name).sort()).toEqual(['朱杨柱', '武毅', '汤洪波'].sort());
  for (const person of people) {
    expect(person.totalMs).toBe(person.flights.reduce((sum, f) => sum + f.durationMs, 0));
    person.flights.slice(1).forEach((flight, index) => {
      expect(flight.end).not.toBeNull();
      expect(flight.end).toBeLessThanOrEqual(person.flights[index].start);
    });
  }
});

test('uses the personal landing and excludes the time between flights', () => {
  const people = getCrewStats(missions, Date.parse('2026-12-01T04:00:00Z'));
  const guest = people.find(p => p.name === '穆罕默德·齐尚·阿里');
  expect(guest.flights).toHaveLength(1);
  expect(guest.flights[0]).toMatchObject({ active: false, returnVehicle: '神舟二十三号', mission: { number: 24 } });
  expect(formatDuration(guest.totalMs)).toBe('4天 21小时 3分');
  const zhu = people.find(p => p.name === '朱杨柱');
  expect(zhu.flights.map(f => [f.mission.number, f.active])).toEqual([[23, true], [16, false]]);
  expect(formatDuration(people.find(p => p.name === '杨利伟').totalMs)).toBe('21小时 23分');
});

test('caps open intervals at verification and omits launches after a historical cutoff', () => {
  expect(getCrewStats(missions, Date.parse(verifiedAt) + 86400000)).toEqual(getCrewStats(missions));
  expect(getCrewStats(missions, Date.parse('2003-10-15T00:59:00Z'))).toEqual([]);
});
