import type { ReactNode } from 'react';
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
import { getCurrentUser } from '../features/auth/authStore';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <RequireAuth><HomeRoute /></RequireAuth> },
      { path: 'upload', element: <RequireAuth><RequireCvAccess><CvEditPage /></RequireCvAccess></RequireAuth> },
      { path: 'cvs/:id', element: <RequireAuth><RequireCvAccess><CvDetailPage /></RequireCvAccess></RequireAuth> },
      { path: 'cvs/:id/edit', element: <RequireAuth><RequireCvAccess><CvEditPage /></RequireCvAccess></RequireAuth> },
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
      }
    ]
  }
]);

function HomeRoute() {
  const user = getCurrentUser();

  if (user?.roles?.includes(Roles.Admin)) {
    return <Navigate to="/admin/users" replace />;
  }

  return <CvListPage />;
}

function RequireCvAccess({ children }: { children: ReactNode }) {
  const user = getCurrentUser();

  if (user?.roles?.includes(Roles.Admin)) {
    return <Navigate to="/admin/users" replace />;
  }

  return <>{children}</>;
}
