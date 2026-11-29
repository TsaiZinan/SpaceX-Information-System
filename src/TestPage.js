import React from 'react';
import { Link } from 'react-router-dom';
import './TestPage.css';

const experiments = [
  ['/test/china-launches', 'China Launch Calendar'],
  ['/style', 'Color Palette'],
  ['/cores', 'Booster'],
  ['/filter', 'Filter'],
  ['/timeline', 'Timeline'],
  ['/launches', 'Launches'],
];

export default function TestPage() {
  return (
    <main className="experiment-menu" aria-label="Experiments">
      {experiments.map(([path, title]) => <Link key={path} to={path}>{title}</Link>)}
    </main>
  );
}
