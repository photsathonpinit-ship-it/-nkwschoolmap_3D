import { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';

export type AdminAuthModalMode = 'login' | 'claim' | 'change-password';

interface AdminAuthModalProps {
  open: boolean;
  initialMode: AdminAuthModalMode;
  isNightUi: boolean;
  adminToken: string | null;
  onClose: () => void;
  onAuthenticated: (token: string, usesEnvSecret: boolean) => void;
}

export function AdminAuthModal({
  open,
  initialMode,
  isNightUi,
  adminToken,
  onClose,
  onAuthenticated,
}: AdminAuthModalProps) {
  const [mode, setMode] = useState<AdminAuthModalMode>(initialMode);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPassword('');
    setConfirmPassword('');
    setCurrentPassword('');
    setError(null);
    setSuccessMsg(null);
    setShowPassword(false);

    if (initialMode === 'change-password') {
      setMode('change-password');
      return;
    }

    let cancelled = false;
    setLoadingStatus(true);
    fetch('/api/admin/status', {
      credentials: 'same-origin',
      cache: 'no-store',
    })
      .then((r) => r.json())
      .then((data: { configured?: boolean }) => {
        if (cancelled) return;
        setMode(data.configured ? 'login' : 'claim');
      })
      .catch(() => {
        if (!cancelled) setMode('login');
      })
      .finally(() => {
        if (!cancelled) setLoadingStatus(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, initialMode]);

  if (!open) return null;

  const surfaceClass = isNightUi
    ? 'border-slate-700 bg-slate-900 text-slate-100'
    : 'border-slate-200 bg-white text-slate-900';
  const mutedTextClass = isNightUi ? 'text-slate-300' : 'text-slate-600';
  const inputClass = isNightUi
    ? 'border-slate-700 bg-slate-800 text-slate-100 placeholder:text-slate-400 focus:border-amber-400'
    : 'border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-emerald-600';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (mode === 'claim') {
      if (password.trim().length < 4) {
        setError('กรุณาตั้งรหัสผ่านอย่างน้อย 4 ตัวอักษร');
        return;
      }
      if (password !== confirmPassword) {
        setError('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
        return;
      }
      setSubmitting(true);
      try {
        const res = await fetch('/api/admin/claim', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({ password }),
        });
        const data = (await res.json()) as {
          token?: string;
          usesEnvSecret?: boolean;
          error?: string;
        };
        if (!res.ok || !data.token) {
          setError(data.error || 'ไม่สามารถตั้งรหัสผ่านได้');
          return;
        }
        onAuthenticated(data.token, Boolean(data.usesEnvSecret));
      } catch {
        setError('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'login') {
      if (!password.trim()) {
        setError('กรุณากรอกรหัสผ่าน');
        return;
      }
      setSubmitting(true);
      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({ password }),
        });
        const data = (await res.json()) as {
          token?: string;
          usesEnvSecret?: boolean;
          needsSetup?: boolean;
          error?: string;
        };
        if (data.needsSetup) {
          setMode('claim');
          setError(null);
          return;
        }
        if (!res.ok || !data.token) {
          setError(data.error || 'รหัสผ่านไม่ถูกต้อง');
          return;
        }
        onAuthenticated(data.token, Boolean(data.usesEnvSecret));
      } catch {
        setError('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // change-password
    if (!currentPassword.trim()) {
      setError('กรุณากรอกรหัสผ่านเดิม');
      return;
    }
    if (password.trim().length < 4) {
      setError('รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร');
      return;
    }
    if (password !== confirmPassword) {
      setError('รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
        },
        body: JSON.stringify({
          currentPassword,
          newPassword: password,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error || 'ไม่สามารถเปลี่ยนรหัสผ่านได้');
        return;
      }
      setSuccessMsg('เปลี่ยนรหัสผ่านแอดมินเรียบร้อยแล้ว');
      window.setTimeout(() => {
        onClose();
      }, 900);
    } catch {
      setError('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-auth-title"
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-sm rounded-2xl border p-5 shadow-2xl ${surfaceClass}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
              {mode === 'claim' ? (
                <KeyRound className="h-5 w-5" />
              ) : mode === 'change-password' ? (
                <ShieldCheck className="h-5 w-5" />
              ) : (
                <Lock className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 id="admin-auth-title" className="text-sm font-bold sm:text-base">
                {mode === 'claim'
                  ? 'ตั้งรหัสผ่านแอดมินครั้งแรก'
                  : mode === 'change-password'
                    ? 'เปลี่ยนรหัสผ่านแอดมิน'
                    : 'ยืนยันรหัสผ่านแอดมิน'}
              </h2>
              <p className={`text-xs ${mutedTextClass}`}>
                {mode === 'claim'
                  ? 'กำหนดรหัสผ่านเพื่อใช้แก้ไขแผนที่เฉพาะผู้ดูแล'
                  : mode === 'change-password'
                    ? 'อัปเดตรหัสผ่านสำหรับเข้าโหมดแอดมิน'
                    : 'สำหรับผู้ดูแลระบบเท่านั้น เพื่อป้องกันผู้อื่นแก้ไข'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              isNightUi ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
            }`}
            title="ปิด"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loadingStatus ? (
          <div className={`py-6 text-center text-xs ${mutedTextClass}`}>
            กำลังตรวจสอบสถานะระบบ...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            {mode === 'change-password' && (
              <label className="block">
                <span className={`mb-1 block text-xs font-medium ${mutedTextClass}`}>
                  รหัสผ่านเดิม
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={currentPassword}
                  autoFocus
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านเดิม"
                  className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none ${inputClass}`}
                />
              </label>
            )}

            <label className="block">
              <span className={`mb-1 block text-xs font-medium ${mutedTextClass}`}>
                {mode === 'claim'
                  ? 'ตั้งรหัสผ่านแอดมิน (อย่างน้อย 4 ตัวอักษร)'
                  : mode === 'change-password'
                    ? 'รหัสผ่านใหม่ (อย่างน้อย 4 ตัวอักษร)'
                    : 'รหัสผ่านแอดมิน'}
              </span>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  autoFocus={mode !== 'change-password'}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'login' ? 'กรอกรหัสผ่าน' : 'ตั้งรหัสผ่าน'}
                  className={`w-full rounded-xl border py-2 pr-10 pl-3 text-sm focus:outline-none ${inputClass}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className={`absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 ${mutedTextClass}`}
                  title={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            {(mode === 'claim' || mode === 'change-password') && (
              <label className="block">
                <span className={`mb-1 block text-xs font-medium ${mutedTextClass}`}>
                  ยืนยันรหัสผ่านอีกครั้ง
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านเดิมอีกครั้ง"
                  className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none ${inputClass}`}
                />
              </label>
            )}

            {error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-500">
                {error}
              </div>
            )}

            {successMsg && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {successMsg}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className={`h-9 rounded-xl px-3.5 text-xs font-medium transition-colors ${
                  isNightUi
                    ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex h-9 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {submitting
                    ? 'กำลังตรวจสอบ...'
                    : mode === 'claim'
                      ? 'ตั้งรหัสและเข้าใช้งาน'
                      : mode === 'change-password'
                        ? 'บันทึกรหัสใหม่'
                        : 'เข้าสู่โหมดแอดมิน'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
