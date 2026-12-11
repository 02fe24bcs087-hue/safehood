import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';

const AuthContext = createContext(null);

/**
 * Provides logged-in user state, login(), register(), forgotPassword(), and logout().
 * Opens directly with no splash screen when no saved token is present.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() =>
    Boolean(localStorage.getItem('safehood_token'))
  );

  useEffect(() => {
    const token = localStorage.getItem('safehood_token');
    if (!token) {
      setLoading(false);
      return;
    }

    apiRequest('/api/auth/me')
      .then((data) => {
        setUser(data.user);
      })
      .catch(() => {
        localStorage.removeItem('safehood_token');
        setUser(null);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  async function login({ identifier, password }) {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    localStorage.setItem('safehood_token', data.token);
    setUser(data.user);
    return data.user;
  }

  async function register({ name, phone, email, password, confirmPassword }) {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, phone, email, password, confirmPassword }),
    });
    localStorage.setItem('safehood_token', data.token);
    setUser(data.user);
    return data.user;
  }

  async function forgotPassword({ identifier, newPassword, confirmPassword }) {
    return apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ identifier, newPassword, confirmPassword }),
    });
  }

  function logout() {
    localStorage.removeItem('safehood_token');
    setUser(null);
  }

  function updateUser(nextUser) {
    setUser(nextUser);
  }

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, forgotPassword, logout, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
