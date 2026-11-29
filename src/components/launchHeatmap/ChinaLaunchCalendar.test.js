import { fireEvent, render, screen, within } from '@testing-library/react';
import App from '../../App';
import { readChinaCalendar } from './chinaCalendarFeed';

const snapshot = {
  schema_version: 1, country_code: 'CHN', source: 'Launch Library 2', updated_at: '2024-03-01T01:30:00Z',
  coverage: { complete: true, through: '2024-02-29' }, total_launches: 4,
  days: [{ date: '2022-01-01', success: 1, failure: 0, unknown: 0 },
    { date: '2024-02-29', success: 1, failure: 1, unknown: 1 }],
};
const originalFetch = global.fetch;

function open(path) {
  window.history.replaceState(null, '', path);
  return render(<App />);
}

afterEach(() => {
  global.fetch = originalFetch;
  window.history.replaceState(null, '', '/');
});

test('the Experiment link loads only the national snapshot and opens UTC outcome counts', async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => snapshot });
  open('/test');
  expect(global.fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('link', { name: 'China Launch Calendar' }));
  expect(await screen.findByText('4 launches · UTC')).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(global.fetch.mock.calls[0][0]).toContain('china/launch-calendar.json');
  expect(screen.getAllByRole('heading', { level: 3 }).map(x => x.textContent)).toEqual(['2024', '2023', '2022']);
  const year = screen.getByRole('region', { name: '2024' });
  expect(within(year).queryByText('Mar')).not.toBeInTheDocument();
  const day = within(year).getByRole('button', { name: /Feb 29, 2024 UTC/ });
  expect(day).toHaveAttribute('tabindex', '0');
  fireEvent.click(day);
  expect(screen.getByText('3 launches · 1 successful, 1 failed, 1 unknown')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Close day details' }));
  expect(day).toHaveFocus();
});

test('inconsistent snapshots produce a retry that can recover to a genuine empty result', async () => {
  const incomplete = { ...snapshot, total_launches: 10 };
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => incomplete });
  open('/test/china-launches');
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.queryByText('No completed launches in this snapshot.')).not.toBeInTheDocument();
  global.fetch.mockResolvedValue({ ok: true, json: async () => ({ ...snapshot, days: [], total_launches: 0 }) });
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('No completed launches in this snapshot.')).toBeInTheDocument();
});

test('a historical catalogue displays its attribution, coverage and distinct empty-day legend', async () => {
  const historical = {
    ...snapshot, source: 'GCAT', coverage: { ...snapshot.coverage, complete: false },
    attribution: { name: 'Catalogue authors', url: 'https://example.org/data', catalog_url: 'https://example.org/catalogue',
      license: 'CC BY 4.0', license_url: 'https://creativecommons.org/licenses/by/4.0/' },
  };
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => historical });
  open('/test/china-launches');
  expect(await screen.findByRole('link', { name: 'GCAT' })).toHaveAttribute('href', historical.attribution.catalog_url);
  expect(screen.getByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute('href', historical.attribution.license_url);
  expect(screen.getByText('29 Feb 2024')).toBeInTheDocument();
  expect(screen.getByText('No record')).toBeInTheDocument();
});

test('invalid days, post-cutoff counts, duplicates and unfinished LL2 snapshots are rejected', () => {
  for (const date of ['2024-02-30', '2024-03-01', '2022-01-01']) {
    expect(() => readChinaCalendar({ ...snapshot, days: [snapshot.days[0], { ...snapshot.days[1], date }] })).toThrow();
  }
  expect(() => readChinaCalendar({ ...snapshot, coverage: { ...snapshot.coverage, complete: false } })).toThrow();
});
