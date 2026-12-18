import { useEffect, useState } from 'react';
import { api } from '../api.js';

const EMPTY = { name: '', email: '', password: '', department: '', role: 'EMPLOYEE' };

export default function Employees() {
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      setEmployees(await api.get('/employees'));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function update(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post('/employees', form);
      setForm(EMPTY);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <div className="card">
        <h2>Add employee</h2>
        <form className="row-form" onSubmit={handleSubmit}>
          <label className="grow">
            Name
            <input value={form.name} onChange={(e) => update('name', e.target.value)} required />
          </label>
          <label className="grow">
            Email
            <input type="email" value={form.email}
                   onChange={(e) => update('email', e.target.value)} required />
          </label>
          <label>
            Password
            <input type="password" value={form.password}
                   onChange={(e) => update('password', e.target.value)} required />
          </label>
          <label>
            Department
            <input value={form.department}
                   onChange={(e) => update('department', e.target.value)} />
          </label>
          <label>
            Role
            <select value={form.role} onChange={(e) => update('role', e.target.value)}>
              <option value="EMPLOYEE">Employee</option>
              <option value="MANAGER">Manager</option>
            </select>
          </label>
          <button type="submit">Add</button>
        </form>
        {error && <p className="error">{error}</p>}
      </div>

      <div className="card">
        <h2>Employees</h2>
        {loading ? <p className="muted">Loading...</p> : (
          <table className="table">
            <thead>
              <tr><th>Name</th><th>Email</th><th>Department</th><th>Role</th></tr>
            </thead>
            <tbody>
              {employees.map((person) => (
                <tr key={person.id}>
                  <td>{person.name}</td>
                  <td className="muted">{person.email}</td>
                  <td className="muted">{person.department || '-'}</td>
                  <td><span className={`badge ${person.role.toLowerCase()}`}>{person.role}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
