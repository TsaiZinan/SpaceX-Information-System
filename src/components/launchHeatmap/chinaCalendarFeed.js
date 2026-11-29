const file = 'china/launch-calendar.json';
const sources = [
  'https://raw.githubusercontent.com/TsaiZinan/ll2-DATA/main/' + file,
  'https://cdn.jsdelivr.net/gh/TsaiZinan/ll2-DATA@main/' + file,
];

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
    days.set(row.date, row);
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
  return { days, years, totals, total, updated: data.updated_at, through: data.coverage.through,
    historical, attribution: data.attribution };
}

export async function loadChinaCalendar(signal) {
  const custom = process.env.REACT_APP_CHINA_CALENDAR_URL;
  let lastError;
  for (const url of custom ? [custom] : sources) {
    try {
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error('Calendar snapshot HTTP ' + response.status);
      return readChinaCalendar(await response.json());
    } catch (error) {
      if (signal.aborted) throw error;
      lastError = error;
    }
  }
  throw lastError;
}
