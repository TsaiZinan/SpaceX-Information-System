import React, { useRef, useState } from 'react';

const dimensions = [
  { key: 'companies', label: '发射单位', childLabel: '公司', allChildren: '全部公司' },
  { key: 'models', label: '火箭型号', childLabel: '子型号', allChildren: '全部子型号' },
];

function summary(selection, groups) {
  if (selection === null) return '不限';
  if (!selection.size) return '未选择';
  if (selection.size > 1) return selection.size + ' 组';
  const [[group, children]] = selection;
  if (children === null) return group;
  if (children.size === 1) return groups.get(group).find(option => children.has(option.id))?.name;
  return group + ' · ' + children.size + ' 项';
}

export default function ChinaCalendarFilters({ breakdown, selections, update, reset }) {
  const [open, setOpen] = useState(null);
  const [expanded, setExpanded] = useState({});
  const triggers = useRef({});
  const dimension = dimensions.find(item => item.key === open);
  const groups = dimension && breakdown[open].groups;
  const selection = dimension && selections[open];
  const group = expanded[open];
  const options = groups?.get(group);
  const children = selection?.get(group);

  function selectGroup(name, toggle) {
    const next = new Map(selection);
    if (toggle && next.get(name) === null) next.delete(name);
    else next.set(name, null);
    update(open, next);
    setExpanded({ ...expanded, [open]: name });
  }

  function toggleChild(id) {
    const next = new Map(selection);
    // Choosing a specific variant under “all variants” narrows to that variant first.
    const subset = new Set(children);
    if (subset.has(id)) subset.delete(id);
    else subset.add(id);
    if (subset.size) next.set(group, subset);
    else next.delete(group);
    update(open, next);
  }

  return (
    <div className="china-filters" lang="zh-CN" onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        setOpen(null);
        triggers.current[open]?.focus();
      }
    }}>
      <div className="launch-calendar-filter-bar">
        {dimensions.map(({ key, label }) => (
          <button type="button" key={key} className="launch-calendar-filter"
            ref={el => { triggers.current[key] = el; }}
            aria-expanded={open === key} aria-controls={open === key ? 'china-filter-panel' : undefined}
            onClick={() => setOpen(open === key ? null : key)}>
            {label}<span className="launch-calendar-filter-value">{summary(selections[key], breakdown[key].groups)}</span>
            <span className="launch-calendar-chevron" aria-hidden="true" />
          </button>
        ))}
        {(selections.companies !== null || selections.models !== null) &&
          <button type="button" className="china-filter-reset" onClick={reset}>重置筛选</button>}
      </div>
      {dimension && <div id="china-filter-panel" className="launch-calendar-options" role="group" aria-label={dimension.label}>
        <div className="china-filter-level">
          <button type="button" className="china-filter-choice" aria-pressed={selection === null}
            onClick={() => { update(open, null); setExpanded({ ...expanded, [open]: null }); }}>不限</button>
          {[...groups.keys()].map(name => {
            const active = selection?.has(name) || false;
            return <div key={name} className="china-filter-group">
              <button type="button" className="china-filter-choice" aria-label={name} aria-pressed={active}
                onClick={() => selectGroup(name, true)}>{name}{selection?.get(name)?.size > 0 &&
                  <span className="china-filter-count">{selection.get(name).size}</span>}</button>
              <button type="button" className="china-filter-disclose"
                aria-label={name + ' · ' + dimension.childLabel} aria-expanded={group === name}
                aria-controls={group === name ? 'china-filter-children' : undefined}
                onClick={() => setExpanded({ ...expanded, [open]: group === name ? null : name })}>
                <span className="launch-calendar-chevron" aria-hidden="true" />
              </button>
            </div>;
          })}
        </div>
        {options && <div id="china-filter-children" className="china-filter-children" role="group" aria-label={group + ' · ' + dimension.childLabel}>
          <span className="china-filter-breadcrumb">{group} / {dimension.childLabel}</span>
          <div className="china-filter-level">
            <button type="button" className="china-filter-choice" aria-pressed={children === null}
              onClick={() => selectGroup(group, false)}>{dimension.allChildren}</button>
            {options.map(({ id, name }) =>
              <button type="button" className="china-filter-choice" key={id} aria-pressed={children?.has(id) || false}
                onClick={() => toggleChild(id)}>{name}</button>)}
          </div>
        </div>}
      </div>}
    </div>
  );
}
