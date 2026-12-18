import { useEffect, useState } from 'react';
import { api } from '../api.js';
import LeaveTable from '../components/LeaveTable.jsx';

export default function AllLeaves() {
  const [leaves, setLeaves] = useState([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load(nextStatus = status) {
    setLoading(true);
    try {
      const query = nextStatus ? `?status=${nextStatus}` : '';
      setLeaves(await api.get(`/leaves${query}`));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Re-runs whenever `status` changes, because status is in the
  // dependency array. That is the whole filter mechanism.
  useEffect(() => { load(status); }, [status]);

  async function handleReview(id, decision, note) {
    setError('');
    try {
      await api.patch(`/leaves/${id}/status`, { status: decision, note });
      await load();
    } catch (err) {
      // e.g. 409 if someone else decided it first - the server is the
      // source of truth, and the message says so.
      setError(err.message);
    }
  }

  return (
    <div className="card">
      <div className="card-head">
        <h2>All requests</h2>
        <label className="inline">
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </label>
      </div>

      {error && <p className="error">{error}</p>}
      {loading
        ? <p className="muted">Loading...</p>
        : <LeaveTable leaves={leaves} showEmployee onReview={handleReview} />}
    </div>
  );
}
