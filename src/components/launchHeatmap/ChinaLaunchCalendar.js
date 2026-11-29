import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarLegend, YearCalendar } from './LaunchHeatmap';
import { filterCalendar, loadChinaCalendar } from './chinaCalendarFeed';
import ChinaCalendarFilters from './ChinaCalendarFilters';
import './ChinaLaunchCalendar.css';

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});
const updateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
});

const unrestricted = { companies: null, models: null };

export default function ChinaLaunchCalendar() {
  const [calendar, setCalendar] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selections, setSelections] = useState(unrestricted);
  const filtered = useMemo(() => filterCalendar(calendar, selections.companies, selections.models), [calendar, selections]);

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
          {filtered && <span aria-live="polite">{filtered.total.toLocaleString('en-US')} {filtered.total === 1 ? 'launch' : 'launches'} · UTC</span>}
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
          {calendar.breakdown ? <ChinaCalendarFilters breakdown={calendar.breakdown} selections={selections}
            update={(key, next) => setSelections(current => ({ ...current, [key]: next }))}
            reset={() => setSelections(unrestricted)} />
          : calendar.total > 0 && <p className="china-calendar-meta">Company and rocket filters are unavailable for this snapshot.</p>}
          <CalendarLegend emptyLabel={calendar.historical ? 'No record' : 'No launch'} />
          {!filtered.total && calendar.total > 0 && <p role="status" className="launch-calendar-empty">No launches match these filters.</p>}
          {calendar.years.length ? calendar.years.map(year => (
            <YearCalendar key={year} year={year} total={filtered.totals.get(year) || 0}
              days={filtered.days} through={calendar.through} />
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
