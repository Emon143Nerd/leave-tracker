import { createContext, useContext, useState } from 'react';
import { api, saveSession, loadUser, clearSession } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // Initialised from localStorage, so a refresh does not log you out.
  const [user, setUser] = useState(loadUser);

  async function login(email, password) {
    const data = await api.post('/auth/login', { email, password });
    saveSession(data.token, data.user);
    setUser(data.user);
  }

  function logout() {
    clearSession();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// Context rather than passing user through every component: the current
// user is needed at many unrelated depths (nav, route guards, pages).
export function useAuth() {
  return useContext(AuthContext);
}
