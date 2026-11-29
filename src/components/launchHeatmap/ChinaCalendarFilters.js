import React, { useMemo, useRef, useState } from 'react';
import { getLinkedOptions } from './chinaCalendarFeed';

const dimensions = [
  { key: 'companies', label: '发射单位', clear: '全部单位', childLabel: '公司', allChildren: '全部公司' },
  { key: 'models', label: '火箭型号', clear: '全部型号', childLabel: '子型号', allChildren: '全部子型号' },
];

function selectionLabel(selection, groups) {
  if (!selection) return '';
  const labels = [];
  for (const [name, subset] of selection) {
    if (subset === null) labels.push(name);
    else for (const option of groups.get(name)) {
      if (subset.has(option.id)) labels.push(option.name);
    }
  }
  return labels.length > 2 ? labels.slice(0, 2).join('、') + ' 等' + labels.length + '项' : labels.join('、');
}

function FilterDimension({ dimension, groups, selection, browse, linked, onBrowse, update }) {
  const { key, label, clear, childLabel, allChildren } = dimension;
  const matching = linked ? [...groups].filter(([, group]) => group.count > 0) : [];
  const soleGroup = matching.length === 1 ? matching[0][0] : null;
  let expanded = soleGroup;
  if (groups.has(browse?.group)) {
    if (browse.open) expanded = browse.group;
    else if (browse.group === soleGroup) expanded = null;
  }
  const current = groups.get(expanded);
  const selectedChildren = selection?.get(expanded);
  const childPanelId = 'china-filter-' + key + '-children';

  function commit(next) {
    // Removing the last matching choice releases this side, including any stale zero-count selections.
    const hasMatch = [...next].some(([name, subset]) => {
      const group = groups.get(name);
      return subset === null ? group?.count > 0 : group?.options.some(option => option.count && subset.has(option.id));
    });
    update(key, hasMatch ? next : null);
  }

  function chooseGroup(name, wholeGroup = false) {
    const next = new Map(selection);
    if (!groups.get(name).count || (!wholeGroup && next.get(name) === null)) next.delete(name);
    else next.set(name, null);
    commit(next);
    onBrowse({ group: name, open: true });
  }

  function chooseChild(id) {
    const next = new Map(selection);
    // The first child click under a whole-group selection narrows it to that child.
    const subset = new Set(selectedChildren);
    if (subset.has(id)) subset.delete(id);
    else subset.add(id);
    if (subset.size) next.set(expanded, subset);
    else next.delete(expanded);
    commit(next);
  }

  return (
    <div className="china-filter-dimension" role="group" aria-label={label}>
      <div className="china-filter-header">
        <h2>{label}</h2>
        <button type="button" className="china-filter-clear" aria-pressed={selection === null}
          onClick={() => { update(key, null); onBrowse(null); }}>{clear}</button>
      </div>
      <div className="china-filter-level china-filter-groups">
        {[...groups].map(([name, { count, options }]) => (
          <div key={name} className="china-filter-group">
            <button type="button" className="china-filter-choice" aria-label={name} title={name + ' · ' + count + ' 次发射'}
              aria-pressed={selection?.has(name) || false} onClick={() => chooseGroup(name)}>
              {name}<small>{count}</small>
            </button>
            <button type="button" className="china-filter-disclose" aria-label={name + ' · ' + childLabel}
              disabled={!options.length} aria-expanded={expanded === name} aria-controls={expanded === name ? childPanelId : undefined}
              onClick={() => onBrowse({ group: name, open: expanded !== name })}>
              <span className="launch-calendar-chevron" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
      {current?.options.length > 0 && <div id={childPanelId} className="china-filter-children" role="group" aria-label={expanded + ' · ' + childLabel}>
        <div className="china-filter-header">
          <span className="china-filter-breadcrumb">{expanded} / {childLabel}</span>
          {current.count > 0 && <button type="button" className="china-filter-clear" aria-pressed={selectedChildren === null}
            onClick={() => chooseGroup(expanded, true)}>{allChildren}</button>}
        </div>
        <div className="china-filter-level china-filter-options">
          {current.options.map(({ id, name, count }) => (
            <button type="button" className="china-filter-choice" key={id} aria-label={name} title={name + ' · ' + count + ' 次发射'}
              aria-pressed={selectedChildren?.has(id) || false} onClick={() => chooseChild(id)}>
              {name}<small>{count}</small>
            </button>
          ))}
        </div>
      </div>}
    </div>
  );
}

export default function ChinaCalendarFilters({ breakdown, selections, update, reset }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState({});
  const trigger = useRef(null);
  const available = useMemo(() => getLinkedOptions(breakdown, selections), [breakdown, selections]);
  const summary = dimensions.map(({ key }) => selectionLabel(selections[key], breakdown[key].groups)).filter(Boolean).join(' / ');

  function resetAll() {
    reset();
    setExpanded({});
  }

  return (
    <div className="china-filters" lang="zh-CN" onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        setOpen(false);
        trigger.current.focus();
      }
    }}>
      <div className="launch-calendar-filter-bar">
        <button type="button" ref={trigger} className="launch-calendar-filter" aria-expanded={open}
          aria-controls={open ? 'china-filter-panel' : undefined} onClick={() => setOpen(!open)}>
          发射单位与火箭型号
          <span className="launch-calendar-filter-value">{summary || '不限'}</span>
          <span className="launch-calendar-chevron" aria-hidden="true" />
        </button>
        {summary && <button type="button" className="china-filter-reset" onClick={resetAll}>重置筛选</button>}
      </div>
      {open && <div id="china-filter-panel" className="launch-calendar-options china-linked-panel">
        {dimensions.map(dimension => (
          <FilterDimension key={dimension.key} dimension={dimension} groups={available[dimension.key]}
            selection={selections[dimension.key]} browse={expanded[dimension.key]}
            linked={selections[dimension.key === 'models' ? 'companies' : 'models'] !== null}
            onBrowse={entry => setExpanded(current => ({ ...current, [dimension.key]: entry }))} update={update} />
        ))}
      </div>}
    </div>
  );
}
