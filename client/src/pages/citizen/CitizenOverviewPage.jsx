import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import { ArcElement, Chart as ChartJS, Legend, Tooltip } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Headphones,
  Leaf,
  Loader2,
  MapPin,
  Megaphone,
  Phone,
  SearchCheck,
  X,
} from 'lucide-react';
import ShellLayout from '../../components/ShellLayout';
import ComplaintDetailModal from '../../components/ComplaintDetailModal';
import { DavangereCrest, HeroLandmarkSilhouette } from '../../components/CivicArtwork';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

ChartJS.register(ArcElement, Tooltip, Legend);

const DAVANGERE_CENTER = [14.4644, 75.9218];

const CATEGORY_COLORS = ['#055160', '#0d7383', '#22a6b3', '#6ad1c9', '#94d2bd', '#e2b872'];

const STEPS = [
  { key: 'Submitted', label: 'Complaint Registered' },
  { key: 'Under Review', label: 'Under Review' },
  { key: 'In Progress', label: 'In Progress' },
  { key: 'Resolved', label: 'Resolved' },
];

function createPriorityPin(urgency) {
  const bg =
    urgency === 'High' ? '#e11d48' : urgency === 'Medium' ? '#f59e0b' : '#10b981';
  const symbol = urgency === 'Low' ? '✓' : '!';
  return L.divIcon({
    className: 'civic-priority-pin',
    html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:${bg};transform:rotate(-45deg);border:2.5px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;"><span style="transform:rotate(45deg);color:#fff;font-weight:800;font-size:13px;line-height:1">${symbol}</span></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });
}

const URGENCY_BADGE = {
  High: 'bg-rose-100 text-rose-700',
  Medium: 'bg-amber-100 text-amber-700',
  Low: 'bg-emerald-100 text-emerald-700',
};

export default function CitizenOverviewPage() {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [summary, setSummary] = useState(null);
  const [mapComplaints, setMapComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedClusterId, setSelectedClusterId] = useState('');
  const [detailClusterId, setDetailClusterId] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);

    Promise.all([
      apiFetch('/api/dashboard/citizen-summary', { token }),
      apiFetch('/api/complaints', { token }),
    ])
      .then(([summaryRes, complaintsRes]) => {
        if (!active) return;
        setSummary(summaryRes);
        setMapComplaints(complaintsRes.complaints || []);
        if (summaryRes.activeComplaint?.id) {
          setSelectedClusterId(summaryRes.activeComplaint.id);
        }
      })
      .catch((err) => console.error('Citizen dashboard load error:', err))
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const filteredMapComplaints = useMemo(() => {
    if (!searchQuery.trim()) return mapComplaints;
    const q = searchQuery.toLowerCase();
    return mapComplaints.filter(
      (c) =>
        c.category?.toLowerCase().includes(q) ||
        c.area_name?.toLowerCase().includes(q) ||
        c.ai_summary?.toLowerCase().includes(q) ||
        c.ticket_code?.toLowerCase().includes(q)
    );
  }, [mapComplaints, searchQuery]);

  const activeCluster = useMemo(() => {
    if (!summary?.citizenClusters?.length) return null;
    return (
      summary.citizenClusters.find((c) => c.id === selectedClusterId) ||
      summary.activeComplaint ||
      summary.citizenClusters[0]
    );
  }, [summary, selectedClusterId]);

  const activeStepIdx = activeCluster
    ? STEPS.findIndex((s) => s.key === activeCluster.status)
    : -1;

  const doughnutData = useMemo(() => {
    const breakdown = summary?.categoryBreakdown || [];
    const hasData = breakdown.some((b) => b.count > 0);
    return {
      labels: hasData ? breakdown.map((b) => b.category) : ['No Complaints'],
      datasets: [
        {
          data: hasData ? breakdown.map((b) => b.count) : [1],
          backgroundColor: hasData ? CATEGORY_COLORS : ['#e2e8f0'],
          borderWidth: 0,
          cutout: '72%',
        },
      ],
    };
  }, [summary]);

  return (
    <ShellLayout
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      unreadCount={summary?.unreadCount}
    >
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#e3f5f8] via-[#d7eff4] to-[#c4e7ef] border border-teal-200/70 p-6 lg:p-7 mb-5">
        <div className="relative z-10 max-w-xl">
          <h2 className="text-2xl lg:text-3xl font-bold text-[#052c36] leading-tight">
            Welcome to Davangere Civic Complaint Portal!
          </h2>
          <p className="mt-1.5 text-sm text-[#083844]/85 font-medium">
            Report. Track. Help Build a Better City.
          </p>
        </div>
        <div className="absolute right-0 bottom-0 top-0 hidden md:flex items-end">
          <HeroLandmarkSilhouette />
        </div>
      </section>

      {/* 4 Quick-Action Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <button
          type="button"
          onClick={() => navigate('/citizen/report')}
          className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center justify-between hover:border-[#0f7686] transition text-left group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#0f7686] text-white flex items-center justify-center shrink-0">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-800">Report a Complaint</div>
              <div className="text-xs text-slate-500">Let us know about civic issues</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0f7686] transition" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/citizen/track')}
          className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center justify-between hover:border-[#0f7686] transition text-left group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#0f7686] text-white flex items-center justify-center shrink-0">
              <SearchCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-800">Track Your Complaint</div>
              <div className="text-xs text-slate-500">Check the status</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0f7686] transition" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/citizen/analytics')}
          className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center justify-between hover:border-[#0f7686] transition text-left group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#0f7686] text-white flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-800">View Analytics</div>
              <div className="text-xs text-slate-500">See city insights</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0f7686] transition" />
        </button>

        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center justify-between hover:border-[#0f7686] transition text-left group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#0f7686] text-white flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-800">Get Help</div>
              <div className="text-xs text-slate-500">Contact support</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0f7686] transition" />
        </button>
      </section>

      {/* Middle Row: Complaint Map + Your Complaint Status */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 mb-5">
        {/* Left: Interactive Complaint Map */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#0f7686]" />
              Complaint Map - Davangere
            </h3>
            <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
                High
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                Medium
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                Low
              </span>
            </div>
          </div>

          <div className="h-72 lg:h-80 rounded-xl overflow-hidden border border-slate-200 relative">
            <MapContainer center={DAVANGERE_CENTER} zoom={13} className="h-full w-full">
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {filteredMapComplaints.map((c) => (
                <Marker
                  key={c.id}
                  position={[Number(c.latitude), Number(c.longitude)]}
                  icon={createPriorityPin(c.urgency_tier)}
                >
                  <Popup>
                    <div className="min-w-[170px] space-y-1.5">
                      <div className="font-bold text-slate-800 text-xs">
                        {c.category} on {c.area_name}
                      </div>
                      <span
                        className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                          URGENCY_BADGE[c.urgency_tier] || URGENCY_BADGE.Medium
                        }`}
                      >
                        {c.urgency_tier} Priority
                      </span>
                      <div>
                        <button
                          type="button"
                          onClick={() => setDetailClusterId(c.id)}
                          className="text-xs font-semibold text-[#0f7686] hover:underline"
                        >
                          View Details &rarr;
                        </button>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </div>

        {/* Right: Your Complaint Status Stepper */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="text-base font-bold text-slate-800">Your Complaint Status</h3>
              <button
                type="button"
                onClick={() => navigate('/citizen/track')}
                className="text-xs font-semibold text-[#0f7686] hover:underline"
              >
                View All &rarr;
              </button>
            </div>

            {loading ? (
              <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-[#0f7686]" />
                Loading status...
              </div>
            ) : !activeCluster ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-slate-500">
                  You haven&apos;t reported any civic complaints yet.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/citizen/report')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f7686] text-white text-xs font-semibold hover:bg-[#0d6472] transition"
                >
                  Report First Issue
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <>
                {summary.citizenClusters.length > 1 && (
                  <select
                    value={activeCluster.id}
                    onChange={(e) => setSelectedClusterId(e.target.value)}
                    className="w-full mb-4 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#0f7686]/30"
                  >
                    {summary.citizenClusters.map((c) => (
                      <option key={c.id} value={c.id}>
                        #{c.ticket_code} — {c.category} ({c.status})
                      </option>
                    ))}
                  </select>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  {/* Vertical Stepper */}
                  <div className="sm:col-span-7 space-y-4">
                    {STEPS.map((step, idx) => {
                      const done = idx <= activeStepIdx;
                      const historyItem = activeCluster.status_history?.find(
                        (h) => h.status === step.key
                      );
                      return (
                        <div key={step.key} className="flex items-start gap-3">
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
                              <span className="w-2 h-2 rounded-full bg-slate-400" />
                            )}
                          </div>
                          <div>
                            <div
                              className={`text-xs font-semibold ${
                                done ? 'text-slate-800' : 'text-slate-400'
                              }`}
                            >
                              {step.label}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {historyItem
                                ? new Date(historyItem.created_at).toLocaleString()
                                : step.key === 'Resolved'
                                ? 'Expected Soon'
                                : done
                                ? activeCluster.department
                                : 'Pending'}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Estimated Resolution Highlight Card */}
                  <div className="sm:col-span-5 bg-gradient-to-b from-[#e4f4f7] to-[#cdeaf0] border border-teal-200/80 rounded-2xl p-4 text-center flex flex-col items-center justify-center">
                    <div className="w-10 h-10 rounded-full border-2 border-[#0f7686] text-[#0f7686] flex items-center justify-center mb-2">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div className="text-xs font-medium text-[#083844]">Estimated</div>
                    <div className="text-xs font-medium text-[#083844]">Resolution</div>
                    <div className="text-xl font-bold text-[#052c36] mt-1">
                      {activeCluster.status === 'Resolved'
                        ? 'Completed'
                        : `${activeCluster.estimated_resolution_days || 2} Days`}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Row: 3 Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Card 1: Complaints by Category */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5">
          <h3 className="text-sm font-bold text-slate-800 mb-4">Complaints by Category</h3>
          <div className="flex items-center gap-5">
            <div className="relative w-32 h-32 shrink-0">
              <Doughnut
                data={doughnutData}
                options={{
                  plugins: { legend: { display: false } },
                  maintainAspectRatio: true,
                }}
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-xl font-bold text-slate-800">
                  {summary?.totalComplaints ?? 0}
                </span>
                <span className="text-[11px] text-slate-500">Total</span>
              </div>
            </div>

            <div className="flex-1 space-y-2 text-xs">
              {(summary?.categoryBreakdown || []).slice(0, 5).map((item, idx) => (
                <div key={item.category} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-slate-600 truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length] }}
                    />
                    <span className="truncate">{item.category.split('/')[0].trim()}</span>
                  </span>
                  <span className="font-semibold text-slate-800">{item.percentage}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Card 2: Recent Updates */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-800">Recent Updates</h3>
            <button
              type="button"
              onClick={() => navigate('/citizen/notifications')}
              className="text-xs font-semibold text-[#0f7686] hover:underline"
            >
              View All &rarr;
            </button>
          </div>

          {!summary?.recentUpdates?.length ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No recent updates yet. Updates appear here when you submit or track complaints.
            </div>
          ) : (
            <div className="space-y-3">
              {summary.recentUpdates.slice(0, 3).map((u) => (
                <div key={u.id} className="flex items-start gap-2.5 text-xs">
                  <span className="w-2 h-2 rounded-full bg-[#0f7686] mt-1.5 shrink-0" />
                  <div>
                    <p className="text-slate-700 font-medium leading-snug">{u.message}</p>
                    <span className="text-[11px] text-slate-400">
                      {new Date(u.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Card 3: Civic Branding Card */}
        <div className="lg:col-span-4 rounded-2xl bg-gradient-to-br from-[#e2f3f6] via-[#cce9ef] to-[#98d3dc] border border-teal-200/80 shadow-sm p-5 flex flex-col items-center justify-center text-center relative overflow-hidden">
          <DavangereCrest className="w-36 h-16 mb-2" />
          <h4 className="text-xl font-bold text-[#052c36]">Davangere</h4>
          <p className="text-xs font-medium text-[#083844] mt-0.5 flex items-center gap-1">
            <Leaf className="w-3.5 h-3.5 text-emerald-700" />
            A Clean, Green and Smart City
          </p>
        </div>
      </section>

      {/* Complaint Detail Modal */}
      {detailClusterId && (
        <ComplaintDetailModal
          clusterId={detailClusterId}
          onClose={() => setDetailClusterId(null)}
        />
      )}

      {/* Get Help Modal */}
      {helpOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-800">
                Davangere Civic Help &amp; Emergency Contacts
              </h3>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs text-slate-600">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="font-semibold text-slate-800">Municipal Control Room</span>
                <span className="inline-flex items-center gap-1 font-mono text-[#0f7686]">
                  <Phone className="w-3.5 h-3.5" /> 08192-234567
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="font-semibold text-slate-800">Water Supply &amp; Drainage</span>
                <span className="inline-flex items-center gap-1 font-mono text-[#0f7686]">
                  <Phone className="w-3.5 h-3.5" /> 1916
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="font-semibold text-slate-800">Electricity / BESCOM</span>
                <span className="inline-flex items-center gap-1 font-mono text-[#0f7686]">
                  <Phone className="w-3.5 h-3.5" /> 1912
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </ShellLayout>
  );
}
