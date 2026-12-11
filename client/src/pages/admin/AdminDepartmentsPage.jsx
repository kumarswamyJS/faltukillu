import { useEffect, useState } from 'react';
import { Building2, Loader2 } from 'lucide-react';
import ShellLayout from '../../components/ShellLayout';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

export default function AdminDepartmentsPage() {
  const { token } = useAuth();
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    apiFetch('/api/dashboard/admin-summary', { token })
      .then((res) => setDepartments(res.departmentsSummary || []))
      .catch((err) => console.error('Departments load error:', err))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <ShellLayout>
      <div className="mb-5">
        <h2 className="text-xl font-bold text-slate-800">Municipal Departments</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Live complaint workload and average AI priority score per department.
        </p>
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[#0f7686]" />
          Loading departments...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {departments.map((dept) => (
            <div
              key={dept.department}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0f7686]/10 text-[#0f7686] flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800">{dept.department}</h3>
                  <p className="text-xs text-slate-500">Davangere Municipal Wing</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200/70">
                  <div className="text-lg font-bold text-slate-800">{dept.total}</div>
                  <div className="text-slate-500">Total</div>
                </div>
                <div className="bg-amber-50 rounded-xl p-2.5 border border-amber-200/70">
                  <div className="text-lg font-bold text-amber-700">{dept.pending}</div>
                  <div className="text-amber-700/80">Pending</div>
                </div>
                <div className="bg-emerald-50 rounded-xl p-2.5 border border-emerald-200/70">
                  <div className="text-lg font-bold text-emerald-700">{dept.resolved}</div>
                  <div className="text-emerald-700/80">Resolved</div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                <span className="text-slate-500">Average AI Priority Score</span>
                <span className="font-bold text-[#0f7686]">{dept.avgPriorityScore}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </ShellLayout>
  );
}
