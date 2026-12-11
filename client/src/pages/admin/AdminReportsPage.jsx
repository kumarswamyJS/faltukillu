import { useEffect, useMemo, useState } from 'react';
import { Download, FileBarChart2, Loader2 } from 'lucide-react';
import ShellLayout from '../../components/ShellLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';

export default function AdminReportsPage() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    apiFetch('/api/complaints', { token })
      .then((res) => setComplaints(res.complaints || []))
      .catch((err) => console.error('Reports load error:', err))
      .finally(() => setLoading(false));
  }, [token]);

  const filtered = useMemo(() => {
    if (statusFilter === 'All') return complaints;
    return complaints.filter((c) => c.status === statusFilter);
  }, [complaints, statusFilter]);

  function handleExportCsv() {
    const headers = [
      'Ticket Code',
      'Category',
      'Department',
      'Area',
      'Urgency',
      'Priority Score',
      'Severity Score',
      'Status',
      'Reports',
      'Latitude',
      'Longitude',
      'Created At',
      'AI Summary',
    ];

    const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = filtered.map((c) =>
      [
        c.ticket_code,
        c.category,
        c.department,
        c.area_name,
        c.urgency_tier,
        c.priority_score,
        c.severity_score,
        c.status,
        c.report_count,
        c.latitude,
        c.longitude,
        c.created_at,
        c.ai_summary,
      ]
        .map(escapeCell)
        .join(',')
    );

    const csv = [headers.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `davangere-civic-complaints-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filtered.length} complaint record(s) to CSV.`, 'success');
  }

  return (
    <ShellLayout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Reports &amp; CSV Export</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Download priority-ranked municipal complaint records for offline review.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs font-medium bg-white border border-slate-200 rounded-xl px-3 py-2"
          >
            <option value="All">All Statuses</option>
            <option value="Submitted">Submitted</option>
            <option value="Under Review">Under Review</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>

          <button
            type="button"
            disabled={!filtered.length}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-xl bg-[#0f7686] text-white hover:bg-[#0d6472] transition disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            Export CSV ({filtered.length})
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#0f7686]" />
            Preparing report preview...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No records available to export.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Ticket</th>
                  <th className="py-2.5 pr-4 font-semibold">Category</th>
                  <th className="py-2.5 pr-4 font-semibold">Department</th>
                  <th className="py-2.5 pr-4 font-semibold">Area</th>
                  <th className="py-2.5 pr-4 font-semibold">Priority</th>
                  <th className="py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4 font-mono font-semibold text-slate-700 flex items-center gap-1.5">
                      <FileBarChart2 className="w-3.5 h-3.5 text-[#0f7686]" />
                      #{c.ticket_code}
                    </td>
                    <td className="py-2.5 pr-4">{c.category}</td>
                    <td className="py-2.5 pr-4">{c.department}</td>
                    <td className="py-2.5 pr-4">{c.area_name}</td>
                    <td className="py-2.5 pr-4 font-bold">
                      {c.priority_score} ({c.urgency_tier})
                    </td>
                    <td className="py-2.5">{c.status}</td>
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
