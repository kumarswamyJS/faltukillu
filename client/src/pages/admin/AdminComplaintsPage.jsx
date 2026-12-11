import { useEffect, useMemo, useState } from 'react';
import { Eye, Loader2, MapPin, RefreshCw, Users } from 'lucide-react';
import ShellLayout from '../../components/ShellLayout';
import ComplaintDetailModal from '../../components/ComplaintDetailModal';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

const URGENCY_BADGE = {
  High: 'bg-rose-100 text-rose-700 border-rose-200',
  Medium: 'bg-amber-100 text-amber-700 border-amber-200',
  Low: 'bg-emerald-100 text-emerald-700 border-emerald-200',
};

const CATEGORIES = [
  'All',
  'Roads / Pothole',
  'Sanitation / Garbage',
  'Water Supply / Leakage',
  'Electricity / Broken Streetlight',
  'Stormwater / Open Drain',
  'Other',
];

const STATUSES = ['All', 'Submitted', 'Under Review', 'In Progress', 'Resolved'];

export default function AdminComplaintsPage() {
  const { token } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [urgencyFilter, setUrgencyFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailClusterId, setDetailClusterId] = useState(null);

  async function loadComplaints() {
    if (!token) return;
    setLoading(true);
    try {
      const data = await apiFetch('/api/complaints', { token });
      setComplaints(data.complaints || []);
    } catch (err) {
      console.error('Failed to load complaints:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadComplaints();
  }, [token]);

  const filtered = useMemo(() => {
    return complaints.filter((c) => {
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (urgencyFilter !== 'All' && c.urgency_tier !== urgencyFilter) return false;
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          c.ticket_code?.toLowerCase().includes(q) ||
          c.ai_summary?.toLowerCase().includes(q) ||
          c.area_name?.toLowerCase().includes(q) ||
          c.department?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [complaints, categoryFilter, urgencyFilter, statusFilter, searchQuery]);

  return (
    <ShellLayout searchQuery={searchQuery} onSearchChange={setSearchQuery}>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Manage Complaints</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Priority-ranked master complaint clusters. Click any complaint to inspect photos &amp;
            status history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs font-medium bg-white border border-slate-200 rounded-xl px-3 py-2"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'All' ? 'All Categories' : c}
              </option>
            ))}
          </select>

          <select
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value)}
            className="text-xs font-medium bg-white border border-slate-200 rounded-xl px-3 py-2"
          >
            <option value="All">All Priority</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs font-medium bg-white border border-slate-200 rounded-xl px-3 py-2"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'All Statuses' : s}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={loadComplaints}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-[#0f7686] text-white hover:bg-[#0d6472] transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5">
        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#0f7686]" />
            Loading complaint queue...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No complaints match the current filters.
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((c) => (
              <div
                key={c.id}
                onClick={() => setDetailClusterId(c.id)}
                className="cursor-pointer flex flex-col md:flex-row md:items-center gap-4 p-4 rounded-xl border border-slate-200/80 hover:border-[#0f7686] transition bg-slate-50/40"
              >
                {c.photo_url ? (
                  <img
                    src={c.photo_url}
                    alt={c.category}
                    className="w-full md:w-20 h-36 md:h-20 rounded-xl object-cover shrink-0 border border-slate-200"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-xl bg-slate-200 flex items-center justify-center text-xs text-slate-500 shrink-0">
                    No Photo
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-xs font-mono font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                      #{c.ticket_code}
                    </span>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                        URGENCY_BADGE[c.urgency_tier] || URGENCY_BADGE.Medium
                      }`}
                    >
                      {c.urgency_tier} • Score {c.priority_score}
                    </span>
                    <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-teal-50 text-[#0f7686] border border-teal-200">
                      {c.department}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      <Users className="w-3 h-3" />
                      {c.report_count} {c.report_count === 1 ? 'report' : 'reports'}
                    </span>
                    <span className="text-xs text-slate-500">
                      Status: <strong className="text-slate-700">{c.status}</strong>
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-slate-800">
                    {c.category} — {c.area_name}
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5">{c.ai_summary}</p>
                  <div className="mt-1.5 flex items-center gap-4 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#0f7686]" />
                      {Number(c.latitude).toFixed(5)}, {Number(c.longitude).toFixed(5)}
                    </span>
                    <span>Severity: {c.severity_score}/10</span>
                    <span>{new Date(c.created_at).toLocaleDateString()}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDetailClusterId(c.id);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f7686] px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Inspect
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {detailClusterId && (
        <ComplaintDetailModal
          clusterId={detailClusterId}
          onClose={() => setDetailClusterId(null)}
          onUpdated={loadComplaints}
        />
      )}
    </ShellLayout>
  );
}
