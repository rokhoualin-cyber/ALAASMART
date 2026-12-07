import type { ReactNode } from 'react';
import SplashPage from './SplashPage';
import HomePage from './HomePage';
import LiveTvPage from './LiveTvPage';
import FilmsPage from './FilmsPage';
import SeriesPage from './SeriesPage';
import SportPage from './SportPage';
import KidsPage from './KidsPage';
import SubscriptionsPage from './SubscriptionsPage';
import SettingsPage from './SettingsPage';
import AboutPage from './AboutPage';
import PairPage from './PairPage';

export interface RouteConfig {
  name: string;
  path: string;
  element: ReactNode;
  visible?: boolean;
  /** Accessible without login. Routes without this flag require authentication. Has no effect when RouteGuard is not in use. */
  public?: boolean;
  /** Rendered inside the TV shell (sidebar + header). */
  shell?: boolean;
}

export const routes: RouteConfig[] = [
  { name: 'Splash', path: '/splash', element: <SplashPage />, public: true },
  { name: 'Couplage mobile', path: '/pair/:code', element: <PairPage />, public: true },
  { name: 'Accueil', path: '/', element: <HomePage />, public: true, shell: true },
  { name: 'Live TV', path: '/live', element: <LiveTvPage />, public: true, shell: true },
  { name: 'Films', path: '/films', element: <FilmsPage />, public: true, shell: true },
  { name: 'Séries', path: '/series', element: <SeriesPage />, public: true, shell: true },
  { name: 'Sport', path: '/sport', element: <SportPage />, public: true, shell: true },
  { name: 'Kids', path: '/kids', element: <KidsPage />, public: true, shell: true },
  {
    name: 'Abonnements',
    path: '/subscriptions',
    element: <SubscriptionsPage />,
    public: true,
    shell: true,
  },
  { name: 'Paramètres', path: '/settings', element: <SettingsPage />, public: true, shell: true },
  { name: 'À propos', path: '/about', element: <AboutPage />, public: true, shell: true },
];
