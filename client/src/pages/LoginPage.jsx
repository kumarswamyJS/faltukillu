import { useState } from 'react';
import { ShieldCheck, UserCheck, Lock, BadgeCheck, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DavangereCrest } from '../components/CivicArtwork';

export default function LoginPage() {
  const { signInWithGoogle, signInOfficial } = useAuth();
  const [roleTab, setRoleTab] = useState('citizen');
  const [officialId, setOfficialId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleGoogleLogin() {
    setError('');
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err.message || 'Unable to start Google sign-in.');
      setSubmitting(false);
    }
  }

  async function handleOfficialSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signInOfficial(officialId.trim(), password);
    } catch (err) {
      setError(err.message || 'Invalid Official credentials.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f3f7f9] flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="lg:w-[46%] bg-[#052c36] text-white p-8 lg:p-14 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <DavangereCrest className="w-20 h-10" />
            <div>
              <h1 className="text-xl font-bold tracking-tight">Davangere</h1>
              <p className="text-xs text-teal-200/80">Smart City, Better Tomorrow</p>
            </div>
          </div>

          <div className="mt-14 max-w-md">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-[#0f7686]/40 text-teal-200 border border-teal-400/30">
              AI-Powered Civic Intelligence
            </span>
            <h2 className="mt-4 text-3xl lg:text-4xl font-bold leading-tight">
              Intelligent Civic Complaint &amp; Prioritization System
            </h2>
            <p className="mt-4 text-sm text-teal-100/80 leading-relaxed">
              Report potholes, sanitation, water leakage, streetlight, and drainage issues across
              Davangere. Multimodal Gemini AI automatically classifies severity, routes to the
              right municipal department, and ranks urgent hazards.
            </p>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/10 text-xs text-teal-200/70 flex items-center justify-between">
          <span>Davangere Municipal Corporation</span>
          <span>Together for a Cleaner &amp; Greener Davangere</span>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200/80 p-7 sm:p-8">
          <div className="text-center mb-6">
            <h3 className="text-xl font-bold text-slate-800">Welcome Back</h3>
            <p className="text-sm text-slate-500 mt-1">
              Select your portal to continue
            </p>
          </div>

          {/* Role Switcher Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setRoleTab('citizen');
                setError('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition ${
                roleTab === 'citizen'
                  ? 'bg-white text-[#052c36] shadow-sm'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              Citizen Portal
            </button>
            <button
              type="button"
              onClick={() => {
                setRoleTab('official');
                setError('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition ${
                roleTab === 'official'
                  ? 'bg-white text-[#052c36] shadow-sm'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Official Login
            </button>
          </div>

          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {roleTab === 'citizen' ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#f3f7f9] border border-slate-200/80 p-4 text-xs text-slate-600 leading-relaxed">
                Citizens sign in securely using Google OAuth. No separate password is required.
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleLogin}
                className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 shadow-sm transition disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="w-5 h-5 animate-spin text-[#0f7686]" />
                ) : (
                  <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                )}
                <span>Sign in with Google</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleOfficialSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Official ID
                </label>
                <div className="relative">
                  <BadgeCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={officialId}
                    onChange={(e) => setOfficialId(e.target.value)}
                    placeholder="Enter Official ID"
                    className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f7686]/30 focus:border-[#0f7686]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter Password"
                    className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f7686]/30 focus:border-[#0f7686]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-xl bg-[#052c36] hover:bg-[#083844] text-white text-sm font-semibold transition flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Sign In as Official</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
