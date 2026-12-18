import { useState } from 'react';

function formatDate(value) {
  // The API sends an ISO timestamp; only the date part is meaningful
  // because the column is a DATE.
  return value.slice(0, 10);
}

export default function LeaveTable({ leaves, showEmployee = false, onReview = null, onWithdraw = null }) {
  // One draft note per pending row, keyed by request id, so typing in
  // one row never touches another.
  const [drafts, setDrafts] = useState({});

  if (!leaves.length) {
    return <p className="muted">Nothing here yet.</p>;
  }

  function setDraft(id, value) {
    setDrafts((previous) => ({ ...previous, [id]: value }));
  }

  return (
    <table className="table">
      <thead>
        <tr>
          {showEmployee && <th>Employee</th>}
          <th>Type</th>
          <th>From</th>
          <th>To</th>
          <th>Reason</th>
          <th>Status</th>
          <th>Reviewed by</th>
          <th>Note</th>
          {(onReview || onWithdraw) && <th>Action</th>}
        </tr>
      </thead>
      <tbody>
        {leaves.map((leave) => (
          // key: React uses it to match rows between renders. The row id
          // is stable and unique, which the array index is not.
          <tr key={leave.id}>
            {showEmployee && <td>{leave.employee?.name}</td>}
            <td>{leave.type}</td>
            <td>{formatDate(leave.startDate)}</td>
            <td>{formatDate(leave.endDate)}</td>
            <td className="muted">{leave.reason || '-'}</td>
            <td>
              <span className={`badge ${leave.status.toLowerCase()}`}>{leave.status}</span>
            </td>
            <td className="muted">{leave.reviewedBy?.name || '-'}</td>
            <td className="muted">{leave.reviewNote || '-'}</td>
            {onReview && (
              <td className="actions">
                {leave.status === 'PENDING' ? (
                  <>
                    <input
                      className="note-input"
                      placeholder="Note (required to reject)"
                      value={drafts[leave.id] || ''}
                      onChange={(e) => setDraft(leave.id, e.target.value)}
                      maxLength={500}
                    />
                    <button onClick={() => onReview(leave.id, 'APPROVED', drafts[leave.id] || '')}>
                      Approve
                    </button>
                    <button className="ghost"
                            onClick={() => onReview(leave.id, 'REJECTED', drafts[leave.id] || '')}>
                      Reject
                    </button>
                  </>
                ) : (
                  <span className="muted">-</span>
                )}
              </td>
            )}
            {onWithdraw && (
              <td className="actions">
                {leave.status === 'PENDING' ? (
                  <button className="ghost" onClick={() => onWithdraw(leave.id)}>Withdraw</button>
                ) : (
                  <span className="muted">-</span>
                )}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
