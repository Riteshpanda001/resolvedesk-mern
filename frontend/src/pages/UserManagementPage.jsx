import { useCallback, useEffect, useState } from 'react';
import { Search, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { roles, roleLabels } from '../constants/roles';
import { usersService } from '../services/users';
import { getApiError } from '../services/http';
import { formatDate, initials } from '../utils/format';
import { Button, Card, EmptyState, ErrorState, LoadingState, Modal, PageHeader, Pagination } from '../components/ui';

function passwordError(value) {
  if (new TextEncoder().encode(value).length > 72) return 'Password must not exceed 72 UTF-8 bytes.';
  if (value.length < 12) return 'Password must be at least 12 characters.';
  if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/[0-9]/.test(value) || !/[^A-Za-z0-9]/.test(value)) {
    return 'Include lowercase, uppercase, numeric and special characters.';
  }
  return '';
}

function UserManagementPage() {
  const [filters, setFilters] = useState({ q: '', role: '', isActive: '' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ users: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [pendingChange, setPendingChange] = useState(null);
  const [form, setForm] = useState({
    name: '', email: '', password: '', department: '', role: roles.ENGINEER,
  });
  const [formError, setFormError] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = Object.fromEntries(Object.entries({ ...filters, page, limit: 10 }).filter(([, value]) => value !== ''));
      setResult(await usersService.list(params));
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    const timer = window.setTimeout(load, filters.q ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [load, retry, filters.q]);

  function setFilter(key, value) {
    setPage(1);
    setFilters((previous) => ({ ...previous, [key]: value }));
  }

  async function setUserField(user, changes) {
    setBusyId(user.id);
    try {
      await usersService.update(user.id, changes);
      toast.success('User updated.');
      await load();
      return true;
    } catch (requestError) {
      toast.error(getApiError(requestError));
      return false;
    } finally {
      setBusyId('');
    }
  }

  function requestRoleChange(account, nextRole) {
    if (account.isActive && account.role === roles.ADMIN && nextRole !== roles.ADMIN) {
      setPendingChange({ account, changes: { role: nextRole }, action: 'demote' });
      return;
    }
    void setUserField(account, { role: nextRole });
  }

  function requestStatusChange(account) {
    if (account.isActive) {
      setPendingChange({ account, changes: { isActive: false }, action: 'deactivate' });
      return;
    }
    void setUserField(account, { isActive: true });
  }

  async function createUser(event) {
    event.preventDefault();
    setFormError('');
    const passwordMessage = passwordError(form.password);
    if (passwordMessage) {
      setFormError(passwordMessage);
      return;
    }
    if (!form.name.trim() || form.name.trim().length > 100
      || !form.department.trim() || form.department.trim().length > 80
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
      || form.email.trim().length > 254) {
      setFormError('Check the name, work email and department fields.');
      return;
    }
    setCreating(true);
    try {
      await usersService.create({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        department: form.department.trim(),
        role: form.role,
      });
      toast.success('User account created.');
      setCreateOpen(false);
      setForm({ name: '', email: '', password: '', department: '', role: roles.ENGINEER });
      await load();
    } catch (requestError) {
      setFormError(getApiError(requestError));
    } finally {
      setCreating(false);
    }
  }

  return (
    <>
      <PageHeader
        title="User management"
        subtitle="Create support accounts and manage role and access status."
        action={<Button icon={UserPlus} onClick={() => { setFormError(''); setCreateOpen(true); }}>Add user</Button>}
      />
      <Card>
        <div className="toolbar">
          <label className="toolbar-search">
            <Search size={15} aria-hidden="true" />
            <span className="sr-only">Search users</span>
            <input className="input" type="search" maxLength={150} placeholder="Search name, email or department…" value={filters.q} onChange={(event) => setFilter('q', event.target.value)} />
          </label>
          <div className="filter-row">
            <select className="select" aria-label="Filter users by role" value={filters.role} onChange={(event) => setFilter('role', event.target.value)}>
              <option value="">All roles</option>
              {Object.values(roles).map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}
            </select>
            <select className="select" aria-label="Filter users by account status" value={filters.isActive} onChange={(event) => setFilter('isActive', event.target.value)}>
              <option value="">All account statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>
        </div>
        {loading ? <LoadingState label="Loading users" /> : error
          ? <ErrorState description={error} onRetry={() => setRetry((value) => value + 1)} />
          : result.users.length === 0
            ? <EmptyState title="No users found" description="Try another search or create an account." />
            : (
              <>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>User</th><th>Department</th><th>Role</th><th>Status</th><th>Joined</th><th>Account controls</th></tr></thead>
                    <tbody>
                      {result.users.map((account) => (
                        <tr key={account.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                              <span className="avatar" aria-hidden="true">{initials(account.name)}</span>
                              <span><span className="table-primary">{account.name}</span><span className="table-secondary" style={{ display: 'block' }}>{account.email}</span></span>
                            </div>
                          </td>
                          <td>{account.department}</td>
                          <td>
                            <select
                              className="select"
                              aria-label={`Role for ${account.name}`}
                              value={account.role}
                              disabled={busyId === account.id}
                              onChange={(event) => requestRoleChange(account, event.target.value)}
                            >
                              {Object.values(roles).map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}
                            </select>
                          </td>
                          <td><span className={`badge ${account.isActive ? 'badge-status-resolved' : 'badge-status-closed'}`}>{account.isActive ? 'Active' : 'Inactive'}</span></td>
                          <td>{formatDate(account.createdAt)}</td>
                          <td>
                            <Button
                              variant={account.isActive ? 'secondary' : 'primary'}
                              disabled={busyId === account.id}
                              onClick={() => requestStatusChange(account)}
                            >
                              {busyId === account.id ? 'Saving…' : account.isActive ? 'Deactivate' : 'Activate'}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination page={result.pagination?.page || page} totalPages={result.pagination?.totalPages || 1} onPageChange={setPage} />
              </>
            )}
      </Card>
      {createOpen && (
        <Modal title="Create a support account" onClose={() => setCreateOpen(false)}>
          <form onSubmit={createUser}>
            <div className="form-grid">
              <label className="field span-2"><span className="field-label">Full name</span><input className="input" required maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
              <label className="field span-2"><span className="field-label">Work email</span><input className="input" type="email" required maxLength={254} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
              <label className="field"><span className="field-label">Department</span><input className="input" required maxLength={80} value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} /></label>
              <label className="field"><span className="field-label">Role</span><select className="select" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}><option value={roles.ENGINEER}>IT Support Engineer</option><option value={roles.ADMIN}>Administrator</option></select></label>
              <label className="field span-2"><span className="field-label">Temporary password</span><input className="input" type="password" autoComplete="new-password" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /><span className="table-secondary">12+ characters, mixed case, a number and symbol; maximum 72 UTF-8 bytes.</span></label>
            </div>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="form-actions">
              <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={creating}>{creating ? 'Creating…' : 'Create user'}</Button>
            </div>
          </form>
        </Modal>
      )}
      {pendingChange && (
        <Modal
          title={pendingChange.action === 'deactivate' ? 'Deactivate this account?' : 'Change administrator role?'}
          onClose={() => setPendingChange(null)}
        >
          <p className="detail-copy">
            {pendingChange.action === 'deactivate'
              ? `${pendingChange.account.name} will no longer be able to sign in.`
              : `${pendingChange.account.name} will lose administrator access.`}
            {' '}The backend will reject changes that would remove the last active administrator.
          </p>
          <div className="form-actions">
            <Button variant="secondary" onClick={() => setPendingChange(null)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={busyId === pendingChange.account.id}
              onClick={async () => {
                if (await setUserField(pendingChange.account, pendingChange.changes)) setPendingChange(null);
              }}
            >
              {pendingChange.action === 'deactivate' ? 'Deactivate account' : 'Change role'}
            </Button>
          </div>
        </Modal>
      )}
      {result.pagination?.total > 0 && <p className="table-secondary" style={{ marginTop: 10 }}>{result.pagination.total} user accounts · Role or access changes may be restricted to protect the last active administrator.</p>}
    </>
  );
}

export { UserManagementPage };
