import { createBrowserRouter, Navigate } from 'react-router-dom';
import { App } from './App';
import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { RequireAuth } from '../features/auth/RequireAuth';
import { CvDetailPage } from '../features/cv/CvDetailPage';
import { CvEditPage } from '../features/cv/CvEditPage';
import { CvListPage } from '../features/cv/CvListPage';
import { RequireRole } from '../features/auth/RequireRole';
import { Roles } from '../features/auth/roles';
import { UsersPage } from '../features/admin/UsersPage';
import { SettingsPage } from '../features/admin/SettingsPage';
import { TokenUsagePage } from '../features/admin/TokenUsagePage';
import { ProfileSettingsPage } from '../features/auth/ProfileSettingsPage';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <RequireAuth><CvListPage /></RequireAuth> },
      { path: 'upload', element: <RequireAuth><CvEditPage /></RequireAuth> },
      { path: 'cvs/:id', element: <RequireAuth><CvDetailPage /></RequireAuth> },
      { path: 'cvs/:id/edit', element: <RequireAuth><CvEditPage /></RequireAuth> },
      { path: 'profile', element: <RequireAuth><ProfileSettingsPage /></RequireAuth> },
      {
        path: 'admin',
        element: (
          <RequireAuth>
            <RequireRole role={Roles.Admin}>
              <Navigate to="/admin/users" replace />
            </RequireRole>
          </RequireAuth>
        )
      },
      {
        path: 'admin/users',
        element: (
          <RequireAuth>
            <RequireRole role={Roles.Admin}>
              <UsersPage />
            </RequireRole>
          </RequireAuth>
        )
      },
      {
        path: 'admin/token-usage',
        element: (
          <RequireAuth>
            <RequireRole role={Roles.Admin}>
              <TokenUsagePage />
            </RequireRole>
          </RequireAuth>
        )
      },
      {
        path: 'admin/settings',
        element: (
          <RequireAuth>
            <RequireRole role={Roles.Admin}>
              <SettingsPage />
            </RequireRole>
          </RequireAuth>
        )
      }
    ]
  }
]);
