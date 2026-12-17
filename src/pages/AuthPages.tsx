import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, KeyRound, Mail, ShieldAlert, UserCheck } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api.ts';
import { FEATURE_TIERS } from '../lib/tiers.ts';
import type { AuthUser, SubscriptionPlan } from '../types/saturia.ts';
import type { AuthRouteMode } from './LandingPage.tsx';
import { SaturiaLogo } from '../components/SaturiaLogo.tsx';

interface AuthPagesProps {
  mode: AuthRouteMode;
  initialPlan?: SubscriptionPlan;
  currentUser: AuthUser | null;
  onChangeMode: (mode: AuthRouteMode) => void;
  onBackHome: () => void;
  onAuthSuccess: (user: AuthUser) => void;
}

export function AuthPages({
  mode,
  initialPlan,
  currentUser,
  onChangeMode,
  onBackHome,
  onAuthSuccess,
}: AuthPagesProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(currentUser?.email ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [selectedTier, setSelectedTier] = useState<SubscriptionPlan>(initialPlan ?? 'free');
  const [rememberMe, setRememberMe] = useState(false);

  const [verifyCode, setVerifyCode] = useState('');
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState('');
  const [previewResetToken, setPreviewResetToken] = useState<string | null>(null);

  const [adminTab, setAdminTab] = useState(false);
  const [adminStatus, setAdminStatus] = useState<{ claimed: boolean; envPasscodeConfigured: boolean } | null>(null);
  const [adminPasscode, setAdminPasscode] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setSuccessMsg(null);
  }, [mode, adminTab]);

  useEffect(() => {
    if (initialPlan) setSelectedTier(initialPlan);
  }, [initialPlan]);

  useEffect(() => {
    if (mode === 'login' && adminTab) {
      apiFetch<{ claimed: boolean; envPasscodeConfigured: boolean }>('/api/admin/bootstrap-status')
        .then(setAdminStatus)
        .catch(() => {});
    }
  }, [mode, adminTab]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError('Kata sandi tidak cocok.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser; verificationCodePreview?: string }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: JSON.stringify({ fullName, email, password, confirmPassword }),
        },
      );
      setAuthToken(res.token);
      let activeUser = res.user;
      if (selectedTier !== 'free') {
        const updated = await apiFetch<{ user: AuthUser }>('/api/auth/profile', {
          method: 'PUT',
          body: JSON.stringify({ plan: selectedTier }),
        });
        activeUser = updated.user;
      }
      if (res.verificationCodePreview) {
        setPreviewCode(res.verificationCodePreview);
      }
      setEmail(activeUser.email);
      onAuthSuccess(activeUser);
      onChangeMode('verify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pendaftaran gagal.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, rememberMe }),
      });
      setAuthToken(res.token);
      onAuthSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'demo@saturia.io', password: 'SaturiaDemo2026!', rememberMe: false }),
      });
      setAuthToken(res.token);
      onAuthSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk akun demo.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/admin/claim', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName || 'Administrator Platform',
          email,
          password,
          passcode: adminPasscode,
        }),
      });
      setAuthToken(res.token);
      onAuthSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Inisialisasi Admin gagal.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean; user: AuthUser }>('/api/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ code: verifyCode }),
      });
      onAuthSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verifikasi gagal.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    setError(null);
    try {
      const res = await apiFetch<{ ok: boolean; verificationCodePreview?: string }>('/api/auth/resend-verification', {
        method: 'POST',
      });
      if (res.verificationCodePreview) setPreviewCode(res.verificationCodePreview);
      setSuccessMsg('Kode verifikasi baru telah dibuat.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim ulang kode.');
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; resetTokenPreview?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setSuccessMsg(res.message);
      if (res.resetTokenPreview) setPreviewResetToken(res.resetTokenPreview);
      onChangeMode('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim kode atur ulang.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, token: resetToken, newPassword: password, confirmPassword }),
      });
      setSuccessMsg('Kata sandi berhasil diperbarui! Silakan masuk dengan kata sandi baru.');
      setPassword('');
      setConfirmPassword('');
      onChangeMode('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengatur ulang kata sandi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9FF] flex flex-col justify-between px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-5xl flex items-center justify-between">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#77748A] hover:text-[#171329]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke SATURIA</span>
        </button>
        <SaturiaLogo />
      </div>

      <div className="mx-auto my-8 w-full max-w-md rounded-3xl border border-[#EDE9FE] bg-white p-7 sm:p-8 shadow-sm">
        {(mode === 'login' || mode === 'register') && (
          <div className="mb-6 flex rounded-xl bg-[#FAF9FF] p-1 border border-[#EDE9FE]">
            <button
              type="button"
              onClick={() => {
                setAdminTab(false);
                onChangeMode('login');
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                mode === 'login' && !adminTab ? 'bg-white text-[#171329] shadow-xs' : 'text-[#77748A]'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setAdminTab(false);
                onChangeMode('register');
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                mode === 'register' ? 'bg-white text-[#171329] shadow-xs' : 'text-[#77748A]'
              }`}
            >
              Daftar Akun
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeMode('login');
                setAdminTab(true);
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                mode === 'login' && adminTab ? 'bg-[#3B0764] text-white shadow-xs' : 'text-[#77748A]'
              }`}
            >
              Admin Platform
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-[#DC2626]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-[#16A34A]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#171329]">Buat akun SATURIA Anda</h1>
              <p className="mt-1 text-sm text-[#77748A]">
                Satu akun memberi Anda akses ke workspace Personal, Bisnis, Organisasi, dan Komunitas.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171329] mb-1">Nama Lengkap</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nadia Kusuma"
                className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm focus:border-[#6D28D9] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171329] mb-1">Alamat Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="anda@domain.id"
                className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm focus:border-[#6D28D9] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171329] mb-1">Kata Sandi (min. 8 karakter)</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm focus:border-[#6D28D9] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171329] mb-1">Konfirmasi Kata Sandi</label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm focus:border-[#6D28D9] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171329] mb-1">
                Pilih Skala Kasus / Organisasi (100% Gratis)
              </label>
              <select
                value={selectedTier}
                onChange={(e) => setSelectedTier(e.target.value as SubscriptionPlan)}
                className="w-full rounded-xl border border-[#EDE9FE] bg-white px-3.5 py-2.5 text-sm focus:border-[#6D28D9] focus:outline-none"
              >
                {FEATURE_TIERS.map((tier) => (
                  <option key={tier.id} value={tier.id}>
                    {tier.tierLabel}: {tier.name} ({tier.accessLabel})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#F97316] px-4 py-3 text-sm font-semibold text-white hover:bg-orange-600 transition-colors disabled:opacity-60"
            >
              {loading ? 'Membuat Akun...' : 'Buat Akun'}
            </button>
          </form>
        )}

        {mode === 'login' && !adminTab && (
          <div className="space-y-5">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#171329]">Selamat datang kembali</h1>
              <p className="mt-1 text-sm text-[#77748A]">Masuk untuk mengelola berbagai workspace SATURIA Anda.</p>
            </div>
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#171329] mb-1">Alamat Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="anda@domain.id"
                  className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm focus:border-[#6D28D9] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171329] mb-1">Kata Sandi</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm focus:border-[#6D28D9] focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 text-[#77748A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-[#DDD6FE] text-[#6D28D9]"
                  />
                  <span>Ingat saya</span>
                </label>
                <button
                  type="button"
                  onClick={() => onChangeMode('forgot')}
                  className="font-semibold text-[#6D28D9] hover:underline"
                >
                  Lupa kata sandi?
                </button>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#F97316] px-4 py-3 text-sm font-semibold text-white hover:bg-orange-600 transition-colors disabled:opacity-60"
              >
                {loading ? 'Sedang Masuk...' : 'Masuk'}
              </button>
            </form>

            <div className="border-t border-[#EDE9FE] pt-4">
              <p className="text-xs font-medium text-[#77748A] mb-2">
                Ingin langsung mencoba simulasi workspace UMKM, Personal, Organisasi & Komunitas yang sudah terisi?
              </p>
              <button
                type="button"
                onClick={handleDemoLogin}
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#DDD6FE] bg-[#FAF9FF] px-4 py-2.5 text-sm font-semibold text-[#3B0764] hover:bg-[#EDE9FE]/60 transition-colors"
              >
                <UserCheck className="h-4 w-4 text-[#6D28D9]" />
                <span>Masuk ke Akun Demo (demo@saturia.io)</span>
              </button>
            </div>
          </div>
        )}

        {mode === 'login' && adminTab && (
          <div className="space-y-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#171329]">
                {adminStatus && !adminStatus.claimed
                  ? 'Inisialisasi Super Admin Platform'
                  : 'Masuk Super Admin Platform'}
              </h1>
              <p className="mt-1 text-sm text-[#77748A]">
                {adminStatus && !adminStatus.claimed
                  ? 'Belum ada Super Admin terdaftar. Tetapkan kredensial administrator platform di bawah ini.'
                  : 'Masuk dengan kredensial Super Admin Anda untuk mengelola pengguna, verifikasi, dan moderasi.'}
              </p>
            </div>

            {adminStatus && !adminStatus.claimed ? (
              <form onSubmit={handleClaimAdmin} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#171329] mb-1">Nama Lengkap Admin</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Administrator Platform"
                    className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#171329] mb-1">Email Admin</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@saturia.io"
                    className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#171329] mb-1">Kata Sandi (min. 8 karakter)</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm"
                  />
                </div>
                {adminStatus.envPasscodeConfigured && (
                  <div>
                    <label className="block text-xs font-semibold text-[#171329] mb-1">
                      Kode Akses Server Admin (SATURIA_ADMIN_PASSCODE)
                    </label>
                    <input
                      type="password"
                      required
                      value={adminPasscode}
                      onChange={(e) => setAdminPasscode(e.target.value)}
                      className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                )}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-[#3B0764] px-4 py-3 text-sm font-semibold text-white hover:bg-[#6D28D9]"
                >
                  {loading ? 'Mengaktifkan...' : 'Aktifkan Super Admin Platform'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#171329] mb-1">Email Super Admin</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#171329] mb-1">Kata Sandi</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-[#3B0764] px-4 py-3 text-sm font-semibold text-white hover:bg-[#6D28D9]"
                >
                  {loading ? 'Sedang Masuk...' : 'Masuk sebagai Super Admin'}
                </button>
              </form>
            )}
          </div>
        )}

        {mode === 'verify' && (
          <form onSubmit={handleVerifyEmail} className="space-y-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#6D28D9]">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-[#171329]">Verifikasi email Anda</h1>
              <p className="mt-1 text-sm text-[#77748A]">
                Masukkan kode verifikasi 6 digit untuk <strong>{currentUser?.email || email}</strong>.
              </p>
            </div>
            {previewCode && (
              <div className="rounded-xl border border-[#FFEDD5] bg-[#FFEDD5]/60 p-3 text-xs text-[#171329]">
                Pratinjau kode verifikasi: <strong className="font-mono text-sm">{previewCode}</strong>
              </div>
            )}
            <input
              required
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
              placeholder="Kode 6 digit"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-center font-mono text-lg tracking-widest focus:border-[#6D28D9] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#F97316] px-4 py-3 text-sm font-semibold text-white hover:bg-orange-600"
            >
              {loading ? 'Memverifikasi...' : 'Verifikasi & Lanjut ke Pengaturan Awal'}
            </button>
            <div className="flex items-center justify-between text-xs pt-1">
              <button type="button" onClick={handleResendCode} className="font-semibold text-[#6D28D9] hover:underline">
                Kirim ulang kode
              </button>
              {currentUser && (
                <button
                  type="button"
                  onClick={() => onAuthSuccess(currentUser)}
                  className="text-[#77748A] hover:text-[#171329]"
                >
                  Verifikasi nanti
                </button>
              )}
            </div>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgot} className="space-y-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#6D28D9]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-[#171329]">Atur ulang kata sandi</h1>
              <p className="mt-1 text-sm text-[#77748A]">
                Masukkan email akun Anda untuk membuat kode atur ulang kata sandi.
              </p>
            </div>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="anda@domain.id"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#F97316] px-4 py-3 text-sm font-semibold text-white hover:bg-orange-600"
            >
              {loading ? 'Mengirim...' : 'Kirim Kode Atur Ulang'}
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('login')}
              className="w-full text-center text-xs font-semibold text-[#6D28D9] hover:underline"
            >
              Kembali ke Masuk
            </button>
          </form>
        )}

        {mode === 'reset' && (
          <form onSubmit={handleReset} className="space-y-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#171329]">Buat kata sandi baru</h1>
              <p className="mt-1 text-sm text-[#77748A]">Masukkan kode atur ulang dan pilih kata sandi baru.</p>
            </div>
            {previewResetToken && (
              <div className="rounded-xl border border-[#FFEDD5] bg-[#FFEDD5]/60 p-3 text-xs text-[#171329]">
                Pratinjau kode atur ulang: <strong className="font-mono text-sm">{previewResetToken}</strong>
              </div>
            )}
            <input
              required
              value={resetToken}
              onChange={(e) => setResetToken(e.target.value)}
              placeholder="Kode Atur Ulang"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 font-mono text-sm uppercase"
            />
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Kata sandi baru"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Konfirmasi kata sandi baru"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#F97316] px-4 py-3 text-sm font-semibold text-white hover:bg-orange-600"
            >
              {loading ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
            </button>
          </form>
        )}
      </div>

      <p className="text-center text-xs text-[#77748A]">SATURIA — Satu Platform, Solusi Operasional Terpadu.</p>
    </div>
  );
}
