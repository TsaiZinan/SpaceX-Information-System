import React from 'react';
import { selectionByName } from './crewSelections';
import './AstronautName.css';

const selections = {
  first: { label: '第一批', mark: '1' },
  second: { label: '第二批', mark: '2' },
  third: { label: '第三批', mark: '3' },
  fourth: { label: '第四批', mark: '4' },
  international: { label: '国际航天员', mark: '外' },
  unknown: { label: '批次待核实', mark: '?' },
};

function selectionOf(name) {
  return selectionByName[name] || 'unknown';
}

export function astronautSelectionLabel(name) {
  return selections[selectionOf(name)].label;
}

export default function AstronautName({ name }) {
  const selection = selectionOf(name);
  const { label, mark } = selections[selection];
  return (
    <span className="crew-astronaut-name" data-selection={selection} title={name + ' · ' + label}>
      <span className="crew-selection-mark" aria-hidden="true">{mark}</span>
      <span className="crew-astronaut-text">{name}</span>
      <span className="crew-selection-description">（{label}）</span>
    </span>
  );
}

export function CrewSelectionLegend({ crew }) {
  const present = new Set(crew.map(person => selectionOf(person.name)));
  return (
    <div className="crew-selection-legend" role="group" aria-label="航天员选拔批次">
      <span>选拔批次</span>
      {Object.entries(selections).filter(([key]) => key !== 'unknown' || present.has(key)).map(([key, { label, mark }]) =>
        <span className="crew-selection-item" key={key} data-selection={key}>
          <span className="crew-selection-mark" aria-hidden="true">{mark}</span>{label}
        </span>
      )}
    </div>
  );
}
