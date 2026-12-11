import { useEffect, useState } from 'react';
import { Loader2, Users } from 'lucide-react';
import ShellLayout from '../../components/ShellLayout';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

export default function AdminUsersPage() {
  const { token } = useAuth();
  const [citizens, setCitizens] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    apiFetch('/api/dashboard/admin-summary', { token })
      .then((res) => setCitizens(res.citizensSummary || []))
      .catch((err) => console.error('Users load error:', err))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <ShellLayout>
      <div className="mb-5">
        <h2 className="text-xl font-bold text-slate-800">Registered Citizen Reporters</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Citizens authenticated via Google OAuth who have submitted civic reports.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#0f7686]" />
            Loading citizens...
          </div>
        ) : citizens.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No citizen reports recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Citizen</th>
                  <th className="py-2.5 pr-4 font-semibold">Email</th>
                  <th className="py-2.5 pr-4 font-semibold">Reports Submitted</th>
                  <th className="py-2.5 font-semibold">Last Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {citizens.map((u) => (
                  <tr key={u.user_id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-semibold text-slate-800 flex items-center gap-2">
                      <span className="w-7 h-7 rounded-full bg-[#0f7686]/10 text-[#0f7686] flex items-center justify-center shrink-0">
                        <Users className="w-3.5 h-3.5" />
                      </span>
                      {u.user_name}
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{u.user_email || '—'}</td>
                    <td className="py-3 pr-4 font-bold text-[#0f7686]">{u.report_count}</td>
                    <td className="py-3 text-slate-500">
                      {new Date(u.last_report_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </ShellLayout>
  );
}
