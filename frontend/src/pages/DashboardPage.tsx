import { BarChart3, CheckCircle2, Clock, Flame, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { NagpurMap } from "../components/NagpurMap";
import { fetchClusterHeatmap, fetchDashboardStats } from "../lib/api";
import type { HeatmapResponse } from "../types";

export function DashboardPage() {
  const [data, setData] = useState<HeatmapResponse | null>(null);
  const [stats, setStats] = useState({
    avg_rescue_mins: 38,
    downtime_saved_hrs: 142,
    estimated_savings_lakhs: 14.2,
    successful_rescues: 48,
    active_providers: 6,
  });

  useEffect(() => {
    fetchClusterHeatmap().then(setData);
    fetchDashboardStats().then(setStats);
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 lg:pb-12 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0F172A]">Cluster Impact &amp; Heatmap</h1>
        <p className="text-sm text-slate-500">
          Real-time savings and Micro Dark Store intelligence for Hingna MIDC &amp; MIHAN.
        </p>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Avg. Rescue Time", val: `${stats.avg_rescue_mins} mins`, sub: "vs 36 hrs traditional", icon: Clock, bg: "bg-orange-50 text-[#F97316]" },
          { label: "Total Downtime Saved", val: `${stats.downtime_saved_hrs} hrs`, sub: `Across ${stats.active_providers} units`, icon: Flame, bg: "bg-blue-50 text-[#2563EB]" },
          { label: "Estimated Savings", val: `₹${stats.estimated_savings_lakhs}L`, sub: "Production protected", icon: TrendingUp, bg: "bg-emerald-50 text-[#10B981]" },
          { label: "Successful Rescues", val: `${stats.successful_rescues}`, sub: "98% gate-pass SLA", icon: CheckCircle2, bg: "bg-slate-100 text-[#0F172A]" },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-2">
              <div className={`w-9 h-9 rounded-xl ${kpi.bg} flex items-center justify-center`}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">{kpi.val}</div>
              <div className="text-xs font-semibold text-slate-700">{kpi.label}</div>
              <div className="text-[11px] text-slate-400">{kpi.sub}</div>
            </div>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Top Failing Parts */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#F97316]" />
              <h2 className="text-sm font-bold text-[#0F172A]">
                Top Failing Parts (Micro Dark Store Intelligence)
              </h2>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {(data?.top_failing_parts || []).map((part) => (
              <div key={part.part_code} className="px-5 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#0F172A]">{part.part_name}</div>
                  <div className="text-xs text-slate-500">
                    <span className="font-mono font-semibold text-[#2563EB]">{part.part_code}</span> ·{" "}
                    {part.cluster} · <span className="font-semibold">{part.request_count} requests</span>
                  </div>
                </div>
                {part.recommend_micro_hub ? (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold whitespace-nowrap">
                    Stock in Micro-Hub
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold whitespace-nowrap">
                    On-Demand Peer
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Heatmap */}
        <div className="lg:col-span-5">
          <NagpurMap
            title="Hingna MIDC & MIHAN Demand Heatmap"
            subtitle="Live breakdown hotspots"
            heightClass="h-72"
          />
        </div>
      </div>
    </div>
  );
}
