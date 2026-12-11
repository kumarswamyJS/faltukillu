import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Clock, Loader2 } from 'lucide-react';
import ShellLayout from '../../components/ShellLayout';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

const URGENCY_BADGE = {
  High: 'bg-rose-100 text-rose-700 border-rose-200',
  Medium: 'bg-amber-100 text-amber-700 border-amber-200',
  Low: 'bg-emerald-100 text-emerald-700 border-emerald-200',
};

const STEPS = ['Submitted', 'Under Review', 'In Progress', 'Resolved'];

export default function CitizenComplaintsPage({ mode = 'list' }) {
  const { token } = useAuth();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    apiFetch('/api/complaints/my', { token })
      .then((res) => {
        const list = res.reports || [];
        setReports(list);
        if (mode === 'track' && list[0]) {
          setExpandedId(list[0].id);
        }
      })
      .catch((err) => console.error('Failed to load complaints:', err))
      .finally(() => setLoading(false));
  }, [token, mode]);

  const filtered = useMemo(() => {
    return reports.filter((r) => {
      if (statusFilter !== 'All' && r.cluster?.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          r.cluster?.ticket_code?.toLowerCase().includes(q) ||
          r.cluster?.category?.toLowerCase().includes(q) ||
          r.cluster?.area_name?.toLowerCase().includes(q) ||
          r.description?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [reports, statusFilter, searchQuery]);

  return (
    <ShellLayout searchQuery={searchQuery} onSearchChange={setSearchQuery}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-800">
            {mode === 'track' ? 'Track Complaint Status' : 'My Complaints'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Expand any ticket to view its vertical resolution timeline and AI summary.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-xs font-medium bg-white border border-slate-200 rounded-xl px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#0f7686]/30"
        >
          <option value="All">All Statuses</option>
          {STEPS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5">
        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#0f7686]" />
            Loading your complaints...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No complaints match your filter.
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((item) => {
              const cluster = item.cluster;
              const isExpanded = expandedId === item.id;
              const currentStepIdx = STEPS.indexOf(cluster?.status || 'Submitted');
              const sortedHistory = [...(cluster?.status_history || [])].sort(
                (a, b) => new Date(a.created_at) - new Date(b.created_at)
              );

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/40 overflow-hidden"
                >
                  <div className="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                    <img
                      src={item.photo_url}
                      alt="Complaint"
                      className="w-full sm:w-20 h-36 sm:h-20 rounded-xl object-cover shrink-0 border border-slate-200"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold text-slate-700">
                          #{cluster?.ticket_code}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                            URGENCY_BADGE[cluster?.urgency_tier] || URGENCY_BADGE.Medium
                          }`}
                        >
                          {cluster?.urgency_tier} • Score {cluster?.priority_score}
                        </span>
                        <span className="text-[11px] font-semibold text-[#0f7686]">
                          {cluster?.status}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-800 mt-1">
                        {cluster?.category} — {cluster?.area_name}
                      </h4>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {cluster?.ai_summary || item.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f7686] px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 shrink-0"
                    >
                      <span>{isExpanded ? 'Hide Timeline' : 'Track Timeline'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-slate-200 bg-white px-5 py-4 space-y-3">
                      {STEPS.map((step, idx) => {
                        const done = idx <= currentStepIdx;
                        const match = sortedHistory.find((h) => h.status === step);
                        return (
                          <div key={step} className="flex items-start gap-3">
                            <div
                              className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                                done
                                  ? 'bg-[#0f7686] text-white'
                                  : 'bg-slate-200 text-slate-400'
                              }`}
                            >
                              {done ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <Clock className="w-3.5 h-3.5" />
                              )}
                            </div>
                            <div>
                              <div
                                className={`text-xs font-semibold ${
                                  done ? 'text-slate-800' : 'text-slate-400'
                                }`}
                              >
                                {step === 'Submitted' ? 'Complaint Registered' : step}
                              </div>
                              {match && (
                                <div className="text-[11px] text-slate-500">
                                  {new Date(match.created_at).toLocaleString()} — {match.note}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ShellLayout>
  );
}
