import { Cpu, SlidersHorizontal } from 'lucide-react';
import ShellLayout from '../../components/ShellLayout';

export default function AdminSettingsPage() {
  return (
    <ShellLayout>
      <div className="mb-5">
        <h2 className="text-xl font-bold text-slate-800">System &amp; Priority Settings</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Deterministic AI priority scoring thresholds and Gemini model configuration.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#0f7686]" />
            Dynamic Priority Scoring Formula
          </h3>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700">
            Priority Score = (severity_score * 10) + sensitivity_bonus + (report_count * 5) +
            (pending_days * 3)
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-rose-50 border border-rose-200">
              <span className="font-semibold text-rose-700">High Priority Tier</span>
              <span className="font-mono text-rose-700">Score &gt;= 75</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-amber-50 border border-amber-200">
              <span className="font-semibold text-amber-700">Medium Priority Tier</span>
              <span className="font-mono text-amber-700">Score 40 – 74</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
              <span className="font-semibold text-emerald-700">Low Priority Tier</span>
              <span className="font-mono text-emerald-700">Score &lt; 40</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#0f7686]" />
            AI &amp; Location Sensitivity Weights
          </h3>

          <div className="space-y-2.5 text-xs text-slate-600">
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span>Active Gemini Model</span>
              <span className="font-mono font-semibold text-slate-800">
                gemini-3.5-flash-lite
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span>Near School / Hospital / College</span>
              <span className="font-semibold text-[#0f7686]">+15 pts</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span>Main Road / Highway / Commercial</span>
              <span className="font-semibold text-[#0f7686]">+10 pts</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span>Residential Area</span>
              <span className="font-semibold text-[#0f7686]">+5 pts</span>
            </div>
          </div>
        </div>
      </div>
    </ShellLayout>
  );
}
