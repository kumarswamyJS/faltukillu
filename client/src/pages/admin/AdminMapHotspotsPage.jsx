import { useEffect, useState } from 'react';
import { Flame, Loader2 } from 'lucide-react';
import ShellLayout from '../../components/ShellLayout';
import AdminHotspotMap from '../../components/AdminHotspotMap';
import ComplaintDetailModal from '../../components/ComplaintDetailModal';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

export default function AdminMapHotspotsPage({ title = 'Map & Analytics' }) {
  const { token } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [hotspots, setHotspots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailClusterId, setDetailClusterId] = useState(null);

  async function loadMapData() {
    if (!token) return;
    setLoading(true);
    try {
      const [cRes, sRes] = await Promise.all([
        apiFetch('/api/complaints', { token }),
        apiFetch('/api/dashboard/admin-summary', { token }),
      ]);
      setComplaints(cRes.complaints || []);
      setHotspots(sRes.topHotspots || []);
    } catch (err) {
      console.error('Map/Hotspot load error:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMapData();
  }, [token]);

  return (
    <ShellLayout>
      <div className="mb-5">
        <h2 className="text-xl font-bold text-slate-800">{title}</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Geospatial distribution of civic complaints and high-density hotspot zones across
          Davangere.
        </p>
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[#0f7686]" />
          Loading geospatial intelligence...
        </div>
      ) : (
        <div className="space-y-6">
          <AdminHotspotMap
            complaints={complaints}
            hotspots={hotspots}
            onSelectComplaint={setDetailClusterId}
            heightClass="h-[460px]"
          />

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2 mb-4">
              <Flame className="w-4 h-4 text-rose-500" />
              Hotspot Ranking Table
            </h3>

            {hotspots.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                No hotspot zones recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 pr-4 font-semibold">Rank</th>
                      <th className="py-2.5 pr-4 font-semibold">Area / Zone</th>
                      <th className="py-2.5 pr-4 font-semibold">Total Complaints</th>
                      <th className="py-2.5 pr-4 font-semibold">Open Issues</th>
                      <th className="py-2.5 pr-4 font-semibold">Avg Priority Score</th>
                      <th className="py-2.5 font-semibold">Center Coordinates</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {hotspots.map((h, idx) => (
                      <tr key={h.area_name} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4 font-bold text-[#0f7686]">#{idx + 1}</td>
                        <td className="py-3 pr-4 font-semibold text-slate-800">{h.area_name}</td>
                        <td className="py-3 pr-4">{h.count}</td>
                        <td className="py-3 pr-4">{h.open_count}</td>
                        <td className="py-3 pr-4 font-semibold">{h.avg_priority}</td>
                        <td className="py-3 font-mono text-slate-500">
                          {h.latitude.toFixed(4)}, {h.longitude.toFixed(4)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {detailClusterId && (
        <ComplaintDetailModal
          clusterId={detailClusterId}
          onClose={() => setDetailClusterId(null)}
          onUpdated={loadMapData}
        />
      )}
    </ShellLayout>
  );
}
