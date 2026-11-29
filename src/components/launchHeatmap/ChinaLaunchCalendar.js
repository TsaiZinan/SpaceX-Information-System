import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarLegend, YearCalendar } from './LaunchHeatmap';
import { loadChinaCalendar } from './chinaCalendarFeed';
import './ChinaLaunchCalendar.css';

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});
const updateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
});

export default function ChinaLaunchCalendar() {
  const [calendar, setCalendar] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadChinaCalendar(controller.signal).then(result => {
      if (!controller.signal.aborted) setCalendar(result);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setFailed(false);
    setAttempt(previous => previous + 1);
  }

  return (
    <main className="china-calendar-page">
      <section className="launch-calendar china-calendar" aria-labelledby="china-calendar-title">
        <Link className="china-calendar-back" to="/test">← Experiment</Link>
        <header className="launch-calendar-heading">
          <h1 id="china-calendar-title">China launch calendar</h1>
          {calendar && <span>{calendar.total.toLocaleString('en-US')} {calendar.total === 1 ? 'launch' : 'launches'} · UTC</span>}
        </header>
        {calendar ? (<>
          <p className="china-calendar-scope">
            {calendar.historical
              ? 'Historical orbital and deep-space launch attempts by Chinese launch providers, grouped by UTC day.'
              : 'Orbital and suborbital launches by Chinese launch providers recorded by Launch Library 2.'}
          </p>
          <p className="china-calendar-meta">
            <span>Through <time dateTime={calendar.through}>{dateFormat.format(new Date(calendar.through + 'T00:00:00Z'))}</time> UTC</span>
            <span>Updated <time dateTime={calendar.updated}>{updateFormat.format(new Date(calendar.updated))}</time> UTC</span>
          </p>
          <p className="china-calendar-source">
            {calendar.historical ? <>
              Source: <a href={calendar.attribution.catalog_url}>GCAT</a>
              {' · '}<a href={calendar.attribution.url}>{calendar.attribution.name}</a>
              {' · '}<a href={calendar.attribution.license_url}>{calendar.attribution.license}</a>
            </> : <>Source: <a href="https://thespacedevs.com/llapi">Launch Library 2</a></>}
            {' · Partial failures count as failures.'}
          </p>
          <CalendarLegend emptyLabel={calendar.historical ? 'No record' : 'No launch'} />
          {calendar.years.length ? calendar.years.map(year => (
            <YearCalendar key={year} year={year} total={calendar.totals.get(year) || 0}
              days={calendar.days} through={calendar.through} />
          )) : <p role="status">No completed launches in this snapshot.</p>}
        </>) : failed ? (
          <div className="china-calendar-state">
            <p role="alert">The launch calendar could not be loaded.</p>
            <button type="button" onClick={retry}>Try again</button>
          </div>
        ) : <p role="status">Loading launch calendar…</p>}
      </section>
    </main>
  );
}
