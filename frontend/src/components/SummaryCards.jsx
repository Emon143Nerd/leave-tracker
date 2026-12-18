import { useEffect, useState } from 'react';
import { api } from '../api.js';

const CARDS = [
  { key: 'PENDING', label: 'Pending' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'TOTAL', label: 'Total' },
];

// The numbers come from GET /leaves/summary, which is scoped by role on
// the server: an employee sees their own counts, a manager sees everyone's.
// refreshKey changes whenever the parent changes data, which re-runs the effect.
export default function SummaryCards({ refreshKey }) {
  const [counts, setCounts] = useState(null);

  useEffect(() => {
    api.get('/leaves/summary').then(setCounts).catch(() => setCounts(null));
  }, [refreshKey]);

  if (!counts) return null;

  return (
    <div className="stats">
      {CARDS.map((card) => (
        <div key={card.key} className={`stat ${card.key.toLowerCase()}`}>
          <span className="stat-value">{counts[card.key]}</span>
          <span className="stat-label">{card.label}</span>
        </div>
      ))}
    </div>
  );
}
