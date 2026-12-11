import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import ShellLayout from '../components/ShellLayout';
import { HeroLandmarkSilhouette } from '../components/CivicArtwork';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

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

export default function OfficialDashboard() {
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [urgencyFilter, setUrgencyFilter] = useState('All');
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);

  async function loadComplaints() {
    if (!token) return;
    setLoading(true);
    try {
      const data = await apiFetch('/api/complaints', { token });
      setComplaints(data.complaints || []);
    } catch (err) {
      console.error('Failed to fetch complaints:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadComplaints();
  }, [token]);

  const filteredComplaints = useMemo(() => {
    return complaints.filter((c) => {
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (urgencyFilter !== 'All' && c.urgency_tier !== urgencyFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          c.ticket_code?.toLowerCase().includes(q) ||
          c.ai_summary?.toLowerCase().includes(q) ||
          c.area_name?.toLowerCase().includes(q) ||
          c.department?.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [complaints, categoryFilter, urgencyFilter, searchQuery]);

  const stats = useMemo(() => {
    const total = complaints.length;
    const resolved = complaints.filter((c) => c.status === 'Resolved').length;
    const pending = total - resolved;
    const highPriority = complaints.filter((c) => c.urgency_tier === 'High').length;
    return { total, resolved, pending, highPriority };
  }, [complaints]);

  return (
    <ShellLayout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      {/* Admin Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#052c36] via-[#0a4b5a] to-[#136f82] text-white p-6 lg:p-7 mb-6">
        <div className="relative z-10 max-w-xl">
          <h2 className="text-2xl lg:text-3xl font-bold leading-tight">Welcome, Admin!</h2>
          <p className="mt-1.5 text-sm text-teal-100/85">
            Monitor. Analyze. Resolve. — For a Better Davangere
          </p>
        </div>
        <div className="absolute right-0 bottom-0 top-0 hidden md:flex items-end">
          <HeroLandmarkSilhouette dark />
        </div>
      </section>

      {/* KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#0f7686]/10 text-[#0f7686] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-800">{stats.total}</div>
            <div className="text-xs text-slate-500">Total Complaints</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-800">{stats.resolved}</div>
            <div className="text-xs text-slate-500">Resolved</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-800">{stats.pending}</div>
            <div className="text-xs text-slate-500">Pending</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-800">{stats.highPriority}</div>
            <div className="text-xs text-slate-500">High Priority</div>
          </div>
        </div>
      </section>

      {/* Priority Complaint Queue */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="text-lg font-bold text-slate-800">
              Priority Complaint Queue (Ranked by AI Priority Score)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Sorted highest priority first using Gemini severity, location sensitivity, and report
              volume.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#0f7686]/30"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'All' ? 'All Categories' : cat}
                </option>
              ))}
            </select>

            <select
              value={urgencyFilter}
              onChange={(e) => setUrgencyFilter(e.target.value)}
              className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#0f7686]/30"
            >
              <option value="All">All Priority</option>
              <option value="High">High Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="Low">Low Priority</option>
            </select>

            <button
              type="button"
              onClick={loadComplaints}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-[#0f7686]/10 text-[#0f7686] hover:bg-[#0f7686]/20 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-12 flex items-center justify-center text-sm text-slate-500 gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#0f7686]" />
            Loading priority complaint queue...
          </div>
        ) : filteredComplaints.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No complaints found matching the current filters.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredComplaints.map((c) => (
              <div
                key={c.id}
                className="flex flex-col md:flex-row md:items-center gap-4 p-4 rounded-xl border border-slate-200/80 hover:border-[#0f7686]/40 transition bg-slate-50/40"
              >
                {c.photo_url ? (
                  <img
                    src={c.photo_url}
                    alt={c.category}
                    className="w-full md:w-24 h-40 md:h-24 rounded-xl object-cover shrink-0 border border-slate-200"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-xl bg-slate-200 flex items-center justify-center text-xs text-slate-500 shrink-0">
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
                      {c.urgency_tier} Priority • Score {c.priority_score}
                    </span>
                    <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-teal-50 text-[#0f7686] border border-teal-200">
                      {c.department}
                    </span>
                    <span className="text-xs text-slate-500">
                      Status: <strong className="text-slate-700">{c.status}</strong>
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-slate-800">
                    {c.category} — {c.area_name}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1">{c.ai_summary}</p>

                  <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#0f7686]" />
                      {Number(c.latitude).toFixed(5)}, {Number(c.longitude).toFixed(5)}
                    </span>
                    <span>Severity: {c.severity_score}/10</span>
                    <span>Sensitivity: {c.location_sensitivity}</span>
                    <span>Reports: {c.report_count}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </ShellLayout>
  );
}
