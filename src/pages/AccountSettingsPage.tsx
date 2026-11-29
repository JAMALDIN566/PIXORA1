import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { DashboardLayout } from '@/src/components/DashboardLayout';
import { useAuth } from '@/src/context/AuthContext';
import { supabase } from '@/src/lib/supabase';
import { formatDateTime } from '@/src/utils/fileValidation';

export function AccountSettingsPage() {
  const { user, profile, refreshProfile, updatePassword } = useAuth();

  const [displayName, setDisplayName] = useState(profile?.display_name || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (profile?.display_name !== undefined) {
      setDisplayName(profile.display_name);
    }
  }, [profile?.display_name]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !user) return;
    setProfileMsg(null);
    if (!displayName.trim()) {
      setProfileMsg({ type: 'error', text: 'Display name cannot be empty.' });
      return;
    }

    setSavingProfile(true);
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: displayName.trim() })
      .eq('id', user.id);

    setSavingProfile(false);
    if (error) {
      setProfileMsg({ type: 'error', text: error.message });
      return;
    }

    await refreshProfile();
    setProfileMsg({ type: 'success', text: 'Profile updated successfully.' });
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    if (newPassword.length < 8) {
      setPasswordMsg({ type: 'error', text: 'Password must be at least 8 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'error', text: 'Passwords do not match.' });
      return;
    }

    setSavingPassword(true);
    const res = await updatePassword(newPassword);
    setSavingPassword(false);

    if (res.error) {
      setPasswordMsg({ type: 'error', text: res.error });
      return;
    }

    setNewPassword('');
    setConfirmPassword('');
    setPasswordMsg({ type: 'success', text: 'Password updated successfully.' });
  };

  return (
    <DashboardLayout
      title="Account Settings"
      subtitle="Manage your profile details, security credentials, and account metadata."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
          <h2 className="font-display text-base font-semibold text-zinc-900">Profile Details</h2>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            {profileMsg && (
              <div
                className={`flex items-start gap-2 p-3 rounded-lg border text-xs ${
                  profileMsg.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                {profileMsg.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{profileMsg.text}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="settings-display-name"
                className="block text-xs font-medium text-zinc-700 mb-1.5"
              >
                Display name
              </label>
              <input
                id="settings-display-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Email</label>
              <input
                type="text"
                readOnly
                value={user?.email || ''}
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-600"
              />
            </div>

            <div className="pt-2 border-t border-zinc-100 grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-zinc-500">Account Role</p>
                <p className="mt-1 font-medium text-zinc-900 capitalize">
                  {profile?.role?.replace('_', ' ') || 'user'}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Registered</p>
                <p className="mt-1 font-medium text-zinc-900 tabular-nums">
                  {formatDateTime(profile?.created_at || user?.created_at)}
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors disabled:opacity-50"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </section>

        <section className="lg:col-span-6 bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
          <h2 className="font-display text-base font-semibold text-zinc-900">Change Password</h2>

          <form onSubmit={handlePasswordUpdate} className="space-y-4">
            {passwordMsg && (
              <div
                className={`flex items-start gap-2 p-3 rounded-lg border text-xs ${
                  passwordMsg.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                {passwordMsg.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{passwordMsg.text}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="settings-new-pw"
                className="block text-xs font-medium text-zinc-700 mb-1.5"
              >
                New password
              </label>
              <input
                id="settings-new-pw"
                type="password"
                minLength={8}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div>
              <label
                htmlFor="settings-confirm-pw"
                className="block text-xs font-medium text-zinc-700 mb-1.5"
              >
                Confirm new password
              </label>
              <input
                id="settings-confirm-pw"
                type="password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="px-5 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors disabled:opacity-50"
            >
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </section>
      </div>
    </DashboardLayout>
  );
}
