function formatDate(value) {
  // The API sends an ISO timestamp; only the date part is meaningful
  // because the column is a DATE.
  return value.slice(0, 10);
}

export default function LeaveTable({ leaves, showEmployee = false, onReview = null }) {
  if (!leaves.length) {
    return <p className="muted">Nothing here yet.</p>;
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
          {onReview && <th>Action</th>}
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
            {onReview && (
              <td className="actions">
                {leave.status === 'PENDING' ? (
                  <>
                    <button onClick={() => onReview(leave.id, 'APPROVED')}>Approve</button>
                    <button className="ghost" onClick={() => onReview(leave.id, 'REJECTED')}>
                      Reject
                    </button>
                  </>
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
