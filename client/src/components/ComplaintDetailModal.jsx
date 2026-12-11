import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Save,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const URGENCY_BADGE = {
  High: 'bg-rose-100 text-rose-700 border-rose-200',
  Medium: 'bg-amber-100 text-amber-700 border-amber-200',
  Low: 'bg-emerald-100 text-emerald-700 border-emerald-200',
};

const STEPS = ['Submitted', 'Under Review', 'In Progress', 'Resolved'];

const DEPARTMENTS = [
  'Public Works / Roads',
  'Sanitation',
  'Water Supply',
  'Electrical',
  'Stormwater & Drainage',
];

export default function ComplaintDetailModal({ clusterId, onClose, onUpdated }) {
  const { user, token } = useAuth();
  const { showToast } = useToast();
  const isOfficial = user?.role === 'official';

  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Official action form state
  const [status, setStatus] = useState('Submitted');
  const [department, setDepartment] = useState('');
  const [etaDays, setEtaDays] = useState(2);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!clusterId || !token) return;
    let active = true;
    setLoading(true);
    setError('');

    apiFetch(`/api/complaints/${clusterId}`, { token })
      .then((res) => {
        if (!active) return;
        setComplaint(res.complaint);
        setStatus(res.complaint.status || 'Submitted');
        setDepartment(res.complaint.department || DEPARTMENTS[0]);
        setEtaDays(res.complaint.estimated_resolution_days ?? 2);
        setNote('');
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load complaint details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [clusterId, token]);

  if (!clusterId) return null;

  const currentStepIdx = complaint ? STEPS.indexOf(complaint.status) : 0;

  async function handleSaveStatus(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch(`/api/complaints/${clusterId}/status`, {
        method: 'PATCH',
        token,
        body: {
          status,
          department,
          estimated_resolution_days: Number(etaDays),
          note,
        },
      });

      setComplaint((prev) => ({
        ...prev,
        ...res.complaint,
        citizen_reports: prev?.citizen_reports || [],
      }));
      setNote('');
      showToast(
        `Ticket #${res.complaint.ticket_code} updated to ${status}. ${
          res.notifiedCitizens || 0
        } citizen(s) notified.`,
        'success'
      );
      onUpdated?.(res.complaint);
    } catch (err) {
      showToast(err.message || 'Failed to update complaint status.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-xl border border-slate-200">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10">
          <div>
            <h3 className="text-base font-bold text-slate-800">
              {complaint ? `Complaint #${complaint.ticket_code}` : 'Complaint Details'}
            </h3>
            <p className="text-xs text-slate-500">Davangere Municipal Intelligence Record</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-[#0f7686]" />
              Loading complaint details...
            </div>
          ) : error ? (
            <div className="py-8 text-center text-sm text-rose-600">{error}</div>
          ) : complaint ? (
            <div className="space-y-5">
              {complaint.photo_url && (
                <img
                  src={complaint.photo_url}
                  alt={complaint.category}
                  className="w-full h-56 object-cover rounded-xl border border-slate-200"
                />
              )}

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                    URGENCY_BADGE[complaint.urgency_tier] || URGENCY_BADGE.Medium
                  }`}
                >
                  {complaint.urgency_tier} Priority • Score {complaint.priority_score}
                </span>
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-teal-50 text-[#0f7686] border border-teal-200">
                  {complaint.department}
                </span>
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                  {complaint.category}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  <Users className="w-3.5 h-3.5" />
                  {complaint.report_count}{' '}
                  {complaint.report_count === 1
                    ? 'Citizen Reported This Issue'
                    : 'Citizens Reported This Issue'}
                </span>
              </div>

              <div>
                <h4 className="text-sm font-bold text-slate-800">{complaint.area_name}</h4>
                <p className="text-sm text-slate-600 mt-1">{complaint.ai_summary}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                  <div className="text-slate-400">Severity</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {complaint.severity} ({complaint.severity_score}/10)
                  </div>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                  <div className="text-slate-400">Context</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {complaint.location_sensitivity}
                  </div>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                  <div className="text-slate-400">Reports</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {complaint.report_count} citizen(s)
                  </div>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                  <div className="text-slate-400">Est. Resolution</div>
                  <div className="font-semibold text-[#0f7686] mt-0.5">
                    {complaint.status === 'Resolved'
                      ? 'Completed'
                      : `${complaint.estimated_resolution_days} Days`}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500">
                <MapPin className="w-4 h-4 text-[#0f7686]" />
                <span>
                  Coordinates: {Number(complaint.latitude).toFixed(5)},{' '}
                  {Number(complaint.longitude).toFixed(5)}
                </span>
              </div>

              {/* Official Action & Resolution Panel */}
              {isOfficial && (
                <form
                  onSubmit={handleSaveStatus}
                  className="rounded-2xl bg-[#f3f7f9] border border-[#0f7686]/30 p-4 space-y-3"
                >
                  <h5 className="text-xs font-bold uppercase tracking-wider text-[#052c36]">
                    Official Action &amp; Resolution Panel
                  </h5>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Status</label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2"
                      >
                        {STEPS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Department
                      </label>
                      <select
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Est. Resolution (Days)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={etaDays}
                        onChange={(e) => setEtaDays(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2"
                      />
                    </div>
                  </div>

                  <div className="text-xs">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Resolution / Progress Note
                    </label>
                    <textarea
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="e.g., Crew dispatched to MG Road for asphalt patching..."
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#052c36] hover:bg-[#083844] text-white text-xs font-semibold transition disabled:opacity-60"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>Save &amp; Notify Citizens</span>
                  </button>
                </form>
              )}

              {/* Grouped Citizen Reports & Photos */}
              {complaint.citizen_reports?.length > 0 && (
                <div className="pt-2 border-t border-slate-200">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                    Grouped Citizen Reports ({complaint.citizen_reports.length})
                  </h5>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {complaint.citizen_reports.map((rep) => (
                      <div
                        key={rep.id}
                        className="flex gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
                      >
                        <img
                          src={rep.photo_url}
                          alt="Citizen submission"
                          className="w-16 h-16 rounded-lg object-cover shrink-0 border border-slate-200"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 truncate">
                            {rep.user_name || 'Citizen'}
                          </div>
                          <p className="text-slate-600 line-clamp-2 mt-0.5">{rep.description}</p>
                          <div className="text-[10px] text-slate-400 mt-1">
                            {new Date(rep.created_at).toLocaleString()}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Status Stepper */}
              <div className="pt-2 border-t border-slate-200">
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#0f7686]" />
                  Status Timeline
                </h5>
                <div className="space-y-3">
                  {STEPS.map((step, idx) => {
                    const historyMatch = complaint.status_history?.find((h) => h.status === step);
                    const done = idx <= currentStepIdx;
                    return (
                      <div key={step} className="flex items-start gap-3">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                            done ? 'bg-[#0f7686] text-white' : 'bg-slate-200 text-slate-400'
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
                          {historyMatch && (
                            <div className="text-[11px] text-slate-500">
                              {new Date(historyMatch.created_at).toLocaleString()} —{' '}
                              {historyMatch.note}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
