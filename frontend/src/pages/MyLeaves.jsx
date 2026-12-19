import { useEffect, useState } from 'react';
import { api } from '../api.js';
import LeaveTable from '../components/LeaveTable.jsx';
import SummaryCards from '../components/SummaryCards.jsx';
import { useAuth } from '../auth.jsx';

const TODAY = new Date().toISOString().slice(0, 10);

export default function MyLeaves() {
  const { user } = useAuth();
  const [leaves, setLeaves] = useState([]);
  const [form, setForm] = useState({
    type: 'ANNUAL', startDate: TODAY, endDate: TODAY, reason: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  async function load() {
    try {
      // This page is always "mine", so it asks for the caller's own rows
      // explicitly. Without the filter a manager would get everyone's
      // requests, because the API scopes by role. An employee's filter is
      // pinned to their own id on the server anyway, so this cannot widen it.
      setLeaves(await api.get(`/leaves?employeeId=${user.id}`));
      setRefreshKey((k) => k + 1);   // tell the summary cards to refetch
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Empty dependency array: run once, after the first render.
  useEffect(() => { load(); }, []);

  function update(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post('/leaves', form);
      setForm({ ...form, reason: '' });
      await load();    // refetch, so what is on screen is what the server has
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleWithdraw(id) {
    if (!window.confirm('Withdraw this request?')) return;
    setError('');
    try {
      await api.delete(`/leaves/${id}`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <SummaryCards refreshKey={refreshKey} employeeId={user.id} />

      <div className="card">
        <h2>Request leave</h2>
        <form className="row-form" onSubmit={handleSubmit}>
          <label>
            Type
            <select value={form.type} onChange={(e) => update('type', e.target.value)}>
              <option value="ANNUAL">Annual</option>
              <option value="SICK">Sick</option>
              <option value="UNPAID">Unpaid</option>
            </select>
          </label>

          <label>
            From
            <input type="date" value={form.startDate}
                   onChange={(e) => update('startDate', e.target.value)} required />
          </label>

          <label>
            To
            <input type="date" value={form.endDate}
                   onChange={(e) => update('endDate', e.target.value)} required />
          </label>

          <label className="grow">
            Reason (optional)
            <input type="text" value={form.reason}
                   onChange={(e) => update('reason', e.target.value)} />
          </label>

          <button type="submit">Submit</button>
        </form>
        {error && <p className="error">{error}</p>}
      </div>

      <div className="card">
        <h2>My requests</h2>
        {loading ? <p className="muted">Loading...</p> : <LeaveTable leaves={leaves} onWithdraw={handleWithdraw} />}
      </div>
    </>
  );
}
