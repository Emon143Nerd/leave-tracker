import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

const EMPTY = { name: '', email: '', password: '', department: '', role: 'EMPLOYEE' };

export default function Employees() {
  const { user } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);   // { id, name, department, role } or null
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

  async function handleCreate(event) {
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

  async function handleSave() {
    setError('');
    try {
      const { id, ...changes } = editing;
      // Never send our own role: the API refuses it, and the select is
      // disabled for our own row anyway.
      if (id === user.id) delete changes.role;
      await api.patch(`/employees/${id}`, changes);
      setEditing(null);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(person) {
    if (!window.confirm(`Delete ${person.name}? This cannot be undone.`)) return;
    setError('');
    try {
      await api.delete(`/employees/${person.id}`);
      await load();
    } catch (err) {
      // e.g. 409 when the employee has leave history - the database
      // refuses, and the server's message explains why.
      setError(err.message);
    }
  }

  return (
    <>
      <div className="card">
        <h2>Add employee</h2>
        <form className="row-form" onSubmit={handleCreate}>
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
      </div>

      <div className="card">
        <h2>Employees</h2>
        {error && <p className="error">{error}</p>}
        {loading ? <p className="muted">Loading...</p> : (
          <table className="table">
            <thead>
              <tr><th>Name</th><th>Email</th><th>Department</th><th>Role</th><th>Action</th></tr>
            </thead>
            <tbody>
              {employees.map((person) => {
                const isEditing = editing?.id === person.id;
                const isMe = person.id === user.id;

                if (isEditing) {
                  return (
                    <tr key={person.id}>
                      <td>
                        <input value={editing.name}
                               onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                      </td>
                      <td className="muted">{person.email}</td>
                      <td>
                        <input value={editing.department}
                               onChange={(e) => setEditing({ ...editing, department: e.target.value })} />
                      </td>
                      <td>
                        <select value={editing.role} disabled={isMe}
                                onChange={(e) => setEditing({ ...editing, role: e.target.value })}>
                          <option value="EMPLOYEE">Employee</option>
                          <option value="MANAGER">Manager</option>
                        </select>
                      </td>
                      <td className="actions">
                        <button onClick={handleSave}>Save</button>
                        <button className="ghost" onClick={() => setEditing(null)}>Cancel</button>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={person.id}>
                    <td>{person.name}{isMe && <span className="muted small"> (you)</span>}</td>
                    <td className="muted">{person.email}</td>
                    <td className="muted">{person.department || '-'}</td>
                    <td><span className={`badge ${person.role.toLowerCase()}`}>{person.role}</span></td>
                    <td className="actions">
                      <button className="ghost" onClick={() => setEditing({
                        id: person.id,
                        name: person.name,
                        department: person.department || '',
                        role: person.role,
                      })}>
                        Edit
                      </button>
                      {!isMe && (
                        <button className="ghost danger" onClick={() => handleDelete(person)}>
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
