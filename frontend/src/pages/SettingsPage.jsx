import { useEffect, useState } from 'react';
import { CheckCircle2, Moon, Server, ShieldCheck, Sun, XCircle } from 'lucide-react';
import { authApi, healthApi, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

const StatusPill = ({ ok, trueLabel = 'Configured', falseLabel = 'Not Configured' }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${ok
      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
      : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
      }`}
  >
    {ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
    {ok ? trueLabel : falseLabel}
  </span>
);

const SettingsPage = () => {
  const { user, updateUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    currentPassword: '',
    newPassword: '',
  });
  const [saving, setSaving] = useState(false);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    const fetchHealth = async () => {
      try {
        const status = await healthApi.check();
        setHealth(status);
      } catch {
        setHealth(null);
      }
    };
    fetchHealth();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { name: profileForm.name };
      if (profileForm.newPassword) {
        payload.currentPassword = profileForm.currentPassword;
        payload.newPassword = profileForm.newPassword;
      }
      const res = await authApi.updateProfile(payload);
      updateUser(res.data.user);
      setProfileForm((prev) => ({ ...prev, currentPassword: '', newPassword: '' }));
      toast.success(res.message || 'Profile updated.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Profile Settings */}
      <form onSubmit={handleSaveProfile} className="card p-6 lg:col-span-7">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Account & Security
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
          Update your display name or rotate your account password.
        </p>

        <div className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Email</label>
            <input type="email" disabled value={user?.email || ''} className="input-field opacity-70" />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Full Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={profileForm.name}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
              className="input-field"
            />
          </div>

          <div className="grid gap-4 border-t border-slate-100 pt-4 dark:border-zinc-800 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Current Password</label>
              <input
                type="password"
                value={profileForm.currentPassword}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, currentPassword: e.target.value })
                }
                placeholder="Required to change password"
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">New Password</label>
              <input
                type="password"
                minLength={6}
                value={profileForm.newPassword}
                onChange={(e) => setProfileForm({ ...profileForm, newPassword: e.target.value })}
                placeholder="Minimum 6 characters"
                className="input-field"
              />
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : 'Save Account Settings'}
          </button>
        </div>
      </form>

      {/* Appearance & System Diagnostics */}
      <div className="space-y-6 lg:col-span-5">
        <div className="card p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">Appearance</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Switch between light and dark SaaS themes.
          </p>
          <button
            type="button"
            onClick={toggleTheme}
            className="btn-secondary mt-4 w-full justify-between"
          >
            <span>Current Theme: {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <div className="card p-6">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
              Environment & API Status
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Secrets remain safely on the backend via <code>backend/.env</code>.
          </p>

          <div className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-zinc-400">Backend API</span>
              <StatusPill ok={Boolean(health)} trueLabel="Online" falseLabel="Offline" />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-zinc-400">MongoDB Atlas</span>
              <StatusPill
                ok={health?.database === 'connected'}
                trueLabel="Connected"
                falseLabel={health?.database || 'Disconnected'}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-zinc-400">
                Gemini AI ({health?.aiModel || 'gemini-2.5-flash'})
              </span>
              <StatusPill ok={Boolean(health?.geminiConfigured ?? health?.aiConfigured)} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-zinc-400">
                Pinecone ({health?.pineconeIndex || 'Vector Search'})
              </span>
              <StatusPill ok={Boolean(health?.pineconeConfigured)} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-zinc-400">JWT Secret</span>
              <StatusPill ok={Boolean(health?.jwtConfigured)} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;

