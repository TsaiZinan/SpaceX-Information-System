import React, { Fragment, useEffect, useRef, useState } from 'react';
import { formatDuration } from './crewData';
import { BeijingTime, missionName, sourceLabel } from './crewFormat';
import AstronautName, { astronautSelectionLabel } from './AstronautName';
import './CrewTimeline.css';

const beijingOffset = 8 * 3600000;
const dateLabel = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
});
const yearOf = ms => new Date(ms + beijingOffset).getUTCFullYear();
const midnight = (year, month = 0) => Date.UTC(year, month, 1) - beijingOffset;
const recentYearsByRange = { recent: 5, decade: 10 };
const yearsBefore = (ms, years) => {
  const date = new Date(ms + beijingOffset);
  const month = date.getUTCMonth();
  date.setUTCFullYear(date.getUTCFullYear() - years);
  if (date.getUTCMonth() !== month) date.setUTCDate(0);
  return date.getTime() - beijingOffset;
};

function timeTicks(start, end, singleYear) {
  const ticks = [{ at: start, text: singleYear ? '1月' : yearOf(start) }];
  const years = yearOf(end) - yearOf(start);
  if (singleYear) {
    for (const month of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
      const at = midnight(yearOf(start), month);
      if (at >= end || (at - ticks[ticks.length - 1].at) / (end - start) < .14) continue;
      ticks.push({ at, text: (month + 1) + '月' });
    }
  } else {
    const step = Math.max(1, Math.ceil(years / 6));
    for (let year = yearOf(start) + 1; year <= yearOf(end); year++) {
      const at = midnight(year);
      if (year % step === 0 && (at - start) / (end - start) > .085 && (end - at) / (end - start) > .08) {
        ticks.push({ at, text: year });
      }
    }
  }
  if (end > start && (end - ticks[ticks.length - 1].at) / (end - start) > .08) {
    const endDate = new Date(end + beijingOffset);
    ticks.push({ at: end, text: singleYear ? (end === midnight(yearOf(start) + 1) ? '次年1月' :
      (endDate.getUTCMonth() + 1) + '/' + endDate.getUTCDate()) : yearOf(end) });
  }
  return ticks;
}

function FlightDialog({ selection, cutoff, onDismiss }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    if (element.showModal) element.showModal();
    else element.setAttribute('open', '');
    return () => { if (element.open && element.close) element.close(); };
  }, []);
  const { name, flight } = selection;
  const { mission, active, start, end, durationMs, returnVehicle } = flight;
  const title = missionName(mission.number);
  function close() {
    if (dialog.current.open && dialog.current.close) dialog.current.close();
    onDismiss();
  }
  return (
    <dialog className="crew-timeline-dialog" ref={dialog} aria-labelledby="crew-detail-title"
      onCancel={event => { event.preventDefault(); close(); }}>
      <header>
        <h3 id="crew-detail-title"><AstronautName name={name} /> · {title}</h3>
        <button type="button" onClick={close}>关闭</button>
      </header>
      <p className={'crew-timeline-status' + (active ? ' is-active' : '')}>{active ? '截止时在轨' : '已返回'}</p>
      <dl>
        <div><dt>发射（北京时间）</dt><dd><BeijingTime value={start} /></dd></div>
        <div><dt>{active ? '统计截止' : '着陆'}（北京时间）</dt><dd><BeijingTime value={active ? cutoff : end} /></dd></div>
        <div><dt>本次飞行时长</dt><dd>{formatDuration(durationMs)}</dd></div>
        {returnVehicle && returnVehicle !== title && <div><dt>返回飞船</dt><dd>{returnVehicle}</dd></div>}
      </dl>
      {!!mission.sources?.length && <div className="crew-timeline-sources">任务来源
        {mission.sources.map((url, index) => <a key={url} href={url} target="_blank" rel="noreferrer">
          {sourceLabel(url)}{mission.sources.length > 1 ? ' [' + (index + 1) + ']' : ''}
        </a>)}
      </div>}
    </dialog>
  );
}

function TimelineRow({ name, segments, start, end, ticks, onSelect }) {
  const position = ms => (ms - start) / Math.max(1, end - start) * 100;
  // Adjacent hit areas meet at most halfway across the gap, even for very short flights.
  return (
    <div className="crew-timeline-row" role="group" aria-label={name}>
      <span className="crew-timeline-name"><AstronautName name={name} /></span>
      <div className="crew-timeline-track">
        {ticks.map(tick => <i key={tick.at} className="crew-timeline-guide" aria-hidden="true" style={{ left: position(tick.at) + '%' }} />)}
        {segments.map(({ flight, from, to }, index) => {
          const left = position(from), right = position(to);
          const minLeft = index ? (left + position(segments[index - 1].to)) / 2 : 0;
          const maxRight = index + 1 < segments.length ? (right + position(segments[index + 1].from)) / 2 : 100;
          const label = name + ' · ' + missionName(flight.mission.number);
          return (
            <Fragment key={flight.mission.number}>
              <button type="button" className="crew-timeline-hit" data-astronaut={name} data-mission={flight.mission.number}
                aria-label={label} aria-haspopup="dialog" title={label + ' · ' + formatDuration(flight.durationMs)}
                style={{ left: 'max(' + minLeft + '%, calc(' + left + '% - 11px))',
                  right: 'max(' + (100 - maxRight) + '%, calc(' + (100 - right) + '% - 11px))' }}
                onClick={event => onSelect(name, flight, event.currentTarget)} />
              <span className={'crew-timeline-bar' + (flight.active ? ' is-active' : '')} aria-hidden="true"
                data-start={from} data-end={to} style={{ left: 'min(' + left + '%, calc(100% - 3px))', width: (right - left) + '%' }} />
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

export default function CrewTimeline({ crew, cutoff }) {
  const [range, setRange] = useState('all');
  const [name, setName] = useState('');
  const [selected, setSelected] = useState(null);
  const trigger = useRef(null);
  const scroll = useRef(null);
  const axis = useRef(null);
  const firstFlight = person => Math.min(...person.flights.map(flight => flight.start));
  const ordered = [...crew].sort((a, b) => firstFlight(a) - firstFlight(b) || a.name.localeCompare(b.name, 'zh-CN'));
  const lastYear = yearOf(cutoff);
  const firstYear = ordered.length ? yearOf(firstFlight(ordered[0])) : lastYear;
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, index) => lastYear - index);
  const recentYears = recentYearsByRange[range];
  const singleYear = range !== 'all' && !recentYears;
  const start = singleYear ? midnight(Number(range)) :
    recentYears ? Math.max(midnight(firstYear), yearsBefore(cutoff, recentYears)) : midnight(firstYear);
  const end = singleYear ? Math.min(cutoff, midnight(Number(range) + 1)) : cutoff;
  const ticks = timeTicks(start, end, singleYear);
  const person = crew.find(item => item.name === name);
  const visible = (person ? [person] : ordered).map(item => {
    const segments = item.flights.map(flight => ({ flight, from: Math.max(start, flight.start),
      to: Math.min(end, flight.end ?? cutoff) }))
      .filter(({ flight, from, to }) => from < to || (from === to && flight.start === cutoff && end === cutoff))
      .sort((a, b) => a.from - b.from);
    return { name: item.name, segments };
  }).filter(row => row.segments.length);

  useEffect(() => { if (scroll.current) scroll.current.scrollLeft = 0; }, [name, range]);
  function selectFlight(astronaut, flight, element) {
    trigger.current = element;
    setSelected({ name: astronaut, flight });
  }
  function dismiss() {
    setSelected(null);
    if (trigger.current) trigger.current.focus({ preventScroll: true });
  }
  return (
    <section className="crew-timeline" aria-labelledby="crew-timeline-title">
      <div className="crew-timeline-header">
        <h2 id="crew-timeline-title">航天员在轨时间轴</h2>
        <div className="crew-timeline-controls">
          <label>时间范围<select aria-label="时间范围" value={range} onChange={event => setRange(event.target.value)}>
            <option value="all">全部历史</option><option value="recent">近5年</option>
            <option value="decade">近10年</option>
            {years.map(year => <option value={year} key={year}>{year}年</option>)}
          </select></label>
          <label>航天员<select aria-label="航天员" value={name} onChange={event => setName(event.target.value)}>
            <option value="">全部航天员</option>
            {[...crew].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
              .map(item => <option key={item.name} value={item.name}>{item.name} · {astronautSelectionLabel(item.name)}</option>)}
          </select></label>
        </div>
      </div>
      <div className="crew-timeline-legend">
        <span><i className="crew-timeline-key" />已返回</span>
        <span><i className="crew-timeline-key is-active" />截止时在轨</span>
        <span>极短任务显示为细点，点选可查看起止时间。</span>
      </div>
      <p className="crew-timeline-period">{dateLabel.format(start)} — {dateLabel.format(end === midnight(yearOf(start) + 1) && singleYear ? end - 1 : end)}（北京时间）</p>
      <div className="crew-timeline-table">
        <div className="crew-timeline-axis" ref={axis} aria-hidden="true">
          <div className="crew-timeline-row crew-timeline-grid">
            <span className="crew-timeline-name">航天员</span>
            <div className="crew-timeline-track">
              {ticks.map(tick => <span key={tick.at} data-edge={tick.at === start ? 'first' : tick.at === end ? 'last' : undefined}
                style={{ left: (tick.at - start) / Math.max(1, end - start) * 100 + '%' }}>{tick.text}</span>)}
            </div>
          </div>
        </div>
        <div className="crew-timeline-scroll" ref={scroll} role="region" tabIndex="0" aria-label="在轨时间轴，可横向滚动查看日期"
          onScroll={event => { if (axis.current) axis.current.scrollLeft = event.currentTarget.scrollLeft; }}>
          <div className="crew-timeline-grid">
            {visible.map(row => <TimelineRow key={row.name} {...row} start={start} end={end} ticks={ticks} onSelect={selectFlight} />)}
          </div>
        </div>
      </div>
      {!visible.length && <p role="status">所选时段没有符合条件的飞行记录。</p>}
      {person && <section className="crew-timeline-history" aria-label={person.name + '的全部飞行记录'}>
        <h3><AstronautName name={person.name} /> 的全部飞行记录</h3>
        <ul>{[...person.flights].sort((a, b) => a.start - b.start).map(flight =>
          <li key={flight.mission.number}>
            <button type="button" aria-haspopup="dialog" onClick={event => selectFlight(person.name, flight, event.currentTarget)}>
              {missionName(flight.mission.number)}
            </button>
            <span>{dateLabel.format(flight.start)} — {flight.active ? '截止时在轨' : dateLabel.format(flight.end)}</span>
            <span>{formatDuration(flight.durationMs)}</span>
          </li>)}</ul>
      </section>}
      {selected && <FlightDialog selection={selected} cutoff={cutoff} onDismiss={dismiss} />}
    </section>
  );
}
