
import 'app-stylesheets/App.scss'
import { BrowserRouter, Route, Routes } from 'react-router';
import { adminRoutes } from './pages/admin/routes';
import { entryRoutes } from './pages/entries';
import { resourceRoutes } from './pages/resources';
import { LandingPage } from './pages/landing-page';
import { Layout } from './pages/layout';
import { NoPage } from './pages/no-page';
import { UserProfilePage } from './pages/user-profile-page';
import { ConfigGate } from './components/config-gate';
import { AuthGate } from './components/auth-gate';



export function App(){

  return (
        <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route path="/" element={<ConfigGate><AuthGate><Layout/></AuthGate></ConfigGate>}>
            <Route index element={<LandingPage />} />
            {resourceRoutes}
            {entryRoutes}
            {adminRoutes}
            <Route path="profile" element={<UserProfilePage />} />
            <Route path="*" element={<NoPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
  );

}

