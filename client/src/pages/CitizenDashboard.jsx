import { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import {
  Camera,
  CheckCircle2,
  Compass,
  FileText,
  Loader2,
  MapPin,
  Send,
  Sparkles,
  AlertCircle,
  Clock,
} from 'lucide-react';
import ShellLayout from '../components/ShellLayout';
import { HeroLandmarkSilhouette } from '../components/CivicArtwork';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { compressImageFile } from '../lib/imageCompression';

const DAVANGERE_CENTER = [14.4644, 75.9218];

const pinIcon = L.divIcon({
  className: 'custom-pin',
  html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#0f7686;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,.3)"></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 28],
});

function LocationPicker({ position, onChange }) {
  useMapEvents({
    click(e) {
      onChange([e.latlng.lat, e.latlng.lng]);
    },
  });
  return position ? <Marker position={position} icon={pinIcon} /> : null;
}

function RecenterMap({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) {
      map.setView(position, map.getZoom());
    }
  }, [position, map]);
  return null;
}

const URGENCY_BADGE = {
  High: 'bg-rose-100 text-rose-700 border-rose-200',
  Medium: 'bg-amber-100 text-amber-700 border-amber-200',
  Low: 'bg-emerald-100 text-emerald-700 border-emerald-200',
};

export default function CitizenDashboard() {
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [searchQuery, setSearchQuery] = useState('');

  // Form state
  const [description, setDescription] = useState('');
  const [areaName, setAreaName] = useState('');
  const [position, setPosition] = useState(DAVANGERE_CENTER);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [aiResult, setAiResult] = useState(null);

  // My complaints list
  const [reports, setReports] = useState([]);
  const [loadingReports, setLoadingReports] = useState(true);

  async function fetchMyComplaints() {
    if (!token) return;
    setLoadingReports(true);
    try {
      const data = await apiFetch('/api/complaints/my', { token });
      setReports(data.reports || []);
    } catch (err) {
      console.error('Failed to load my complaints:', err);
    } finally {
      setLoadingReports(false);
    }
  }

  useEffect(() => {
    fetchMyComplaints();
  }, [token]);

  async function handlePhotoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubmitError('');
    const compressed = await compressImageFile(file);
    setPhotoFile(compressed);
    setPhotoPreview(URL.createObjectURL(compressed));
  }

  function handleUseGPS() {
    if (!navigator.geolocation) {
      setSubmitError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosition([pos.coords.latitude, pos.coords.longitude]);
      },
      () => {
        setSubmitError('Unable to fetch GPS location. Please click on the map to place a pin.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  async function handleSubmitComplaint(e) {
    e.preventDefault();
    setSubmitError('');
    setAiResult(null);

    if (!photoFile) {
      setSubmitError('Please upload a photo of the civic issue.');
      return;
    }
    if (!description.trim()) {
      setSubmitError('Please enter a description of the issue.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('photo', photoFile);
      formData.append('description', description.trim());
      formData.append('latitude', String(position[0]));
      formData.append('longitude', String(position[1]));
      formData.append('area_name', areaName.trim() || 'Davangere');

      const data = await apiFetch('/api/complaints', {
        method: 'POST',
        token,
        body: formData,
      });

      setAiResult(data);
      setDescription('');
      setAreaName('');
      setPhotoFile(null);
      setPhotoPreview('');
      await fetchMyComplaints();
    } catch (err) {
      setSubmitError(err.message || 'Failed to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredReports = useMemo(() => {
    if (!searchQuery.trim()) return reports;
    const q = searchQuery.toLowerCase();
    return reports.filter(
      (r) =>
        r.description?.toLowerCase().includes(q) ||
        r.cluster?.ticket_code?.toLowerCase().includes(q) ||
        r.cluster?.category?.toLowerCase().includes(q) ||
        r.cluster?.area_name?.toLowerCase().includes(q)
    );
  }, [reports, searchQuery]);

  return (
    <ShellLayout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#e3f5f8] via-[#d7eff4] to-[#c4e7ef] border border-teal-200/70 p-6 lg:p-7 mb-6">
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

      {/* Report Complaint + Map Picker Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 mb-6">
        {/* Left: Report Form */}
        <section className="xl:col-span-6 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#0f7686]" />
                Report a Civic Complaint
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Upload a photo &amp; description — Gemini AI classifies and prioritizes it
                automatically.
              </p>
            </div>
          </div>

          {submitError && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <form onSubmit={handleSubmitComplaint} className="space-y-4">
            {/* Photo Upload */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Complaint Photo (Auto-compressed)
              </label>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 hover:border-[#0f7686] rounded-xl p-4 cursor-pointer bg-slate-50/60 transition">
                {photoPreview ? (
                  <img
                    src={photoPreview}
                    alt="Complaint preview"
                    className="max-h-44 rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center text-slate-500 py-3">
                    <Camera className="w-7 h-7 text-[#0f7686] mb-1.5" />
                    <span className="text-xs font-medium">Click to upload or capture photo</span>
                    <span className="text-[11px] text-slate-400 mt-0.5">
                      JPG, PNG supported (compressed before upload)
                    </span>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
            </div>

            {/* Area Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Area / Landmark
              </label>
              <input
                type="text"
                value={areaName}
                onChange={(e) => setAreaName(e.target.value)}
                placeholder="e.g., MG Road, Near Bapuji Hospital"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f7686]/30 focus:border-[#0f7686]"
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Issue Description
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the pothole, garbage pile, broken streetlight, or water leak..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f7686]/30 focus:border-[#0f7686]"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 bg-slate-50 rounded-xl px-3.5 py-2 border border-slate-200/70">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#0f7686]" />
                Pin: {position[0].toFixed(5)}, {position[1].toFixed(5)}
              </span>
              <button
                type="button"
                onClick={handleUseGPS}
                className="inline-flex items-center gap-1 font-semibold text-[#0f7686] hover:underline"
              >
                <Compass className="w-3.5 h-3.5" />
                Use My GPS
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-[#0f7686] hover:bg-[#0d6472] text-white text-sm font-semibold transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing with Gemini AI...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Submit Complaint</span>
                </>
              )}
            </button>
          </form>
        </section>

        {/* Right: Interactive Map Picker + Live AI Result */}
        <section className="xl:col-span-6 flex flex-col gap-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#0f7686]" />
                Pin Complaint Location — Davangere
              </h3>
              <span className="text-xs text-slate-500">Click map to move pin</span>
            </div>
            <div className="h-64 xl:h-72 rounded-xl overflow-hidden border border-slate-200">
              <MapContainer
                center={DAVANGERE_CENTER}
                zoom={13}
                className="h-full w-full"
              >
                <TileLayer
                  attribution="&copy; OpenStreetMap contributors"
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <LocationPicker position={position} onChange={setPosition} />
                <RecenterMap position={position} />
              </MapContainer>
            </div>
          </div>

          {/* Live Gemini AI Result Card */}
          {aiResult && (
            <div className="bg-white rounded-2xl border-2 border-[#0f7686]/30 shadow-sm p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-[#0f7686] font-bold text-sm">
                  <Sparkles className="w-4 h-4" />
                  <span>Gemini AI Classification Result</span>
                </div>
                <span className="text-xs font-mono font-semibold bg-slate-100 px-2.5 py-1 rounded-lg text-slate-700">
                  #{aiResult.cluster.ticket_code}
                </span>
              </div>

              <p className="text-sm text-slate-700 font-medium mb-3">
                {aiResult.analysis.ai_summary}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200/70">
                  <div className="text-slate-400">Category</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {aiResult.analysis.category}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200/70">
                  <div className="text-slate-400">Department</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {aiResult.analysis.department}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200/70">
                  <div className="text-slate-400">Severity</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {aiResult.analysis.severity} ({aiResult.analysis.severity_score}/10)
                  </div>
                </div>
                <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200/70">
                  <div className="text-slate-400">Priority Score</div>
                  <div className="font-bold text-[#0f7686] mt-0.5">
                    {aiResult.cluster.priority_score} ({aiResult.cluster.urgency_tier})
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* My Complaints List */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-800">My Complaints</h3>
          <span className="text-xs font-medium text-slate-500">
            {filteredReports.length} {filteredReports.length === 1 ? 'report' : 'reports'}
          </span>
        </div>

        {loadingReports ? (
          <div className="py-10 flex items-center justify-center text-sm text-slate-500 gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#0f7686]" />
            Loading your complaints...
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            No complaints submitted yet. Use the form above to report your first civic issue.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredReports.map((item) => {
              const cluster = item.cluster;
              return (
                <div
                  key={item.id}
                  className="flex gap-4 p-4 rounded-xl border border-slate-200/80 hover:border-[#0f7686]/40 transition bg-slate-50/40"
                >
                  <img
                    src={item.photo_url}
                    alt="Complaint"
                    className="w-20 h-20 rounded-xl object-cover shrink-0 border border-slate-200"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-semibold text-slate-600">
                        #{cluster?.ticket_code}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                          URGENCY_BADGE[cluster?.urgency_tier] || URGENCY_BADGE.Medium
                        }`}
                      >
                        {cluster?.urgency_tier} • Score {cluster?.priority_score}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-800 mt-1 truncate">
                      {cluster?.category} — {cluster?.area_name}
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                      {cluster?.ai_summary || item.description}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1 font-medium text-[#0f7686]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {cluster?.status}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(item.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </ShellLayout>
  );
}
