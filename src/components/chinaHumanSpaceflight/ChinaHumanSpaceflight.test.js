import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../../App';
import ChinaHumanSpaceflight from './ChinaHumanSpaceflight';

const route = '/test/china-human-spaceflight';
const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  window.history.replaceState(null, '', '/');
});

function showAt(instant) {
  return render(<MemoryRouter><ChinaHumanSpaceflight now={Date.parse(instant)} /></MemoryRouter>);
}

function pilot(name) {
  return screen.getByRole('button', { name });
}

function showRanking() {
  fireEvent.click(screen.getByRole('button', { name: '时长排行' }));
}

function precedes(first, second) {
  return Boolean(pilot(first).compareDocumentPosition(pilot(second)) & Node.DOCUMENT_POSITION_FOLLOWING);
}

test('the Experiment menu and a direct link reach the crew records without a SpaceX feed request', () => {
  global.fetch = jest.fn();
  window.history.replaceState(null, '', '/test');
  const view = render(<App />);
  const link = screen.getByRole('link', { name: 'China Human Spaceflight' });
  expect(link).toHaveAttribute('href', route);
  fireEvent.click(link);
  expect(screen.getByRole('heading', { level: 1, name: '中国载人航天飞行记录' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '在轨时间轴' })).toHaveAttribute('aria-pressed', 'true');
  expect(window.location.pathname).toBe(route);
  view.unmount();

  window.history.replaceState(null, '', route);
  render(<App />);
  expect(screen.getByRole('button', { name: /杨利伟.*神舟五号/ })).toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalled();
});

test('sorting reflects flight count, cumulative time and the longest individual flight', () => {
  // After Shenzhou 10, Jing had flown twice while Wang had the longer single flight.
  showAt('2013-06-27T00:00:00Z');
  showRanking();
  const sort = screen.getByRole('combobox', { name: '排序依据' });
  expect(sort).toHaveValue('total');
  expect(precedes('景海鹏', '王亚平')).toBe(true);
  fireEvent.change(sort, { target: { value: 'longest' } });
  expect(precedes('王亚平', '景海鹏')).toBe(true);
  fireEvent.change(sort, { target: { value: 'count' } });
  expect(precedes('景海鹏', '王亚平')).toBe(true);
});

test('individual records distinguish a completed single flight from an ongoing mission', () => {
  showAt('2013-06-19T12:00:00Z');
  showRanking();
  const yang = pilot('杨利伟');
  fireEvent.click(yang);
  expect(yang).toHaveAttribute('aria-expanded', 'true');
  const returned = screen.getByRole('region', { name: '杨利伟的飞行记录' });
  expect(returned).toHaveTextContent('神舟五号');
  expect(returned).toHaveTextContent('21小时 23分');
  expect(within(returned).getByText('2003/10/16 06:23')).toHaveAttribute('dateTime', '2003-10-15T22:23:00.000Z');
  expect(within(returned).getAllByRole('link')[0]).toHaveAttribute('href', expect.stringMatching(/^https?:/));
  fireEvent.click(yang);
  expect(yang).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('region', { name: '杨利伟的飞行记录' })).not.toBeInTheDocument();

  fireEvent.click(pilot('聂海胜'));
  const flying = screen.getByRole('region', { name: '聂海胜的飞行记录' });
  expect(flying).toHaveTextContent('神舟六号');
  expect(flying).toHaveTextContent('神舟十号');
  expect(flying).toHaveTextContent('在轨');
});

test('a timeline opens the selected flight and clips a continuing stay to the selected year', () => {
  showAt('2027-01-01T00:00:00Z');
  const timeline = screen.getByRole('region', { name: '航天员在轨时间轴' });
  const bar = label => within(timeline).getByRole('button', { name: label });
  const who = within(timeline).getByRole('combobox', { name: '航天员' });
  expect(within(timeline).getAllByRole('button', { name: /景海鹏.*神舟/ })).toHaveLength(4);
  expect(bar(/杨利伟.*神舟五号/)).toBeInTheDocument();

  fireEvent.change(who, { target: { value: '朱杨柱' } });
  expect(within(timeline).queryByRole('button', { name: /杨利伟.*神舟/ })).not.toBeInTheDocument();
  fireEvent.click(bar(/朱杨柱.*神舟十六号/));
  const completed = screen.getByRole('dialog', { name: /朱杨柱.*神舟十六号/ });
  expect(completed).toHaveTextContent('已返回');
  fireEvent.click(within(completed).getByRole('button', { name: '关闭' }));

  const year = within(timeline).getByRole('combobox', { name: '时间范围' });
  fireEvent.change(year, { target: { value: '2026' } });
  expect(within(timeline).queryByRole('button', { name: /朱杨柱.*神舟十六号/ })).not.toBeInTheDocument();
  fireEvent.click(bar(/朱杨柱.*神舟二十三号/));
  const current = screen.getByRole('dialog', { name: /朱杨柱.*神舟二十三号/ });
  expect(current).toHaveTextContent('在轨');
  expect(current.querySelector('time[datetime="2026-12-01T04:00:00.000Z"]')).toBeInTheDocument();
});

test('rolling ten and five year windows clip flights at the Beijing anniversary of the cutoff', () => {
  showAt('2026-11-01T04:00:00Z');
  const range = screen.getByRole('combobox', { name: '时间范围' });
  fireEvent.change(range, { target: { value: within(range).getByRole('option', { name: '近10年' }).value } });
  expect(screen.getByText(/2016\/11\/01 — 2026\/11\/01/)).toBeInTheDocument();
  const crossing = screen.getByRole('button', { name: /景海鹏.*神舟十一号/ });
  expect(crossing.nextElementSibling).toHaveAttribute('data-start', String(Date.parse('2016-11-01T04:00:00Z')));
  expect(screen.queryByRole('button', { name: /杨利伟.*神舟五号/ })).not.toBeInTheDocument();
  fireEvent.change(range, { target: { value: 'recent' } });
  expect(screen.getByText(/2021\/11\/01 — 2026\/11\/01/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /景海鹏.*神舟十一号/ })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /王亚平.*神舟十三号/ })).toBeInTheDocument();
});
