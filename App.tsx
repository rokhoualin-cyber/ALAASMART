import React, { useEffect } from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import IntersectObserver from '@/components/common/IntersectObserver';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/contexts/AuthContext';
import { AppProvider } from '@/contexts/AppContext';
import { TvShell } from '@/components/layouts/TvShell';

import { routes } from './routes';

const SPLASH_FLAG = 'islamsmart_splash_seen';

function SplashGate() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (location.pathname !== '/') return;
    if (sessionStorage.getItem(SPLASH_FLAG)) return;
    sessionStorage.setItem(SPLASH_FLAG, '1');
    navigate('/splash', { replace: true });
  }, [location.pathname, navigate]);

  return null;
}

const App: React.FC = () => {
  return (
    <Router>
      <AuthProvider>
        <AppProvider>
          <IntersectObserver />
          <SplashGate />
          <Routes>
            {routes.map((route) => (
              <Route
                key={route.path}
                path={route.path}
                element={
                  route.shell ? <TvShell>{route.element}</TvShell> : route.element
                }
              />
            ))}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Toaster />
        </AppProvider>
      </AuthProvider>
    </Router>
  );
};

export default App;
