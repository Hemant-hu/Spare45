import { BarChart3, CheckCircle2, Clock, Flame, Sparkles, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { NagpurMap } from "../components/NagpurMap";
import { fetchClusterHeatmap, fetchDashboardStats } from "../lib/api";
import type { DashboardStats, HeatmapResponse } from "../types";

export function DashboardPage() {
  const [data, setData] = useState<HeatmapResponse | null>(null);
  const [stats, setStats] = useState<DashboardStats>({
    avg_rescue_mins: 38,
    downtime_saved_hrs: 142,
    estimated_savings_lakhs: 14.2,
    successful_rescues: 48,
    active_providers: 6,
    total_inventory_units: 33,
    open_sos_count: 1,
  });
  const [restockPlan, setRestockPlan] = useState<string[] | null>(null);

  useEffect(() => {
    fetchClusterHeatmap().then(setData);
    fetchDashboardStats().then(setStats);
  }, []);

  const maxCount = Math.max(
    ...(data?.top_failing_parts.map((p) => p.request_count) || [14]),
    1
  );

  function generateRestockPlan() {
    if (!data) return;
    const hubs = data.top_failing_parts
      .filter((p) => p.recommend_micro_hub)
      .map(
        (p) =>
          `Stock 15 units of ${p.part_code} (${p.part_name}) at ${p.cluster} Micro Dark Store — covers ${p.request_count} recent breakdowns.`
      );
    setRestockPlan(hubs.length > 0 ? hubs : ["Cluster inventory healthy across all zones."]);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 lg:pb-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">Cluster Impact &amp; Heatmap</h1>
          <p className="text-sm text-slate-500">
            Live savings and Micro Dark Store intelligence for Hingna MIDC &amp; MIHAN.
          </p>
        </div>

        <button
          onClick={generateRestockPlan}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold shadow-sm"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#F97316]" />
          Generate Micro-Hub Restock Plan
        </button>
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

      {restockPlan && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-extrabold text-[#2563EB] uppercase">
            AI Micro Dark Store Restock Plan (15-Min Delivery Hub)
          </div>
          <ul className="space-y-1 text-xs text-blue-950 list-disc pl-5">
            {restockPlan.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Top Failing Parts with Visual Frequency Bars */}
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
            {(data?.top_failing_parts || []).map((part) => {
              const pct = Math.round((part.request_count / maxCount) * 100);
              return (
                <div key={part.part_code} className="px-5 py-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-3">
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
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        part.recommend_micro_hub ? "bg-[#F97316]" : "bg-[#2563EB]"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Heatmap */}
        <div className="lg:col-span-5">
          <NagpurMap
            hotspots={data?.hotspots || []}
            title="Hingna MIDC & MIHAN Demand Heatmap"
            subtitle="Live breakdown hotspot zones"
            heightClass="h-80"
          />
        </div>
      </div>
    </div>
  );
}
