import { useEffect, useState } from 'react';
import { api } from '../api.js';
import LeaveTable from '../components/LeaveTable.jsx';

const TODAY = new Date().toISOString().slice(0, 10);

export default function MyLeaves() {
  const [leaves, setLeaves] = useState([]);
  const [form, setForm] = useState({
    type: 'ANNUAL', startDate: TODAY, endDate: TODAY, reason: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      // The API returns only this user's rows - the role in the token
      // decides that, so the frontend sends no filter at all.
      setLeaves(await api.get('/leaves'));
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

  return (
    <>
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
        {loading ? <p className="muted">Loading...</p> : <LeaveTable leaves={leaves} />}
      </div>
    </>
  );
}
