import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';

const authMocks = vi.hoisted(() => ({
  login: vi.fn(),
  register: vi.fn(),
  me: vi.fn(),
}));

vi.mock('../services/auth', () => ({ authService: authMocks }));

function renderPage(page) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[page === 'login' ? '/login' : '/register']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<div>Signed in</div>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('authentication forms', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    authMocks.login.mockReset();
    authMocks.register.mockReset();
    authMocks.me.mockReset().mockResolvedValue({ user: null });
  });

  it('rejects an invalid email before sending login credentials', async () => {
    const user = userEvent.setup();
    renderPage('login');
    await user.type(screen.getByLabelText('Work email'), 'not-an-email');
    await user.type(screen.getByLabelText('Password'), 'Anything');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a valid work email');
    expect(authMocks.login).not.toHaveBeenCalled();
  });

  it('rejects a weak registration password and does not offer role selection', async () => {
    const user = userEvent.setup();
    renderPage('register');
    await user.type(screen.getByLabelText('Full name'), 'Avery User');
    await user.type(screen.getByLabelText('Work email'), 'avery@example.com');
    await user.type(screen.getByLabelText('Department'), 'Operations');
    await user.type(screen.getByLabelText('Password'), 'weakpassword');
    await user.click(screen.getByRole('button', { name: 'Create employee account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Include a lowercase letter');
    expect(authMocks.register).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(/role/i)).not.toBeInTheDocument();
  });

  it('does not submit passwords exceeding bcrypt byte length', async () => {
    renderPage('login');
    fireEvent.change(screen.getByLabelText('Work email'), { target: { value: 'avery@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: `${'a'.repeat(71)}é` } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('72 UTF-8 bytes');
    expect(authMocks.login).not.toHaveBeenCalled();
  });
});
