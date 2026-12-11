import { LogOut, Mail, ShieldCheck, UserCheck } from 'lucide-react';
import ShellLayout from '../../components/ShellLayout';
import { useAuth } from '../../context/AuthContext';

export default function CitizenProfilePage() {
  const { user, logout } = useAuth();

  return (
    <ShellLayout>
      <div className="mb-5">
        <h2 className="text-xl font-bold text-slate-800">Citizen Profile</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Authenticated via Google OAuth (Supabase Auth).
        </p>
      </div>

      <div className="max-w-lg bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-5">
        <div className="flex items-center gap-4">
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              className="w-16 h-16 rounded-full object-cover border-2 border-[#0f7686]/30"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-[#052c36] text-white flex items-center justify-center text-xl font-bold">
              {(user?.name?.[0] || 'C').toUpperCase()}
            </div>
          )}
          <div>
            <h3 className="text-lg font-bold text-slate-800">{user?.name || 'Citizen'}</h3>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0f7686] bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-200 mt-1">
              <UserCheck className="w-3.5 h-3.5" />
              Verified Citizen
            </span>
          </div>
        </div>

        <div className="space-y-3 text-sm pt-2 border-t border-slate-200">
          <div className="flex items-center gap-3 text-slate-600">
            <Mail className="w-4 h-4 text-[#0f7686]" />
            <span>{user?.email || 'No email available'}</span>
          </div>
          <div className="flex items-center gap-3 text-slate-600">
            <ShieldCheck className="w-4 h-4 text-[#0f7686]" />
            <span>Auth Provider: Google OAuth</span>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold transition"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </ShellLayout>
  );
}
