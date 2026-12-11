import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Circle, MapContainer, TileLayer } from 'react-leaflet';
import {
  ArcElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Doughnut, Line } from 'react-chartjs-2';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  Loader2,
  TrendingUp,
} from 'lucide-react';
import ShellLayout from '../../components/ShellLayout';
import AdminHotspotMap from '../../components/AdminHotspotMap';
import ComplaintDetailModal from '../../components/ComplaintDetailModal';
import { HeroLandmarkSilhouette } from '../../components/CivicArtwork';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

ChartJS.register(
  ArcElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend
);

const CATEGORY_COLORS = ['#055160', '#0d7383', '#22a6b3', '#f59e0b', '#94a3b8', '#cbd5e1'];

function MiniSparkline({ data = [], color = '#0f7686' }) {
  const safe = data.length ? data : [0, 0, 0, 0, 0, 0, 0];
  const max = Math.max(...safe, 1);
  const points = safe
    .map((v, i) => {
      const x = (i / Math.max(1, safe.length - 1)) * 64;
      const y = 24 - (v / max) * 20;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg width="68" height="28" viewBox="0 0 68 28" className="shrink-0" aria-hidden="true">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export default function AdminOverviewPage() {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [summary, setSummary] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailClusterId, setDetailClusterId] = useState(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);

    Promise.all([
      apiFetch('/api/dashboard/admin-summary', { token }),
      apiFetch('/api/complaints', { token }),
    ])
      .then(([summaryRes, complaintsRes]) => {
        if (!active) return;
        setSummary(summaryRes);
        setComplaints(complaintsRes.complaints || []);
      })
      .catch((err) => console.error('Admin dashboard load error:', err))
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const filteredComplaints = useMemo(() => {
    if (!searchQuery.trim()) return complaints;
    const q = searchQuery.toLowerCase();
    return complaints.filter(
      (c) =>
        c.ticket_code?.toLowerCase().includes(q) ||
        c.ai_summary?.toLowerCase().includes(q) ||
        c.area_name?.toLowerCase().includes(q) ||
        c.category?.toLowerCase().includes(q)
    );
  }, [complaints, searchQuery]);

  const statusDoughnutData = useMemo(() => {
    const ov = summary?.statusOverview;
    const hasData = (ov?.total || 0) > 0;
    return {
      labels: hasData ? ['Resolved', 'Pending'] : ['No Data'],
      datasets: [
        {
          data: hasData ? [ov.resolvedCount, ov.pendingCount] : [1],
          backgroundColor: hasData ? ['#0d7383', '#f59e0b'] : ['#e2e8f0'],
          borderWidth: 0,
          cutout: '72%',
        },
      ],
    };
  }, [summary]);

  const categoryDoughnutData = useMemo(() => {
    const breakdown = summary?.categoryBreakdown || [];
    const hasData = breakdown.some((b) => b.count > 0);
    return {
      labels: hasData ? breakdown.map((b) => b.category) : ['No Data'],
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

  const trendLineData = useMemo(() => {
    const trend = summary?.monthlyTrend || [];
    return {
      labels: trend.map((m) => m.label),
      datasets: [
        {
          label: 'Received',
          data: trend.map((m) => m.received),
          borderColor: '#055160',
          backgroundColor: 'rgba(5, 81, 96, 0.12)',
          fill: true,
          tension: 0.35,
        },
        {
          label: 'Resolved',
          data: trend.map((m) => m.resolved),
          borderColor: '#22a6b3',
          backgroundColor: 'rgba(34, 166, 179, 0.1)',
          fill: true,
          tension: 0.35,
        },
      ],
    };
  }, [summary]);

  const kpis = summary?.kpis || {
    total_complaints: 0,
    resolved_complaints: 0,
    pending_complaints: 0,
    high_priority_complaints: 0,
    deltas: { total: 0, resolved: 0, pending: 0, highPriority: 0 },
    sparklines: {},
  };

  const kpiCards = [
    {
      label: 'Total Complaints',
      value: kpis.total_complaints,
      delta: kpis.deltas?.total ?? 0,
      sparkline: kpis.sparklines?.total,
      color: '#0d7383',
      bg: 'bg-[#0f7686]/10 text-[#0f7686]',
      icon: FileText,
    },
    {
      label: 'Resolved',
      value: kpis.resolved_complaints,
      delta: kpis.deltas?.resolved ?? 0,
      sparkline: kpis.sparklines?.resolved,
      color: '#10b981',
      bg: 'bg-emerald-500/10 text-emerald-600',
      icon: CheckCircle2,
    },
    {
      label: 'Pending',
      value: kpis.pending_complaints,
      delta: kpis.deltas?.pending ?? 0,
      sparkline: kpis.sparklines?.pending,
      color: '#3b82f6',
      bg: 'bg-blue-500/10 text-blue-600',
      icon: Clock,
    },
    {
      label: 'High Priority',
      value: kpis.high_priority_complaints,
      delta: kpis.deltas?.highPriority ?? 0,
      sparkline: kpis.sparklines?.highPriority,
      color: '#f59e0b',
      bg: 'bg-amber-500/10 text-amber-600',
      icon: AlertCircle,
    },
  ];

  return (
    <ShellLayout searchQuery={searchQuery} onSearchChange={setSearchQuery}>
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#052c36] via-[#0a4b5a] to-[#136f82] text-white p-6 lg:p-7 mb-5">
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

      {/* 4 KPI Cards Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const positive = card.delta >= 0;
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3.5">
                <div
                  className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${card.bg}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-slate-800 leading-none">
                    {loading ? '—' : card.value}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">{card.label}</div>
                  <div
                    className={`inline-flex items-center gap-0.5 text-[11px] font-semibold mt-1 ${
                      positive ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {positive ? (
                      <ArrowUpRight className="w-3 h-3" />
                    ) : (
                      <ArrowDownRight className="w-3 h-3" />
                    )}
                    {positive ? `+${card.delta}%` : `${card.delta}%`}
                  </div>
                </div>
              </div>
              <MiniSparkline data={card.sparkline} color={card.color} />
            </div>
          );
        })}
      </section>

      {/* Middle Row: Central Hotspot Map + Right Column */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 mb-5">
        <div className="xl:col-span-8">
          <AdminHotspotMap
            complaints={filteredComplaints}
            hotspots={summary?.topHotspots || []}
            onSelectComplaint={setDetailClusterId}
          />
        </div>

        <div className="xl:col-span-4 flex flex-col gap-5">
          {/* Complaint Status Overview */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-3">Complaint Status Overview</h3>
            <div className="flex items-center gap-5">
              <div className="relative w-28 h-28 shrink-0">
                <Doughnut
                  data={statusDoughnutData}
                  options={{ plugins: { legend: { display: false } } }}
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-lg font-bold text-slate-800">
                    {summary?.statusOverview?.total ?? 0}
                  </span>
                  <span className="text-[10px] text-slate-500">Total</span>
                </div>
              </div>
              <div className="flex-1 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0d7383]" />
                    Resolved
                  </span>
                  <span className="font-bold text-slate-800">
                    {summary?.statusOverview?.resolvedPct ?? 0}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    Pending
                  </span>
                  <span className="font-bold text-slate-800">
                    {summary?.statusOverview?.pendingPct ?? 0}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Activities */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 flex-1">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-800">Recent Activities</h3>
              <button
                type="button"
                onClick={() => navigate('/admin/complaints')}
                className="text-xs font-semibold text-[#0f7686] hover:underline"
              >
                View All &rarr;
              </button>
            </div>

            {loading ? (
              <div className="py-8 flex items-center justify-center text-xs text-slate-400 gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#0f7686]" />
                Loading activity...
              </div>
            ) : !summary?.recentActivities?.length ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No recent activities yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {summary.recentActivities.slice(0, 4).map((act) => (
                  <div
                    key={act.id}
                    className="flex items-start justify-between gap-2 text-xs border-b border-slate-100 pb-2 last:border-0 last:pb-0"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                          act.status === 'Resolved'
                            ? 'bg-emerald-500'
                            : act.status === 'In Progress'
                            ? 'bg-[#0f7686]'
                            : 'bg-amber-500'
                        }`}
                      />
                      <span className="text-slate-700 font-medium truncate">{act.message}</span>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {new Date(act.created_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Row: 3 Analytics Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Card 1: Complaints Trend */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#0f7686]" />
              Complaints Trend
            </h3>
          </div>
          <div className="h-44">
            <Line
              data={trendLineData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    position: 'top',
                    labels: { boxWidth: 10, font: { size: 11 } },
                  },
                },
                scales: {
                  y: { beginAtZero: true, ticks: { precision: 0, font: { size: 10 } } },
                  x: { ticks: { font: { size: 10 } } },
                },
              }}
            />
          </div>
        </div>

        {/* Card 2: Complaints by Category */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5">
          <h3 className="text-sm font-bold text-slate-800 mb-4">Complaints by Category</h3>
          <div className="flex items-center gap-4">
            <div className="relative w-28 h-28 shrink-0">
              <Doughnut
                data={categoryDoughnutData}
                options={{ plugins: { legend: { display: false } } }}
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-lg font-bold text-slate-800">
                  {kpis.total_complaints}
                </span>
                <span className="text-[10px] text-slate-500">Total</span>
              </div>
            </div>
            <div className="flex-1 space-y-1.5 text-xs">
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

        {/* Card 3: Top Hotspots */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-rose-500" />
              Top Hotspots
            </h3>
            <button
              type="button"
              onClick={() => navigate('/admin/hotspots')}
              className="text-xs font-semibold text-[#0f7686] hover:underline"
            >
              View All &rarr;
            </button>
          </div>

          <div className="grid grid-cols-12 gap-3 items-center">
            <div className="col-span-5 h-32 rounded-xl overflow-hidden border border-slate-200">
              <MapContainer
                center={[14.4644, 75.9218]}
                zoom={12}
                zoomControl={false}
                attributionControl={false}
                dragging={false}
                scrollWheelZoom={false}
                className="h-full w-full"
              >
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                {(summary?.topHotspots || []).map((h) => (
                  <Circle
                    key={h.area_name}
                    center={[h.latitude, h.longitude]}
                    radius={450}
                    pathOptions={{ stroke: false, fillColor: '#ef4444', fillOpacity: 0.45 }}
                  />
                ))}
              </MapContainer>
            </div>

            <div className="col-span-7 space-y-2.5">
              {!summary?.topHotspots?.length ? (
                <div className="text-xs text-slate-400">No hotspot data yet.</div>
              ) : (
                summary.topHotspots.slice(0, 3).map((h, i) => (
                  <div key={h.area_name} className="flex items-start gap-2 text-xs">
                    <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 font-bold flex items-center justify-center shrink-0 text-[11px]">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 truncate">{h.area_name}</div>
                      <div className="text-[11px] text-slate-500">({h.count} complaints)</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {detailClusterId && (
        <ComplaintDetailModal
          clusterId={detailClusterId}
          onClose={() => setDetailClusterId(null)}
        />
      )}
    </ShellLayout>
  );
}
