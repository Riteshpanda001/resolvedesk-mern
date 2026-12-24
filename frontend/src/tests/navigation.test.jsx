import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { AuthProvider } from '../context/AuthContext';
import { RequireAuth, RequireRole } from '../routes/Guards';
import { UnauthorizedPage } from '../pages/StaticPages';
import { roles } from '../constants/roles';

const authMocks = vi.hoisted(() => ({ login: vi.fn(), register: vi.fn(), me: vi.fn() }));
vi.mock('../services/auth', () => ({ authService: authMocks }));

function renderWorkspace(role, path = '/') {
  window.sessionStorage.setItem('resolvedesk.session-token', 'test-token');
  authMocks.me.mockResolvedValue({
    user: { id: 'user-1', name: 'Casey Example', email: 'casey@example.com', role, department: 'Operations' },
  });
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<RequireAuth />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<div>Overview content</div>} />
              <Route path="/tickets" element={<div>Tickets content</div>} />
              <Route path="/users" element={<RequireRole allowed={[roles.ADMIN]}><div>Admin users content</div></RequireRole>} />
              <Route path="/unauthorized" element={<UnauthorizedPage />} />
            </Route>
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('protected and role-aware navigation', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    authMocks.me.mockReset();
  });

  it('keeps employees out of user administration and hides admin navigation', async () => {
    renderWorkspace(roles.EMPLOYEE, '/users');
    expect(await screen.findByText('Access restricted')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'User management' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'New ticket' })).toBeInTheDocument();
  });

  it('does not show ticket creation or user controls to engineers', async () => {
    renderWorkspace(roles.ENGINEER);
    expect(await screen.findByText('Overview content')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Assigned tickets' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'New ticket' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'User management' })).not.toBeInTheDocument();
  });

  it('shows administrator navigation only to administrators', async () => {
    renderWorkspace(roles.ADMIN);
    await waitFor(() => expect(screen.getByRole('link', { name: 'User management' })).toBeInTheDocument());
    expect(screen.getByRole('link', { name: 'New ticket' })).toBeInTheDocument();
  });

  it('redirects users without a restored session to sign in', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/tickets']}>
          <Routes>
            <Route path="/login" element={<div>Sign in to continue</div>} />
            <Route element={<RequireAuth />}>
              <Route element={<AppLayout />}>
                <Route path="/tickets" element={<div>Private ticket list</div>} />
              </Route>
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );
    expect(await screen.findByText('Sign in to continue')).toBeInTheDocument();
    expect(screen.queryByText('Private ticket list')).not.toBeInTheDocument();
  });
});
