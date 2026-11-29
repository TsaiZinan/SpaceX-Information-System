const sources = ['china/launch-calendar.json', 'china/launch-calendar-filtered.json'].flatMap(file => [
  'https://raw.githubusercontent.com/TsaiZinan/ll2-DATA/main/' + file,
  'https://cdn.jsdelivr.net/gh/TsaiZinan/ll2-DATA@main/' + file,
]);
const sectorNames = { state: '国家队', private: '民营', unknown: '未归类' };
const collator = new Intl.Collator('zh-CN', { numeric: true });
const numerals = '零一二三四五六七八九';

function longMarchNumber(family) {
  const match = /^长征([一二三四五六七八九十]+)号/.exec(family);
  if (!match) return null;
  const digits = match[1];
  if (!digits.includes('十')) return numerals.indexOf(digits);
  const [tens, ones] = digits.split('十');
  return (tens ? numerals.indexOf(tens) : 1) * 10 + (ones ? numerals.indexOf(ones) : 0);
}

function familyOrder([a], [b]) {
  const left = longMarchNumber(a);
  const right = longMarchNumber(b);
  if (left !== null || right !== null) return (left ?? Infinity) - (right ?? Infinity) || collator.compare(a, b);
  return collator.compare(a, b);
}

function catalogue(dictionary, groupName) {
  if (!dictionary || typeof dictionary !== 'object' || Array.isArray(dictionary)) throw new Error('Invalid filter catalogue');
  const items = new Map();
  const groups = new Map();
  for (const [id, item] of Object.entries(dictionary)) {
    const group = groupName(item);
    if (!id || !item || typeof item.name !== 'string' || !item.name.trim() ||
        typeof group !== 'string' || !group.trim()) throw new Error('Invalid filter option');
    items.set(id, group);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push({ id, name: item.name });
  }
  groups.forEach(options => options.sort((a, b) => collator.compare(a.name, b.name)));
  return { items, groups };
}

function readBreakdown(data, days) {
  if (!data) return null;
  if (data.version !== 1 || !Array.isArray(data.rows)) throw new Error('Invalid filter data');
  const companies = catalogue(data.companies, item => sectorNames[item?.sector]);
  const models = catalogue(data.models, item => item?.family);
  const perDay = new Map();
  const seen = new Set();
  for (const row of data.rows) {
    if (!Array.isArray(row) || row.length !== 6) throw new Error('Invalid filter row');
    const [date, company, model, success, failure, unknown] = row;
    const key = JSON.stringify([date, company, model]);
    if (!days.has(date) || !companies.items.has(company) || !models.items.has(model) || seen.has(key) ||
        ![success, failure, unknown].every(n => Number.isSafeInteger(n) && n >= 0) || (!success && !failure && !unknown)) {
      throw new Error('Invalid filter counts');
    }
    seen.add(key);
    if (!perDay.has(date)) perDay.set(date, { success: 0, failure: 0, unknown: 0 });
    const total = perDay.get(date);
    total.success += success;
    total.failure += failure;
    total.unknown += unknown;
  }
  for (const [date, day] of days) {
    const counted = perDay.get(date);
    if (!counted || counted.success !== day.success || counted.failure !== day.failure || counted.unknown !== day.unknown) {
      throw new Error('Filter counts do not match calendar');
    }
  }
  companies.groups = new Map(Object.values(sectorNames).filter(group => companies.groups.has(group))
    .map(group => [group, companies.groups.get(group)]));
  models.groups = new Map([...models.groups].sort(familyOrder));
  return { companies, models, rows: data.rows };
}

function matches(selection, items, id) {
  if (selection === null) return true;
  const children = selection.get(items.get(id));
  return children === null || (children && children.has(id));
}

const outcomes = ['success', 'failure', 'unknown'];

function attachLaunches(records, days, breakdown, catalogues, total) {
  if (!breakdown || !Array.isArray(records) || records.length !== total) {
    throw new Error('Incomplete launch details');
  }
  const remaining = new Map(breakdown.rows.map(([date, company, model, ...counts]) =>
    [JSON.stringify([date, company, model]), counts]));
  const seen = new Set();
  for (const record of records) {
    const { id, date, company, model, outcome, name, time, site } = record || {};
    const counts = remaining.get(JSON.stringify([date, company, model]));
    const index = outcomes.indexOf(outcome);
    if (typeof id !== 'string' || !id.trim() || seen.has(id) || !counts || index < 0 || !counts[index] ||
        [name, site].some(value => value != null && (typeof value !== 'string' || !value.trim())) ||
        (time != null && (typeof time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time)))) {
      throw new Error('Invalid or inconsistent launch details');
    }
    counts[index]--;
    seen.add(id);
    const day = days.get(date);
    if (!day.launches) day.launches = [];
    day.launches.push({
      id, name, outcome, site, time: time ? date + 'T' + time + 'Z' : undefined,
      companyId: company, company: catalogues.companies[company].name,
      modelId: model, model: catalogues.models[model].name,
    });
  }
  for (const day of days.values()) {
    day.launches.sort((a, b) => {
      if (!a.time || !b.time) return Number(!a.time) - Number(!b.time) || collator.compare(a.id, b.id);
      return Date.parse(a.time) - Date.parse(b.time) || collator.compare(a.id, b.id);
    });
  }
}

function availableGroups(groups, counts, selection) {
  const result = new Map();
  for (const [group, children] of groups) {
    const selected = selection?.get(group);
    const options = [];
    let total = 0;
    for (const child of children) {
      const count = counts.get(child.id) || 0;
      if (count || selected?.has(child.id)) options.push({ ...child, count });
      total += count;
    }
    if (total || selection?.has(group)) result.set(group, { count: total, options });
  }
  return result;
}

export function getLinkedOptions(breakdown, selections) {
  const { companies, models, rows } = breakdown;
  const companyCounts = new Map();
  const modelCounts = new Map();
  // Each side shows what the other side allows, including alternatives to its current selection.
  for (const [, company, model, success, failure, unknown] of rows) {
    const count = success + failure + unknown;
    if (matches(selections.models, models.items, model)) {
      companyCounts.set(company, (companyCounts.get(company) || 0) + count);
    }
    if (matches(selections.companies, companies.items, company)) {
      modelCounts.set(model, (modelCounts.get(model) || 0) + count);
    }
  }
  return {
    companies: availableGroups(companies.groups, companyCounts, selections.companies),
    models: availableGroups(models.groups, modelCounts, selections.models),
  };
}

export function filterCalendar(calendar, companySelection, modelSelection) {
  if (!calendar?.breakdown || (companySelection === null && modelSelection === null)) return calendar;
  const { companies, models, rows } = calendar.breakdown;
  const days = new Map();
  const totals = new Map();
  let total = 0;
  for (const [date, company, model, success, failure, unknown] of rows) {
    if (!matches(companySelection, companies.items, company) || !matches(modelSelection, models.items, model)) continue;
    if (!days.has(date)) days.set(date, { success: 0, failure: 0, unknown: 0 });
    const counted = days.get(date);
    counted.success += success;
    counted.failure += failure;
    counted.unknown += unknown;
    const count = success + failure + unknown;
    const year = Number(date.slice(0, 4));
    totals.set(year, (totals.get(year) || 0) + count);
    total += count;
  }
  for (const [date, day] of days) {
    const launches = calendar.days.get(date).launches;
    if (launches) day.launches = launches.filter(launch =>
      matches(companySelection, companies.items, launch.companyId) && matches(modelSelection, models.items, launch.modelId));
  }
  return { days, totals, total };
}

function validDay(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const date = new Date(key + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === key;
}

export function readChinaCalendar(data) {
  const historical = data?.source === 'GCAT' && data.coverage?.complete === false;
  if (data?.schema_version !== 1 || data.country_code !== 'CHN' || !Array.isArray(data.days) ||
      !Number.isFinite(Date.parse(data.updated_at)) || (!historical && (data.source !== 'Launch Library 2' || data.coverage?.complete !== true)) ||
      !validDay(data.coverage?.through)) throw new Error('Invalid calendar snapshot');
  if (historical) {
    const credit = data.attribution;
    if (!credit?.name || !credit.license || ![credit.url, credit.catalog_url, credit.license_url].every(url =>
      typeof url === 'string' && /^https?:\/\//i.test(url))) throw new Error('Missing catalogue attribution');
  }

  const days = new Map();
  const totals = new Map();
  let total = 0;
  for (const row of data.days) {
    if (!row || !validDay(row.date) || row.date > data.coverage.through || days.has(row.date) ||
        ![row.success, row.failure, row.unknown].every(n => Number.isSafeInteger(n) && n >= 0)) {
      throw new Error('Invalid daily counts');
    }
    const count = row.success + row.failure + row.unknown;
    if (!count) continue;
    days.set(row.date, { date: row.date, success: row.success, failure: row.failure, unknown: row.unknown });
    const year = Number(row.date.slice(0, 4));
    totals.set(year, (totals.get(year) || 0) + count);
    total += count;
  }
  if (total !== data.total_launches) throw new Error('Launch totals do not agree');
  const years = [];
  if (days.size) {
    const oldest = Math.min(...totals.keys());
    for (let year = Number(data.coverage.through.slice(0, 4)); year >= oldest; year--) years.push(year);
  }
  const breakdown = readBreakdown(data.breakdown, days);
  if (data.launches !== undefined) attachLaunches(data.launches, days, breakdown, data.breakdown, total);
  return { days, years, totals, total, updated: data.updated_at, through: data.coverage.through,
    historical, attribution: data.attribution, breakdown };
}

export async function loadChinaCalendar(signal) {
  const custom = process.env.REACT_APP_CHINA_CALENDAR_URL;
  let lastError;
  let legacy;
  for (const url of custom ? [custom] : sources) {
    try {
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error('Calendar snapshot HTTP ' + response.status);
      const calendar = readChinaCalendar(await response.json());
      if (calendar.breakdown || !calendar.total || custom) return calendar;
      if (!legacy) legacy = calendar;
    } catch (error) {
      if (signal.aborted) throw error;
      lastError = error;
    }
  }
  if (legacy) return legacy;
  throw lastError;
}
