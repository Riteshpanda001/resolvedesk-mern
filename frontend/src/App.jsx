import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AppLayout } from './layouts/AppLayout';
import { AuthProvider } from './context/AuthContext';
import { RequireAuth, RequireRole } from './routes/Guards';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { TicketListPage } from './pages/TicketListPage';
import { TicketCreatePage } from './pages/TicketCreatePage';
import { TicketDetailPage } from './pages/TicketDetailPage';
import { UserManagementPage } from './pages/UserManagementPage';
import { UnauthorizedPage, NotFoundPage } from './pages/StaticPages';
import { roles } from './constants/roles';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<RequireAuth />}>
            <Route element={<AppLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="tickets" element={<TicketListPage />} />
              <Route
                path="tickets/new"
                element={(
                  <RequireRole allowed={[roles.EMPLOYEE, roles.ADMIN]}>
                    <TicketCreatePage />
                  </RequireRole>
                )}
              />
              <Route path="tickets/:ticketId" element={<TicketDetailPage />} />
              <Route
                path="users"
                element={(
                  <RequireRole allowed={[roles.ADMIN]}>
                    <UserManagementPage />
                  </RequireRole>
                )}
              />
              <Route path="unauthorized" element={<UnauthorizedPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: { border: '1px solid #e2e8f0', borderRadius: '12px' },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
