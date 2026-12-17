import {
  ArrowRight,
  ArrowLeftRight,
  BarChart3,
  Camera,
  CheckCircle2,
  Clock,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Truck,
  Upload,
  Zap,
} from "lucide-react";
import { NagpurMap } from "../components/NagpurMap";
import type { PageId } from "../types";

interface HomePageProps {
  onNavigate: (page: PageId) => void;
  onLoadDemoSos: () => void;
}

export function HomePage({ onNavigate, onLoadDemoSos }: HomePageProps) {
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
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1 text-xs font-medium text-slate-500">
            <button
              onClick={onLoadDemoSos}
              className="inline-flex items-center gap-1.5 text-[#2563EB] hover:underline font-semibold"
            >
              <Play className="w-3.5 h-3.5" />
              Load Demo Scenario
            </button>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-slate-400" />
              Built for India's manufacturing clusters.
            </span>
          </div>
        </div>

        {/* Right: Field Match 01 Card */}
        <div className="lg:col-span-5">
          <div className="bg-white bg-grid-blueprint rounded-2xl border border-slate-200 p-5 shadow-md space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono font-bold tracking-wider text-slate-500">
                FIELD MATCH / 01
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Stock located
              </span>
            </div>

            {/* Bearing SVG Blueprint Visual */}
            <div className="bg-slate-50/90 rounded-xl border border-slate-200 p-6 flex items-center justify-center">
              <svg viewBox="0 0 180 140" className="w-40 h-32">
                <circle cx="90" cy="70" r="54" fill="#CBD5E1" stroke="#334155" strokeWidth="3" />
                <circle cx="90" cy="70" r="42" fill="#475569" stroke="#1E293B" strokeWidth="2" />
                <circle cx="90" cy="70" r="24" fill="#E2E8F0" stroke="#334155" strokeWidth="2.5" />
                <circle cx="90" cy="70" r="14" fill="#F8FAFC" stroke="#64748B" strokeWidth="2" />
                {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
                  const rad = (deg * Math.PI) / 180;
                  const bx = 90 + Math.cos(rad) * 33;
                  const by = 70 + Math.sin(rad) * 33;
                  return <circle key={deg} cx={bx} cy={by} r="6.5" fill="#94A3B8" stroke="#1E293B" strokeWidth="1.5" />;
                })}
                <text x="128" y="24" fontSize="9" fontFamily="monospace" fill="#64748B">Ø 52</text>
                <text x="132" y="128" fontSize="9" fontFamily="monospace" fill="#64748B">6205-2RS</text>
              </svg>
            </div>

            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-bold text-[#0F172A]">Deep Groove Ball Bearing</h3>
                <p className="text-xs font-mono text-slate-500 mt-0.5">SKF · 6205-2RS</p>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Exact match
              </span>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium">
                <Clock className="w-3.5 h-3.5" /> Matched in 2 mins
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-50 text-[#F97316] font-semibold border border-orange-200">
                <Zap className="w-3 h-3 fill-[#F97316]" /> 45-min delivery
              </span>
            </div>

            <div className="grid grid-cols-3 text-center pt-2 border-t border-slate-100 text-[11px] font-semibold text-slate-600">
              <span>Breakdown &gt;</span>
              <span>Match found &gt;</span>
              <span className="text-[#0F172A]">Line restart</span>
            </div>
          </div>
        </div>
      </section>

      {/* Cluster Pulse */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold tracking-wider uppercase text-slate-500">
            Cluster Pulse
          </span>
          <span className="text-xs text-slate-400">● Demo live data</span>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl font-extrabold text-[#0F172A]">18</div>
              <div className="text-xs text-slate-500 font-medium">Active factories &amp; dealers</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-orange-50 text-[#F97316] flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl font-extrabold text-[#0F172A]">38 mins</div>
              <div className="text-xs text-slate-500 font-medium">Average rescue time</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-[#10B981] flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl font-extrabold text-[#0F172A]">₹14.2L</div>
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
            {
              step: "01",
              title: "Snap the broken part",
              desc: "Use a photo, voice note or part code.",
              icon: Camera,
            },
            {
              step: "02",
              title: "Buy or borrow-replace",
              desc: "Match privately with nearby providers.",
              icon: ArrowLeftRight,
            },
            {
              step: "03",
              title: "45-min Gate-Pass delivery",
              desc: "Verify the part and track your runner.",
              icon: Truck,
            },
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
          <NagpurMap />
        </div>

        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white rounded-2xl border border-orange-200 p-6 shadow-sm space-y-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-50 text-[#F97316] text-xs font-semibold">
              ● 05 active SOS · 128 nearby matches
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
                <Lock className="w-4 h-4 text-[#2563EB]" /> Private inventory discovery
              </div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#F97316]" /> Cross-brand matching
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#10B981]" /> RDC &amp; Gate-Pass OTP ready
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
