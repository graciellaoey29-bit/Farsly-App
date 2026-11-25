import { useState, useEffect } from 'react';
import { AuthContext } from './AuthContext';
import { apiGetMe, apiLogout } from '../utils/api';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const storedUser = localStorage.getItem('farsly_user');
      const parsed = storedUser ? JSON.parse(storedUser) : null;
      if (parsed && (!parsed.id || !parsed.role)) {
        localStorage.removeItem('farsly_user');
        return null;
      }
      return parsed;
    } catch {
      localStorage.removeItem('farsly_user');
      return null;
    }
  });

  const [loading, setLoading] = useState(() => {
    try {
      return Boolean(localStorage.getItem('farsly_token'));
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const token = localStorage.getItem('farsly_token');
    if (!token) {
      return;
    }

    let isMounted = true;
    apiGetMe()
      .then((data) => {
        if (isMounted && data?.user) {
          setUser(data.user);
          localStorage.setItem('farsly_user', JSON.stringify(data.user));
        }
      })
      .catch(() => {
        if (isMounted) {
          apiLogout();
          setUser(null);
          localStorage.removeItem('farsly_user');
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const login = (userData) => {
    setUser(userData);
    localStorage.setItem('farsly_user', JSON.stringify(userData));
  };

  const logout = () => {
    apiLogout();
    setUser(null);
    localStorage.removeItem('farsly_user');
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
