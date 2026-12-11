import { useEffect, useMemo, useState } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { Loader2 } from 'lucide-react';
import ShellLayout from '../../components/ShellLayout';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const CATEGORY_COLORS = ['#055160', '#0d7383', '#22a6b3', '#6ad1c9', '#94d2bd', '#e2b872'];

export default function CitizenAnalyticsPage() {
  const { token } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    apiFetch('/api/dashboard/citizen-summary', { token })
      .then(setSummary)
      .catch((err) => console.error('Analytics load error:', err))
      .finally(() => setLoading(false));
  }, [token]);

  const doughnutData = useMemo(() => {
    const breakdown = summary?.categoryBreakdown || [];
    const hasData = breakdown.some((b) => b.count > 0);
    return {
      labels: hasData ? breakdown.map((b) => b.category) : ['No Data'],
      datasets: [
        {
          data: hasData ? breakdown.map((b) => b.count) : [1],
          backgroundColor: hasData ? CATEGORY_COLORS : ['#e2e8f0'],
          borderWidth: 0,
          cutout: '68%',
        },
      ],
    };
  }, [summary]);

  const barData = useMemo(() => {
    const st = summary?.statusBreakdown || {};
    return {
      labels: ['Submitted', 'Under Review', 'In Progress', 'Resolved'],
      datasets: [
        {
          label: 'Complaints',
          data: [
            st.Submitted || 0,
            st['Under Review'] || 0,
            st['In Progress'] || 0,
            st.Resolved || 0,
          ],
          backgroundColor: ['#94a3b8', '#f59e0b', '#0f7686', '#10b981'],
          borderRadius: 8,
        },
      ],
    };
  }, [summary]);

  return (
    <ShellLayout>
      <div className="mb-5">
        <h2 className="text-xl font-bold text-slate-800">Davangere Civic Transparency Analytics</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Live city-wide distribution of reported issues and municipal resolution progress.
        </p>
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[#0f7686]" />
          Loading analytics...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
            <h3 className="text-base font-bold text-slate-800 mb-4">Complaints by Category</h3>
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="relative w-48 h-48 shrink-0">
                <Doughnut
                  data={doughnutData}
                  options={{ plugins: { legend: { display: false } } }}
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-bold text-slate-800">
                    {summary?.totalComplaints ?? 0}
                  </span>
                  <span className="text-xs text-slate-500">Total</span>
                </div>
              </div>
              <div className="flex-1 w-full space-y-2.5 text-xs">
                {(summary?.categoryBreakdown || []).map((item, idx) => (
                  <div key={item.category} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-slate-600">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{
                          backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
                        }}
                      />
                      {item.category}
                    </span>
                    <span className="font-semibold text-slate-800">
                      {item.count} ({item.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
            <h3 className="text-base font-bold text-slate-800 mb-4">Resolution Status Pipeline</h3>
            <div className="h-56">
              <Bar
                data={barData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                  scales: {
                    y: { beginAtZero: true, ticks: { precision: 0 } },
                  },
                }}
              />
            </div>
          </div>
        </div>
      )}
    </ShellLayout>
  );
}
