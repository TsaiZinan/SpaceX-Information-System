import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDuration, getCrewStats, missions, verifiedAt } from './crewData';
import { BeijingTime, missionName, sourceLabel } from './crewFormat';
import AstronautName, { astronautSelectionLabel, CrewSelectionLegend } from './AstronautName';
import CrewTimeline from './CrewTimeline';
import './ChinaHumanSpaceflight.css';

const oneDay = 86400000;
const personDays = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });
const metrics = {
  total: { label: '累计时长', value: person => person.totalMs, format: formatDuration },
  count: { label: '飞行次数', value: person => person.flights.length, format: count => count + ' 次' },
  longest: { label: '单次最长', value: person => person.longestMs, format: formatDuration },
};

function FlightHistory({ astronaut, id }) {
  return (
    <section className="crew-history" id={id} aria-label={astronaut.name + '的飞行记录'}>
      <h3><AstronautName name={astronaut.name} /> 的飞行记录</h3>
      <ol>
        {astronaut.flights.map(({ mission, start, end, active, durationMs, returnVehicle }) => (
          <li key={mission.number}>
            <div className="crew-flight-heading">
              <strong>{missionName(mission.number)}</strong>
              <span>{formatDuration(durationMs)}</span>
            </div>
            <dl className="crew-flight-dates">
              <div><dt>发射</dt><dd><BeijingTime value={start} /></dd></div>
              <div><dt>返回</dt><dd>{active ? '在轨' : <BeijingTime value={end} />}</dd></div>
              {returnVehicle && returnVehicle !== missionName(mission.number) &&
                <div><dt>返回飞船</dt><dd>{returnVehicle}</dd></div>}
            </dl>
            {!!mission.sources.length && <div className="crew-sources">
              <span>任务来源</span>
              {mission.sources.map((url, index) => (
                <a href={url} key={url} target="_blank" rel="noreferrer">
                  {sourceLabel(url)}{mission.sources.length > 1 ? ' [' + (index + 1) + ']' : ''}
                </a>
              ))}
            </div>}
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function ChinaHumanSpaceflight({ now }) {
  const [view, setView] = useState('timeline');
  const [sort, setSort] = useState('total');
  const [expanded, setExpanded] = useState(null);
  const dataCutoff = Date.parse(verifiedAt);
  const cutoff = Number.isFinite(now) ? Math.min(now, dataCutoff) : dataCutoff;
  const crew = getCrewStats(missions, cutoff);
  const selected = metrics[sort];
  const other = ['count', 'total', 'longest'].filter(key => key !== sort).map(key => metrics[key]);
  const totalDays = crew.reduce((sum, person) => sum + person.totalMs, 0) / oneDay;
  const flown = missions.filter(mission => Date.parse(mission.launch) <= cutoff);
  const seats = flown.reduce((sum, mission) => sum + mission.crew.length, 0);
  const sorted = [...crew].sort((a, b) => selected.value(b) - selected.value(a) || b.totalMs - a.totalMs);
  const maximum = sorted.length ? selected.value(sorted[0]) : 0;

  return (
    <main className="crew-page" lang="zh-CN">
      <Link className="crew-back" to="/test">← Experiment</Link>
      <header className="crew-heading">
        <h1>中国载人航天飞行记录</h1>
        <p>收录 {flown.length} 次载人飞行，共 {seats} 人次。飞行时长从飞船发射起算，至本人着陆或统计截止时刻。</p>
        <p className="crew-cutoff">统计截至 <BeijingTime value={cutoff} />（北京时间）</p>
      </header>
      <dl className="crew-totals">
        <div><dt>执行过飞行的航天员</dt><dd>{crew.length}<small>人</small></dd></div>
        <div><dt>截止时在轨</dt><dd>{crew.filter(person => person.active).length}<small>人</small></dd></div>
        <div><dt>累计飞行</dt><dd>{personDays.format(totalDays)}<small>人天</small></dd></div>
      </dl>
      <div className="crew-view-switch" role="group" aria-label="图表视图">
        <button type="button" aria-pressed={view === 'timeline'} onClick={() => setView('timeline')}>在轨时间轴</button>
        <button type="button" aria-pressed={view === 'ranking'} onClick={() => setView('ranking')}>时长排行</button>
      </div>
      <CrewSelectionLegend crew={crew} />
      {view === 'timeline' ? <div className="crew-view"><CrewTimeline crew={crew} cutoff={cutoff} /></div>
      : <section className="crew-chart" aria-labelledby="crew-chart-title">
        <header className="crew-chart-heading">
          <h2 id="crew-chart-title">航天员时长排行</h2>
          <label>排序依据
            <select value={sort} onChange={event => setSort(event.target.value)}>
              <option value="total">累计时长</option>
              <option value="count">飞行次数</option>
              <option value="longest">单次最长</option>
            </select>
          </label>
        </header>
        <div className="crew-columns" aria-hidden="true">
          <span>航天员</span><span>{selected.label}</span>{other.map(metric => <span key={metric.label}>{metric.label}</span>)}
        </div>
        <ol className="crew-roster">
          {sorted.map(person => {
            const detailsId = 'crew-history-' + encodeURIComponent(person.name);
            const open = expanded === person.name;
            return (
              <li key={person.name}>
                <button type="button" className="crew-row" aria-label={person.name}
                  aria-describedby={detailsId + '-stats'} aria-expanded={open} aria-controls={open ? detailsId : undefined}
                  onClick={() => setExpanded(open ? null : person.name)}>
                  <span className="crew-name">
                    <AstronautName name={person.name} />
                    {person.active && <small className="crew-active">在轨</small>}
                  </span>
                  <span className="crew-duration">
                    <small>{selected.label}</small>
                    <strong>{selected.format(selected.value(person))}</strong>
                    <span className="crew-track" aria-hidden="true">
                      <i style={{ width: (maximum ? selected.value(person) / maximum * 100 : 0) + '%' }} />
                    </span>
                  </span>
                  {other.map((metric, index) => <span key={metric.label} className={'crew-other crew-other-' + index}>
                    <small>{metric.label}</small>{metric.format(metric.value(person))}
                  </span>)}
                  <span className="crew-chevron" aria-hidden="true" />
                </button>
                <span hidden id={detailsId + '-stats'}>{astronautSelectionLabel(person.name)}，{person.active && '在轨，'}累计{formatDuration(person.totalMs)}，
                  飞行{person.flights.length}次，单次最长{formatDuration(person.longestMs)}</span>
                {open && <FlightHistory astronaut={person} id={detailsId} />}
              </li>
            );
          })}
        </ol>
      </section>}
    </main>
  );
}
