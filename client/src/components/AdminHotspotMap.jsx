import { useMemo, useState } from 'react';
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Layers, MapPin, Minus, Plus } from 'lucide-react';

const DAVANGERE_CENTER = [14.4644, 75.9218];

const TILE_LAYERS = {
  street: {
    label: 'Street',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  light: {
    label: 'Light',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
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

function createPriorityPin(urgency) {
  const bg =
    urgency === 'High' ? '#e11d48' : urgency === 'Medium' ? '#f59e0b' : '#10b981';
  const symbol = urgency === 'Low' ? '✓' : '!';
  return L.divIcon({
    className: 'admin-priority-pin',
    html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:${bg};transform:rotate(-45deg);border:2.5px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,.32);display:flex;align-items:center;justify-content:center;"><span style="transform:rotate(45deg);color:#fff;font-weight:800;font-size:13px;line-height:1">${symbol}</span></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });
}

function ZoomAndLayerControls({ tileKey, onToggleLayer }) {
  const map = useMap();
  return (
    <div className="absolute top-3 left-3 z-[400] flex flex-col gap-1.5">
      <div className="bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden flex flex-col">
        <button
          type="button"
          onClick={() => map.zoomIn()}
          className="p-2 hover:bg-slate-100 text-slate-700 border-b border-slate-200"
          title="Zoom in"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => map.zoomOut()}
          className="p-2 hover:bg-slate-100 text-slate-700"
          title="Zoom out"
        >
          <Minus className="w-4 h-4" />
        </button>
      </div>
      <button
        type="button"
        onClick={onToggleLayer}
        className="bg-white rounded-xl shadow-md border border-slate-200 p-2 hover:bg-slate-100 text-slate-700 flex items-center justify-center"
        title={`Switch map layer (${TILE_LAYERS[tileKey].label})`}
      >
        <Layers className="w-4 h-4" />
      </button>
    </div>
  );
}

export default function AdminHotspotMap({
  complaints = [],
  hotspots = [],
  onSelectComplaint,
  heightClass = 'h-80 lg:h-[360px]',
}) {
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [timeframeFilter, setTimeframeFilter] = useState('30');
  const [tileKey, setTileKey] = useState('street');

  const filtered = useMemo(() => {
    const now = Date.now();
    const days = timeframeFilter === 'all' ? null : Number(timeframeFilter);
    return complaints.filter((c) => {
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (priorityFilter !== 'All' && c.urgency_tier !== priorityFilter) return false;
      if (days) {
        const ageMs = now - new Date(c.created_at).getTime();
        if (ageMs > days * 24 * 60 * 60 * 1000) return false;
      }
      return true;
    });
  }, [complaints, categoryFilter, priorityFilter, timeframeFilter]);

  function cycleLayer() {
    const keys = Object.keys(TILE_LAYERS);
    const nextIdx = (keys.indexOf(tileKey) + 1) % keys.length;
    setTileKey(keys[nextIdx]);
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 flex flex-col">
      {/* Header + Filter Dropdowns */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#0f7686]" />
          Complaint Map - Davangere
        </h3>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0f7686]/30"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? 'All Categories' : cat}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0f7686]/30"
          >
            <option value="All">All Priority</option>
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Low">Low Priority</option>
          </select>

          <select
            value={timeframeFilter}
            onChange={(e) => setTimeframeFilter(e.target.value)}
            className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0f7686]/30"
          >
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="all">All Time</option>
          </select>
        </div>
      </div>

      {/* Map Container */}
      <div className={`${heightClass} rounded-xl overflow-hidden border border-slate-200 relative`}>
        <MapContainer
          center={DAVANGERE_CENTER}
          zoom={13}
          zoomControl={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution={TILE_LAYERS[tileKey].attribution}
            url={TILE_LAYERS[tileKey].url}
          />
          <ZoomAndLayerControls tileKey={tileKey} onToggleLayer={cycleLayer} />

          {/* Radial Hotspot Heat Glow Overlays */}
          {hotspots.map((h) => (
            <Circle
              key={`heat-${h.area_name}`}
              center={[h.latitude, h.longitude]}
              radius={Math.min(700, 260 + h.count * 70)}
              pathOptions={{
                stroke: false,
                fillColor: h.avg_priority >= 75 ? '#ef4444' : '#f59e0b',
                fillOpacity: 0.25,
              }}
            />
          ))}

          {filtered.map((c) => (
            <Marker
              key={c.id}
              position={[Number(c.latitude), Number(c.longitude)]}
              icon={createPriorityPin(c.urgency_tier)}
            >
              <Popup>
                <div className="min-w-[180px] space-y-1.5">
                  <div className="text-[11px] font-mono text-slate-500">#{c.ticket_code}</div>
                  <div className="font-bold text-slate-800 text-xs">
                    {c.category} — {c.area_name}
                  </div>
                  <div className="text-[11px] text-slate-600 line-clamp-2">{c.ai_summary}</div>
                  <button
                    type="button"
                    onClick={() => onSelectComplaint?.(c.id)}
                    className="text-xs font-semibold text-[#0f7686] hover:underline"
                  >
                    View Details &rarr;
                  </button>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        {/* Bottom-Right Legend Box */}
        <div className="absolute bottom-3 right-3 z-[400] bg-white/95 backdrop-blur-xs rounded-xl border border-slate-200 shadow-sm px-3 py-2 space-y-1 text-[11px] font-medium text-slate-700">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
            <span>High Priority</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span>Medium Priority</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span>Low Priority</span>
          </div>
        </div>
      </div>
    </div>
  );
}
