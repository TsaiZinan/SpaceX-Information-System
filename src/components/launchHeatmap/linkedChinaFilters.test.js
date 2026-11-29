import { filterCalendar, getLinkedOptions, readChinaCalendar } from './chinaCalendarFeed';

const calendar = readChinaCalendar({
  schema_version: 1, country_code: 'CHN', source: 'Launch Library 2',
  coverage: { complete: true, through: '2025-01-02' }, updated_at: '2025-01-03T00:00:00Z',
  total_launches: 10,
  days: [
    { date: '2025-01-01', success: 1, failure: 1, unknown: 1 },
    { date: '2025-01-02', success: 6, failure: 1, unknown: 0 },
  ],
  breakdown: {
    version: 1,
    companies: {
      a: { name: 'A', sector: 'state' }, b: { name: 'B', sector: 'private' }, c: { name: 'C', sector: 'private' },
    },
    models: {
      x1: { name: 'X1', family: 'X' }, x2: { name: 'X2', family: 'X' }, y1: { name: 'Y1', family: 'Y' },
    },
    rows: [
      ['2025-01-01', 'a', 'x1', 1, 1, 0], ['2025-01-01', 'b', 'x2', 0, 0, 1],
      ['2025-01-02', 'a', 'x2', 2, 0, 0], ['2025-01-02', 'b', 'y1', 1, 1, 0],
      ['2025-01-02', 'c', 'y1', 3, 0, 0],
    ],
  },
});
const { breakdown } = calendar;
const state = breakdown.companies.items.get('a');
const independent = breakdown.companies.items.get('b');

test('a company narrows the family and variant list, while choosing a variant narrows its providers', () => {
  const companies = new Map([[state, null]]);
  const models = new Map([['X', new Set(['x2'])]]);
  const options = getLinkedOptions(breakdown, { companies, models });
  expect([...options.models.keys()]).toEqual(['X']);
  expect(options.models.get('X')).toEqual({ count: 4, options: [
    { id: 'x1', name: 'X1', count: 2 }, { id: 'x2', name: 'X2', count: 2 },
  ] });
  expect(options.companies.get(independent)).toEqual({ count: 1, options: [{ id: 'b', name: 'B', count: 1 }] });
  expect(options.companies.get(state).count).toBe(2);
  expect(filterCalendar(calendar, companies, models).total).toBe(2);
});

test('selected items with no remaining matches can be removed, including whole families', () => {
  const companies = new Map([[independent, new Set(['c'])]]);
  const models = new Map([['X', new Set(['x1'])]]);
  const options = getLinkedOptions(breakdown, { companies, models });
  expect(options.companies.get(independent)).toEqual({ count: 0, options: [{ id: 'c', name: 'C', count: 0 }] });
  expect(options.models.get('X')).toEqual({ count: 0, options: [{ id: 'x1', name: 'X1', count: 0 }] });
  expect(options.models.get('Y').count).toBe(3);

  const family = getLinkedOptions(breakdown, { companies, models: new Map([['X', null]]) });
  expect(family.models.get('X')).toEqual({ count: 0, options: [] });
});

test('clearing one side restores available options, while an explicitly empty side matches none', () => {
  const oneSide = getLinkedOptions(breakdown, { companies: null, models: new Map([['Y', null]]) });
  expect([...oneSide.companies.keys()]).toEqual([independent]);
  expect(oneSide.companies.get(independent).options.map(option => option.id)).toEqual(['b', 'c']);
  expect(getLinkedOptions(breakdown, { companies: new Map(), models: null }).models.size).toBe(0);

  const any = getLinkedOptions(breakdown, { companies: null, models: null });
  expect([...any.models.values()].map(group => group.count)).toEqual([5, 5]);
  expect([...any.companies.values()].map(group => group.count)).toEqual([4, 6]);
});

const day = '2025-01-02';
const detailSnapshot = {
  schema_version: 1, country_code: 'CHN', source: 'Launch Library 2',
  coverage: { complete: true, through: day }, updated_at: '2025-01-03T00:00:00Z', total_launches: 3,
  days: [{ date: day, success: 1, failure: 1, unknown: 1 }],
  breakdown: {
    version: 1, companies: { a: { name: 'A', sector: 'state' }, b: { name: 'B', sector: 'private' } },
    models: { x: { name: 'X1', family: 'X' }, y: { name: 'Y1', family: 'Y' } },
    rows: [[day, 'a', 'x', 1, 0, 1], [day, 'b', 'y', 0, 1, 0]],
  },
  launches: [
    { id: '1', date: day, company: 'a', model: 'x', outcome: 'unknown' },
    { id: '2', date: day, company: 'a', model: 'x', outcome: 'success', name: 'Second', time: '12:45:32' },
    { id: '3', date: day, company: 'b', model: 'y', outcome: 'failure', name: 'First', time: '00:00', site: 'Site B' },
  ],
};

test('each day lists matching missions in UTC order, preserving precision and missing fields', () => {
  const parsed = readChinaCalendar(detailSnapshot);
  const all = parsed.days.get(day).launches;
  expect(all.map(x => x.id)).toEqual(['3', '2', '1']);
  expect(all[0]).toMatchObject({ name: 'First', company: 'B', model: 'Y1', site: 'Site B', time: day + 'T00:00Z' });
  expect(all[1].time).toBe(day + 'T12:45:32Z');
  expect(all[2].time).toBeUndefined();
  const filtered = filterCalendar(parsed, new Map([['国家队', null]]), new Map([['X', new Set(['x'])]]));
  expect(filtered.days.get(day).launches.map(x => x.id)).toEqual(['2', '1']);
  expect(parsed.days.get(day).launches).toHaveLength(3);
});

test('rejects missing, duplicate and misclassified detail records even when the daily total is unchanged', () => {
  const [one, two, three] = detailSnapshot.launches;
  for (const launches of [
    [one, two], [one, { ...two, id: one.id }, three], [one, { ...two, outcome: 'failure' }, three],
    [one, { ...two, company: 'b', model: 'y' }, three], [one, two, { ...three, time: '24:00' }],
  ]) {
    expect(() => readChinaCalendar({ ...detailSnapshot, launches })).toThrow();
  }
});
