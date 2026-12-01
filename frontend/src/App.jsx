import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Toaster } from 'sonner';
import router from './app/router';
import { queryClient } from './app/queryClient';
import { getMeRequest } from './features/auth/authApi';
import { clearAuthSession, setAuthSession } from './features/auth/authSlice';
import { registerUnauthorizedHandler } from './services/apiClient';
import { applyThemeToDocument, resolveThemeMode } from './styles/theme';
import ErrorBoundary from './components/common/ErrorBoundary';

export const App = () => {
  const dispatch = useDispatch();
  const { themeMode, themeAccent } = useSelector((state) => state.ui);
  const resolvedTheme = resolveThemeMode(themeMode);

  useEffect(() => {
    applyThemeToDocument({ mode: themeMode, accent: themeAccent });
  }, [themeMode, themeAccent]);

  useEffect(() => {
    if (themeMode !== 'system' || !window.matchMedia) return undefined;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      applyThemeToDocument({ mode: 'system', accent: themeAccent });
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [themeMode, themeAccent]);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      dispatch(clearAuthSession());
      queryClient.clear();
    });

    let active = true;
    const restoreSession = async () => {
      try {
        const res = await getMeRequest();
        if (active) {
          dispatch(setAuthSession(res.data));
        }
      } catch {
        if (active) {
          dispatch(clearAuthSession());
        }
      }
    };

    restoreSession();
    return () => {
      active = false;
    };
  }, [dispatch]);

  return (
    <ErrorBoundary>
      <RouterProvider router={router} />
      <Toaster position="top-right" richColors closeButton theme={resolvedTheme} />
    </ErrorBoundary>
  );
};

export default App;
