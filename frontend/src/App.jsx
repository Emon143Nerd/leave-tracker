import { Routes, Route, Navigate, NavLink } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Login from './pages/Login.jsx';
import MyLeaves from './pages/MyLeaves.jsx';
import AllLeaves from './pages/AllLeaves.jsx';
import Employees from './pages/Employees.jsx';

// Hiding a page in the browser is convenience, not security. Anyone can
// edit the URL, so the API checks the role again on every request. This
// guard exists so the UI is not confusing, not to protect data.
function Protected({ children, managerOnly = false }) {
  const { user } = useAuth();

  if (!user) return <Navigate to="/login" replace />;
  if (managerOnly && user.role !== 'MANAGER') return <Navigate to="/my-leaves" replace />;

  return children;
}

export default function App() {
  const { user, logout } = useAuth();

  return (
    <div className="app">
      {user && (
        <nav className="nav">
          <span className="brand">Leave Tracker</span>
          <NavLink to="/my-leaves">My leaves</NavLink>
          {user.role === 'MANAGER' && <NavLink to="/all-leaves">All requests</NavLink>}
          {user.role === 'MANAGER' && <NavLink to="/employees">Employees</NavLink>}
          <span className="spacer" />
          <span className="who">{user.name} · {user.role}</span>
          <button className="ghost" onClick={logout}>Log out</button>
        </nav>
      )}

      <main className="main">
        <Routes>
          <Route path="/login" element={user ? <Navigate to="/my-leaves" replace /> : <Login />} />
          <Route path="/my-leaves" element={<Protected><MyLeaves /></Protected>} />
          <Route path="/all-leaves" element={<Protected managerOnly><AllLeaves /></Protected>} />
          <Route path="/employees" element={<Protected managerOnly><Employees /></Protected>} />
          <Route path="*" element={<Navigate to={user ? '/my-leaves' : '/login'} replace />} />
        </Routes>
      </main>
    </div>
  );
}
