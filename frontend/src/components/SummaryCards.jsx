import { useEffect, useState } from 'react';
import { api } from '../api.js';

const CARDS = [
  { key: 'PENDING', label: 'Pending' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'TOTAL', label: 'Total' },
];

// The numbers come from GET /leaves/summary, which is scoped by role on
// the server: an employee sees their own counts, a manager sees everyone's
// unless employeeId narrows it to one person.
// refreshKey changes whenever the parent changes data, which re-runs the effect.
export default function SummaryCards({ refreshKey, employeeId = null }) {
  const [counts, setCounts] = useState(null);

  useEffect(() => {
    const query = employeeId ? `?employeeId=${employeeId}` : '';
    api.get(`/leaves/summary${query}`).then(setCounts).catch(() => setCounts(null));
  }, [refreshKey, employeeId]);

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
