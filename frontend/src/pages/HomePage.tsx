import {
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Camera,
  Clock,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Truck,
  Upload,
  Wrench,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Bearing3D } from "../components/Bearing3D";
import { NagpurMap } from "../components/NagpurMap";
import { fetchDashboardStats } from "../lib/api";
import type { AccountProfile, DashboardStats, PageId } from "../types";

interface HomePageProps {
  currentAccount: AccountProfile;
  onNavigate: (page: PageId) => void;
  onLoadDemoSos: () => void;
}

export function HomePage({ currentAccount, onNavigate, onLoadDemoSos }: HomePageProps) {
  const [stats, setStats] = useState<DashboardStats>({
    active_providers: 6,
    total_inventory_units: 33,
    indexed_skus: 6,
    successful_rescues: 48,
    open_sos_count: 1,
    avg_rescue_mins: 38,
    downtime_saved_hrs: 142,
    estimated_savings_lakhs: 14.2,
  });

  useEffect(() => {
    fetchDashboardStats().then(setStats);
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10 pb-24 lg:pb-12">
      {/* Hero Section */}
      <section className="grid lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-50 border border-orange-200 text-[#F97316] text-xs font-bold tracking-wide uppercase">
            <Zap className="w-3.5 h-3.5 fill-[#F97316]" />
            Industrial Rescue Network
          </span>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0F172A] leading-[1.12]">
            Machine stopped? <br />
            Get the exact spare part <br />
            in <span className="text-[#F97316]">45 minutes.</span>
          </h1>

          <p className="text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
            AI-matched from nearby factories and dealers in Hingna MIDC and MIHAN.
            Buy or borrow critical spares without losing a shift.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              onClick={() => onNavigate("sos")}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white font-semibold shadow-sm transition"
            >
              <Zap className="w-4 h-4 fill-white" />
              Raise Emergency SOS
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => onNavigate("upload")}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-blue-50 text-[#2563EB] font-semibold border border-blue-200 shadow-sm transition"
            >
              <Upload className="w-4 h-4" />
              Upload Messy Stock
            </button>

            <button
              onClick={() => onNavigate("storekeeper")}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-orange-50 text-[#0F172A] font-semibold border border-orange-200 shadow-sm transition"
            >
              <Wrench className="w-4 h-4 text-[#F97316]" />
              AI Storekeeper
              <span className="px-1.5 py-0.5 text-[10px] font-extrabold rounded-full bg-[#F97316] text-white uppercase">
                NEW
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1 text-xs font-medium text-slate-500">
            <button
              onClick={onLoadDemoSos}
              className="inline-flex items-center gap-1.5 text-[#2563EB] hover:underline font-semibold"
            >
              <Play className="w-3.5 h-3.5" />
              Load Demo Scenario
            </button>
          </div>
        </div>

        {/* Right: Clean 3D Bearing Only */}
        <div className="lg:col-span-5">
          <Bearing3D />
        </div>
      </section>

      {/* Live Cluster Pulse */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold tracking-wider uppercase text-slate-500">
            Live Cluster Pulse
          </span>
          <span className="text-xs text-emerald-700 font-semibold">● Live DB Stats</span>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl font-extrabold text-[#0F172A]">{stats.active_providers}</div>
              <div className="text-xs text-slate-500 font-medium">Active factories &amp; dealers</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-orange-50 text-[#F97316] flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl font-extrabold text-[#0F172A]">{stats.avg_rescue_mins} mins</div>
              <div className="text-xs text-slate-500 font-medium">Average rescue time</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-[#10B981] flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl font-extrabold text-[#0F172A]">₹{stats.estimated_savings_lakhs}L</div>
              <div className="text-xs text-slate-500 font-medium">Estimated downtime cost saved</div>
            </div>
          </div>
        </div>
      </section>

      {/* How Spare45 Works */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold tracking-wider uppercase text-slate-500">
            How Spare45 Works
          </span>
          <span className="text-xs font-mono text-slate-400">01 — 03</span>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {[
            { step: "01", title: "Snap the broken part", desc: "Use a photo, voice note or part code.", icon: Camera },
            { step: "02", title: "Buy or borrow-replace", desc: "Match privately with nearby providers.", icon: ArrowLeftRight },
            { step: "03", title: "45-min Gate-Pass delivery", desc: "Verify the part and track your runner.", icon: Truck },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                onClick={() => onNavigate("sos")}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 hover:border-orange-300 transition cursor-pointer shadow-sm"
              >
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-mono text-slate-400 font-bold">{item.step}</div>
                  <div className="text-sm font-bold text-[#0F172A]">{item.title}</div>
                  <div className="text-xs text-slate-500 truncate">{item.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Split: Map + Urgent CTA */}
      <section className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6">
          <NagpurMap
            center={[currentAccount.lat, currentAccount.lng]}
            requesterLabel={currentAccount.name}
            subtitle={`${currentAccount.cluster} · OpenStreetMap`}
          />
        </div>

        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white rounded-2xl border border-orange-200 p-6 shadow-sm space-y-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-50 text-[#F97316] text-xs font-semibold">
              ● {stats.open_sos_count} open SOS · {stats.total_inventory_units} spares ready
            </span>
            <h3 className="text-xl font-extrabold text-[#0F172A]">
              Machine down? Every minute matters.
            </h3>
            <button
              onClick={() => onNavigate("sos")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-sm font-semibold transition"
            >
              <Zap className="w-4 h-4 fill-white" />
              Start emergency rescue
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h4 className="text-sm font-bold text-[#0F172A] mb-3">Built for critical operations</h4>
            <div className="grid sm:grid-cols-2 gap-3 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#2563EB]" /> Blind Private Index discovery
              </div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#F97316]" /> Cross-brand spec equivalence
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#10B981]" /> Rule 55 RDC &amp; Gate-Pass OTP
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-slate-700" /> 45-min MIDC runner fleet
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
