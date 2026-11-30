import { BrowserRouter, useRoutes, useNavigate, useLocation } from 'react-router-dom';
import { Suspense, lazy, useEffect } from 'react';
import { HellFall } from './hellfall';
import { Header } from './header';
import { CardRoute } from './CardRoute';
import { SuspenseLoadingCube } from './SuspenseLoadingCube';
import { FrontPage } from './front-page';

const Hellscubes = lazy(() => import('./cube-resources').then(m => ({ default: m.Hellscubes })));
const DeckBuilder = lazy(() => import('./deck-builder').then(m => ({ default: m.DeckBuilder })));
const Draft = lazy(() => import('./draft').then(m => ({ default: m.Draft })));
const Decks = lazy(() => import('./decks/Decks').then(m => ({ default: m.Decks })));
const WatchwolfWar = lazy(() =>
  import('./watchWolf/WatchWolfWar').then(m => ({ default: m.WatchwolfWar }))
);
const Watchwolfresults = lazy(() =>
  import('./watchWolf/WatchWolfResults').then(m => ({ default: m.Watchwolfresults }))
);
const Login = lazy(() => import('./auth/Login').then(m => ({ default: m.Login })));
// const Settings = lazy(() => import('./auth/Settings').then(m => ({ default: m.Settings })));
const ReviewPage = lazy(() => import('./review/ReviewPage').then(m => ({ default: m.ReviewPage })));
const AddCardPage = lazy(() =>
  import('./hellfall/card/AddCardPage').then(m => ({ default: m.AddCardPage }))
);
const AdvancedSearch = lazy(() =>
  import('./hellfall/advanced/AdvancedSearch').then(m => ({
    default: m.AdvancedSearch,
  }))
);
const Syntax = lazy(() => import('./hellfall/Syntax').then(m => ({ default: m.Syntax })));
const Random = lazy(() => import('./hellfall/Random').then(m => ({ default: m.Random })));
const ThemesArchive = lazy(() => import('./front-page').then(m => ({ default: m.ThemesArchive })));
const FrontPageSubmit = lazy(() =>
  import('./front-page').then(m => ({ default: m.FrontPageSubmit }))
);
const FrontPageAdmin = lazy(() =>
  import('./front-page').then(m => ({ default: m.FrontPageAdmin }))
);

/** Search query params that used to live on `/` — upgrade to `/search`. */
const SEARCH_UPGRADE_PARAMS = new Set(['q', 'unique', 'as', 'order', 'page']);

const RedirectBase = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (location.pathname.startsWith('/hellfall')) {
      const newPath = location.pathname.replace('/hellfall', '') + location.search;
      navigate(newPath, { replace: true, flushSync: true });
      return;
    }

    if (location.pathname === '/' || location.pathname === '') {
      const params = new URLSearchParams(location.search);
      const hasSearchParams = [...params.keys()].some(key => SEARCH_UPGRADE_PARAMS.has(key));
      if (hasSearchParams) {
        navigate(`/search${location.search}`, { replace: true, flushSync: true });
      }
    }
  }, [location, navigate]);

  return null;
};

const ApplicationRoutes = () => {
  return useRoutes([
    { path: '/hellscubes/*', element: <Hellscubes /> },
    { path: '/deck-builder/*', element: <DeckBuilder /> },
    { path: '/draft', element: <Draft /> },
    { path: '/decks/*', element: <Decks /> },
    { path: '/', element: <FrontPage /> },
    { path: '/search', element: <HellFall /> },
    { path: '/advanced', element: <AdvancedSearch /> },
    { path: '/syntax', element: <Syntax /> },
    { path: '/card/*', element: <CardRoute /> },
    { path: '/random', element: <Random /> },
    { path: '/login', element: <Login /> },
    // { path: '/settings', element: <Settings /> },
    { path: '/review/*', element: <ReviewPage /> },
    { path: '/cards/new', element: <AddCardPage /> },
    { path: '/themes', element: <ThemesArchive /> },
    { path: '/front-page/submit', element: <FrontPageSubmit /> },
    { path: '/front-page/admin', element: <FrontPageAdmin /> },
    { path: '/Watchwolfwar', element: <WatchwolfWar /> },
    { path: '/Watchwolfresults', element: <Watchwolfresults /> },
  ]);
};

export const App = () => {
  return (
    <BrowserRouter>
      <RedirectBase />
      <Suspense fallback={<SuspenseLoadingCube />}>
        <Header />
        <ApplicationRoutes />
      </Suspense>
    </BrowserRouter>
  );
};
