import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Image as ImageIcon,
  LogOut,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { BrandMark } from '@/src/components/BrandMark';
import { useAuth } from '@/src/context/AuthContext';
import {
  getShareableImageUrl,
  getSignedImageUrl,
  STORAGE_BUCKET,
  supabase,
} from '@/src/lib/supabase';
import type {
  AdminImageRecord,
  AdminOverviewStats,
  AdminUserRecord,
  UserRole,
} from '@/src/types/pixora';
import { formatDateTime, formatFileSize, formatShortDate } from '@/src/utils/fileValidation';

type AdminTab = 'overview' | 'users' | 'images';

export function AdminDashboard() {
  const { user, profile, signOut } = useAuth();
  const isSuperAdmin = profile?.role === 'super_admin';

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [images, setImages] = useState<AdminImageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended' | 'unconfirmed'>(
    'all'
  );
  const [imageSearch, setImageSearch] = useState('');

  const [selectedUser, setSelectedUser] = useState<AdminUserRecord | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);

    try {
      const [overviewRes, usersRes, imagesRes] = await Promise.all([
        supabase.rpc('admin_get_overview'),
        supabase.rpc('admin_list_users'),
        supabase.rpc('admin_list_images'),
      ]);

      if (overviewRes.error) throw new Error(overviewRes.error.message);
      if (usersRes.error) throw new Error(usersRes.error.message);
      if (imagesRes.error) throw new Error(imagesRes.error.message);

      setOverview(overviewRes.data as AdminOverviewStats);
      setUsers((usersRes.data || []) as AdminUserRecord[]);

      const rawImages = (imagesRes.data || []) as AdminImageRecord[];
      const withUrls = await Promise.all(
        rawImages.map(async (img) => {
          const signed = await getSignedImageUrl(img.storage_path, 3600);
          return { ...img, signed_url: signed || undefined };
        })
      );
      setImages(withUrls);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load administrator data. Ensure schema.sql admin RPCs are installed.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter === 'suspended' && !u.is_suspended) return false;
      if (statusFilter === 'active' && (u.is_suspended || !u.email_confirmed_at)) return false;
      if (statusFilter === 'unconfirmed' && u.email_confirmed_at) return false;
      if (!q) return true;
      return (
        u.id.toLowerCase().includes(q) ||
        (u.display_name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, roleFilter, statusFilter]);

  const filteredImages = useMemo(() => {
    const q = imageSearch.trim().toLowerCase();
    if (!q) return images;
    return images.filter(
      (img) =>
        (img.title || '').toLowerCase().includes(q) ||
        img.original_filename.toLowerCase().includes(q) ||
        img.short_code.toLowerCase().includes(q) ||
        (img.owner_display_name || '').toLowerCase().includes(q) ||
        (img.owner_email || '').toLowerCase().includes(q)
    );
  }, [images, imageSearch]);

  const selectedUserImages = useMemo(() => {
    if (!selectedUser) return [];
    return images.filter((img) => img.user_id === selectedUser.id);
  }, [images, selectedUser]);

  const handleRoleChange = async (targetUser: AdminUserRecord, newRole: UserRole) => {
    if (!supabase || !isSuperAdmin) return;
    setBusyActionId(targetUser.id);
    setError(null);
    setFeedback(null);

    const { error: rpcErr } = await supabase.rpc('admin_set_user_role', {
      target_user_id: targetUser.id,
      new_role: newRole,
    });

    setBusyActionId(null);
    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }

    setFeedback(`Updated role for ${targetUser.email} to ${newRole.replace('_', ' ')}.`);
    await loadAdminData();
    if (selectedUser?.id === targetUser.id) {
      setSelectedUser((prev) => (prev ? { ...prev, role: newRole } : null));
    }
  };

  const handleToggleSuspension = async (targetUser: AdminUserRecord) => {
    if (!supabase) return;
    setBusyActionId(targetUser.id);
    setError(null);
    setFeedback(null);

    const nextSuspend = !targetUser.is_suspended;
    const { error: rpcErr } = await supabase.rpc('admin_set_user_suspension', {
      target_user_id: targetUser.id,
      suspend: nextSuspend,
    });

    setBusyActionId(null);
    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }

    setFeedback(
      nextSuspend
        ? `Suspended ${targetUser.email}. Their uploads and public links are disabled.`
        : `Restored access for ${targetUser.email}.`
    );
    await loadAdminData();
    if (selectedUser?.id === targetUser.id) {
      setSelectedUser((prev) => (prev ? { ...prev, is_suspended: nextSuspend } : null));
    }
  };

  const handleAdminTogglePublic = async (img: AdminImageRecord) => {
    if (!supabase) return;
    setBusyActionId(img.id);
    setError(null);
    const nextPublic = !img.is_public;
    const { error: updateErr } = await supabase
      .from('images')
      .update({ is_public: nextPublic })
      .eq('id', img.id);

    setBusyActionId(null);
    if (updateErr) {
      setError(updateErr.message);
      return;
    }

    setImages((prev) =>
      prev.map((row) => (row.id === img.id ? { ...row, is_public: nextPublic } : row))
    );
    setFeedback(
      nextPublic
        ? `Restored public link for "${img.title || img.original_filename}".`
        : `Removed public access for "${img.title || img.original_filename}".`
    );
  };

  const handleAdminDeleteImage = async (img: AdminImageRecord) => {
    if (!supabase) return;
    setBusyActionId(img.id);
    setError(null);

    try {
      const { error: storageErr } = await supabase.storage
        .from(STORAGE_BUCKET)
        .remove([img.storage_path]);
      if (storageErr) throw new Error(storageErr.message);

      const { error: dbErr } = await supabase.from('images').delete().eq('id', img.id);
      if (dbErr) throw new Error(dbErr.message);

      setImages((prev) => prev.filter((row) => row.id !== img.id));
      setFeedback(`Deleted "${img.title || img.original_filename}" from storage and database.`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete image.');
    } finally {
      setBusyActionId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 flex flex-col">
      {/* Admin Header */}
      <header className="sticky top-0 z-30 h-16 bg-white border-b border-zinc-200 px-4 sm:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-base font-bold text-zinc-900 whitespace-nowrap shrink-0"
          >
            <BrandMark className="w-6 h-6" />
            <span className="font-display">PIXORA</span>
          </Link>
          <span className="text-zinc-300" aria-hidden="true">
            /
          </span>
          <div className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900 truncate">
            <Shield className="w-4 h-4 text-indigo-600 shrink-0" />
            <span className="truncate">Admin Console</span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">User Dashboard</span>
          </Link>
          <button
            type="button"
            onClick={() => signOut()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-zinc-600 hover:text-red-700 hover:bg-red-50 rounded-lg whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900">
              Platform Administration
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-zinc-600">
              Signed in as {user?.email} · Role:{' '}
              <strong className="font-semibold text-zinc-900">
                {isSuperAdmin ? 'Super Administrator' : 'Administrator'}
              </strong>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-zinc-200/70 rounded-lg">
              {(
                [
                  { id: 'overview', label: 'Overview' },
                  { id: 'users', label: 'Users & Activity' },
                  { id: 'images', label: 'Image Moderation' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={loadAdminData}
              disabled={loading}
              aria-label="Refresh admin data"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {feedback && (
          <div className="flex items-start gap-2.5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
            <span>{feedback}</span>
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-zinc-200 rounded-xl p-5">
                <p className="text-xs font-medium text-zinc-500">Total Registered Users</p>
                <p className="mt-2 font-display text-3xl font-bold text-zinc-900 tabular-nums">
                  {loading ? '—' : overview?.total_users ?? 0}
                </p>
              </div>
              <div className="bg-white border border-zinc-200 rounded-xl p-5">
                <p className="text-xs font-medium text-zinc-500">Total Uploaded Images</p>
                <p className="mt-2 font-display text-3xl font-bold text-zinc-900 tabular-nums">
                  {loading ? '—' : overview?.total_images ?? 0}
                </p>
              </div>
              <div className="bg-white border border-zinc-200 rounded-xl p-5">
                <p className="text-xs font-medium text-zinc-500">Total Administrators</p>
                <p className="mt-2 font-display text-3xl font-bold text-zinc-900 tabular-nums">
                  {loading ? '—' : overview?.total_admins ?? 0}
                </p>
              </div>
              <div className="bg-white border border-zinc-200 rounded-xl p-5">
                <p className="text-xs font-medium text-zinc-500">Active Public Links</p>
                <p className="mt-2 font-display text-3xl font-bold text-zinc-900 tabular-nums">
                  {loading ? '—' : overview?.public_images ?? 0}
                </p>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Recent Registrations */}
              <section className="bg-white border border-zinc-200 rounded-xl p-6">
                <div className="flex items-center justify-between pb-4 border-b border-zinc-100">
                  <h2 className="font-display text-base font-semibold text-zinc-900">
                    Recent Registrations &amp; Login Activity
                  </h2>
                  <Users className="w-4 h-4 text-zinc-400" />
                </div>

                {loading ? (
                  <div className="py-6 space-y-3">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="h-12 bg-zinc-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : users.length === 0 ? (
                  <p className="py-8 text-xs text-zinc-500 text-center">No registered users.</p>
                ) : (
                  <div className="divide-y divide-zinc-100">
                    {users.slice(0, 6).map((u) => (
                      <div key={u.id} className="py-3 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-zinc-900 truncate">
                            {u.display_name || 'Unnamed'}{' '}
                            <span className="text-xs font-normal text-zinc-500">({u.email})</span>
                          </p>
                          <p className="text-xs text-zinc-500 tabular-nums">
                            Joined {formatShortDate(u.created_at)} · Last sign-in:{' '}
                            {formatDateTime(u.last_sign_in_at)}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-zinc-700 capitalize shrink-0">
                          {u.role.replace('_', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Recent Uploads */}
              <section className="bg-white border border-zinc-200 rounded-xl p-6">
                <div className="flex items-center justify-between pb-4 border-b border-zinc-100">
                  <h2 className="font-display text-base font-semibold text-zinc-900">
                    Recent Uploads
                  </h2>
                  <ImageIcon className="w-4 h-4 text-zinc-400" />
                </div>

                {loading ? (
                  <div className="py-6 space-y-3">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="h-12 bg-zinc-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : images.length === 0 ? (
                  <p className="py-8 text-xs text-zinc-500 text-center">No images uploaded yet.</p>
                ) : (
                  <div className="divide-y divide-zinc-100">
                    {images.slice(0, 6).map((img) => (
                      <div key={img.id} className="py-3 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-zinc-100 border border-zinc-200 overflow-hidden shrink-0">
                            {img.signed_url ? (
                              <img
                                src={img.signed_url}
                                alt={img.title || img.original_filename}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-zinc-400">
                                <ImageIcon className="w-4 h-4" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-zinc-900 truncate">
                              {img.title || img.original_filename}
                            </p>
                            <p className="text-xs text-zinc-500 truncate tabular-nums">
                              By {img.owner_display_name || img.owner_email} ·{' '}
                              {formatShortDate(img.created_at)}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs text-zinc-600 shrink-0">
                          {img.is_public ? 'Public' : 'Private'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* USERS & LOGIN ACTIVITY TAB */}
        {activeTab === 'users' && (
          <section className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-zinc-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search by user ID, display name, or email..."
                  className="w-full pl-10 pr-4 py-2 min-h-[40px] text-sm bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by role"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
                  className="px-3 py-2 min-h-[40px] text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-700"
                >
                  <option value="all">All Roles</option>
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                  <option value="super_admin">Super Admin</option>
                </select>

                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(
                      e.target.value as 'all' | 'active' | 'suspended' | 'unconfirmed'
                    )
                  }
                  className="px-3 py-2 min-h-[40px] text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-700"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active &amp; Verified</option>
                  <option value="unconfirmed">Pending Verification</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            </div>

            {!isSuperAdmin && (
              <div className="px-5 py-2.5 bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-600">
                Role hierarchy notice: Only Super Administrators can grant or modify Administrator
                roles.
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">User ID</th>
                    <th className="py-3 px-4">Registered</th>
                    <th className="py-3 px-4">Last Sign-In</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4 text-right">Uploads</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-xs">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-zinc-500">
                        No users match your search or filters.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const canSuspend =
                        u.id !== user?.id &&
                        u.role !== 'super_admin' &&
                        (isSuperAdmin || u.role === 'user');
                      return (
                        <tr key={u.id} className="hover:bg-zinc-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-medium text-zinc-900">
                              {u.display_name || 'Unnamed'}
                            </p>
                            <p className="text-zinc-500">{u.email}</p>
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-zinc-500">
                            <span title={u.id}>{u.id.slice(0, 8)}...</span>
                          </td>
                          <td className="py-3 px-4 text-zinc-600 tabular-nums whitespace-nowrap">
                            {formatShortDate(u.created_at)}
                          </td>
                          <td className="py-3 px-4 text-zinc-600 tabular-nums whitespace-nowrap">
                            {formatDateTime(u.last_sign_in_at)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {u.is_suspended ? (
                              <span className="text-red-700 font-medium">Suspended</span>
                            ) : u.email_confirmed_at ? (
                              <span className="text-emerald-700 font-medium">Active</span>
                            ) : (
                              <span className="text-amber-700 font-medium">Unverified</span>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {isSuperAdmin ? (
                              <select
                                aria-label={`Role for ${u.email}`}
                                value={u.role}
                                disabled={busyActionId === u.id}
                                onChange={(e) =>
                                  handleRoleChange(u, e.target.value as UserRole)
                                }
                                className="px-2 py-1 text-xs bg-white border border-zinc-200 rounded-md text-zinc-800"
                              >
                                <option value="user">User</option>
                                <option value="admin">Admin</option>
                                <option value="super_admin">Super Admin</option>
                              </select>
                            ) : (
                              <span className="capitalize font-medium text-zinc-800">
                                {u.role.replace('_', ' ')}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-700">
                            {u.image_count}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedUser(u)}
                                className="px-2.5 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-md"
                              >
                                Details
                              </button>
                              {canSuspend && (
                                <button
                                  type="button"
                                  disabled={busyActionId === u.id}
                                  onClick={() => handleToggleSuspension(u)}
                                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md ${
                                    u.is_suspended
                                      ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                                      : 'text-red-700 bg-red-50 hover:bg-red-100'
                                  }`}
                                >
                                  {u.is_suspended ? 'Restore' : 'Suspend'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* IMAGE MODERATION TAB */}
        {activeTab === 'images' && (
          <section className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-zinc-200 flex items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={imageSearch}
                  onChange={(e) => setImageSearch(e.target.value)}
                  placeholder="Search images by title, short code, or owner..."
                  className="w-full pl-10 pr-4 py-2 min-h-[40px] text-sm bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
              <span className="text-xs text-zinc-500 tabular-nums">
                {filteredImages.length} image{filteredImages.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Image</th>
                    <th className="py-3 px-4">Owner</th>
                    <th className="py-3 px-4">Size</th>
                    <th className="py-3 px-4">Uploaded</th>
                    <th className="py-3 px-4">Visibility</th>
                    <th className="py-3 px-4 text-right">Moderation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-xs">
                  {filteredImages.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-zinc-500">
                        No images found.
                      </td>
                    </tr>
                  ) : (
                    filteredImages.map((img) => {
                      const shareUrl = getShareableImageUrl(img.short_code);
                      return (
                        <tr key={img.id} className="hover:bg-zinc-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-11 h-11 rounded-lg bg-zinc-100 border border-zinc-200 overflow-hidden shrink-0">
                                {img.signed_url ? (
                                  <img
                                    src={img.signed_url}
                                    alt={img.title || img.original_filename}
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-zinc-400">
                                    <ImageIcon className="w-4 h-4" />
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0 max-w-[220px]">
                                <p className="font-medium text-zinc-900 truncate">
                                  {img.title || img.original_filename}
                                </p>
                                <p className="font-mono text-[11px] text-zinc-500 truncate">
                                  /i/{img.short_code}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-zinc-900">
                              {img.owner_display_name || 'Unnamed'}
                            </p>
                            <p className="text-zinc-500">{img.owner_email}</p>
                          </td>
                          <td className="py-3 px-4 text-zinc-600 tabular-nums whitespace-nowrap">
                            {formatFileSize(img.file_size)}
                          </td>
                          <td className="py-3 px-4 text-zinc-600 tabular-nums whitespace-nowrap">
                            {formatShortDate(img.created_at)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {img.is_public ? (
                              <span className="text-emerald-700 font-medium">Public</span>
                            ) : (
                              <span className="text-zinc-500 font-medium">Private</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              {img.is_public && (
                                <a
                                  href={shareUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Open public viewing page"
                                  className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                              <button
                                type="button"
                                disabled={busyActionId === img.id}
                                onClick={() => handleAdminTogglePublic(img)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-md"
                              >
                                {img.is_public ? (
                                  <>
                                    <EyeOff className="w-3.5 h-3.5" />
                                    <span>Disable Link</span>
                                  </>
                                ) : (
                                  <>
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Restore Link</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={busyActionId === img.id}
                                onClick={() => handleAdminDeleteImage(img)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {/* User Details Modal */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-details-title"
        >
          <div className="bg-white border border-zinc-200 rounded-2xl max-w-lg w-full p-6 space-y-5 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="user-details-title" className="font-display text-lg font-bold text-zinc-900">
                  {selectedUser.display_name || 'User Details'}
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">{selectedUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                aria-label="Close user details"
                className="w-9 h-9 rounded-lg text-zinc-500 hover:bg-zinc-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-zinc-50 border border-zinc-200 text-xs">
              <div className="col-span-2">
                <dt className="text-zinc-500">User ID</dt>
                <dd className="mt-0.5 font-mono text-zinc-900 break-all">{selectedUser.id}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Role</dt>
                <dd className="mt-0.5 font-medium text-zinc-900 capitalize">
                  {selectedUser.role.replace('_', ' ')}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Account Status</dt>
                <dd className="mt-0.5 font-medium text-zinc-900">
                  {selectedUser.is_suspended
                    ? 'Suspended'
                    : selectedUser.email_confirmed_at
                      ? 'Active & Verified'
                      : 'Pending Email Verification'}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Registered</dt>
                <dd className="mt-0.5 text-zinc-900 tabular-nums">
                  {formatDateTime(selectedUser.created_at)}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Last Sign-In</dt>
                <dd className="mt-0.5 text-zinc-900 tabular-nums">
                  {formatDateTime(selectedUser.last_sign_in_at)}
                </dd>
              </div>
            </dl>

            <div>
              <h3 className="text-xs font-semibold text-zinc-700 mb-2">
                User Uploads ({selectedUserImages.length})
              </h3>
              {selectedUserImages.length === 0 ? (
                <p className="text-xs text-zinc-500 py-3">No uploaded images.</p>
              ) : (
                <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
                  {selectedUserImages.map((img) => (
                    <div
                      key={img.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs bg-white"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-zinc-900 truncate">
                          {img.title || img.original_filename}
                        </p>
                        <p className="font-mono text-[11px] text-zinc-500">
                          /i/{img.short_code} · {img.is_public ? 'Public' : 'Private'}
                        </p>
                      </div>
                      <span className="text-zinc-500 tabular-nums shrink-0">
                        {formatShortDate(img.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedUser.id !== user?.id &&
              selectedUser.role !== 'super_admin' &&
              (isSuperAdmin || selectedUser.role === 'user') && (
                <div className="pt-2 border-t border-zinc-100 flex justify-end">
                  <button
                    type="button"
                    disabled={busyActionId === selectedUser.id}
                    onClick={() => handleToggleSuspension(selectedUser)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] text-xs font-semibold rounded-lg ${
                      selectedUser.is_suspended
                        ? 'text-white bg-emerald-600 hover:bg-emerald-700'
                        : 'text-white bg-red-600 hover:bg-red-700'
                    }`}
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>
                      {selectedUser.is_suspended ? 'Restore Account' : 'Suspend Account'}
                    </span>
                  </button>
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
