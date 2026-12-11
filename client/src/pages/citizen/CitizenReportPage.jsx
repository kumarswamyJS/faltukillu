import { useEffect, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import {
  AlertCircle,
  Camera,
  Compass,
  FileText,
  Loader2,
  MapPin,
  Send,
  Sparkles,
} from 'lucide-react';
import ShellLayout from '../../components/ShellLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';
import { compressImageFile } from '../../lib/imageCompression';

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
    if (position) map.setView(position, map.getZoom());
  }, [position, map]);
  return null;
}

export default function CitizenReportPage() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [description, setDescription] = useState('');
  const [areaName, setAreaName] = useState('');
  const [position, setPosition] = useState(DAVANGERE_CENTER);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [aiResult, setAiResult] = useState(null);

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
      (pos) => setPosition([pos.coords.latitude, pos.coords.longitude]),
      () => setSubmitError('Unable to fetch GPS location. Click on the map to place a pin.'),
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
      if (data.is_duplicate_merged) {
        showToast(
          `Linked to existing issue #${data.cluster.ticket_code} (Total Reports: ${data.cluster.report_count})!`,
          'info'
        );
      } else {
        showToast(`Complaint #${data.cluster.ticket_code} submitted successfully!`, 'success');
      }
      setDescription('');
      setAreaName('');
      setPhotoFile(null);
      setPhotoPreview('');
    } catch (err) {
      setSubmitError(err.message || 'Failed to submit complaint.');
      showToast(err.message || 'Failed to submit complaint.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ShellLayout>
      <div className="mb-5">
        <h2 className="text-xl font-bold text-slate-800">Report a Civic Complaint</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Upload a clear photo and pin the exact location — Gemini AI classifies severity and
          routes it automatically.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-6 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2 mb-4">
            <FileText className="w-5 h-5 text-[#0f7686]" />
            Complaint Details
          </h3>

          {submitError && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <form onSubmit={handleSubmitComplaint} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Complaint Photo (Auto-compressed)
              </label>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 hover:border-[#0f7686] rounded-xl p-4 cursor-pointer bg-slate-50/60 transition">
                {photoPreview ? (
                  <img
                    src={photoPreview}
                    alt="Complaint preview"
                    className="max-h-48 rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center text-slate-500 py-4">
                    <Camera className="w-7 h-7 text-[#0f7686] mb-1.5" />
                    <span className="text-xs font-medium">Click to upload or capture photo</span>
                    <span className="text-[11px] text-slate-400 mt-0.5">
                      JPG, PNG supported (compressed client-side)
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

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Issue Description
              </label>
              <textarea
                rows={4}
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

        <section className="xl:col-span-6 flex flex-col gap-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#0f7686]" />
                Pin Complaint Location — Davangere
              </h3>
              <span className="text-xs text-slate-500">Click map to move pin</span>
            </div>
            <div className="h-72 rounded-xl overflow-hidden border border-slate-200">
              <MapContainer center={DAVANGERE_CENTER} zoom={13} className="h-full w-full">
                <TileLayer
                  attribution="&copy; OpenStreetMap contributors"
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <LocationPicker position={position} onChange={setPosition} />
                <RecenterMap position={position} />
              </MapContainer>
            </div>
          </div>

          {aiResult && (
            <div className="bg-white rounded-2xl border-2 border-[#0f7686]/30 shadow-sm p-5">
              {aiResult.is_duplicate_merged && (
                <div className="mb-3 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 font-medium">
                  Linked to Existing Active Issue (
                  <strong className="font-mono">#{aiResult.cluster.ticket_code}</strong>) &mdash;
                  Your report increased community priority (Total Reports:{' '}
                  <strong>{aiResult.cluster.report_count}</strong>)!
                </div>
              )}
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
    </ShellLayout>
  );
}
