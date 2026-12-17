import { Factory, MapPin, Minus, Plus } from "lucide-react";
import { useState } from "react";
import type { MatchResultItem } from "../types";

interface NagpurMapProps {
  matches?: MatchResultItem[];
  title?: string;
  subtitle?: string;
  heightClass?: string;
}

export function NagpurMap({
  matches = [],
  title = "Cluster activity map",
  subtitle = "Hingna MIDC, Nagpur · Live Cluster",
  heightClass = "h-64",
}: NagpurMapProps) {
  const [zoom, setZoom] = useState(1);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-[#0F172A]">{title}</h3>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <span className="text-[11px] font-mono font-semibold text-[#2563EB] bg-blue-50 px-2.5 py-1 rounded-md border border-blue-100">
          NAGPUR MIDC
        </span>
      </div>

      <div className={`relative ${heightClass} bg-[#EFF4F9] overflow-hidden select-none`}>
        {/* Stylized Nagpur Road Grid */}
        <svg
          viewBox="0 0 500 260"
          className="w-full h-full transition-transform duration-300"
          style={{ transform: `scale(${zoom})` }}
        >
          <rect width="500" height="260" fill="#EDF2F7" />
          {/* Secondary streets */}
          <path d="M0 60 L500 85 M0 150 L500 130 M90 0 L130 260 M280 0 L240 260 M410 0 L390 260" stroke="#FFFFFF" strokeWidth="5" fill="none" />
          {/* Main Hingna Road & Outer Ring */}
          <path d="M0 190 Q 220 150 500 95" stroke="#FFFFFF" strokeWidth="10" fill="none" />
          <path d="M40 250 Q 190 120 350 15" stroke="#FFFFFF" strokeWidth="8" fill="none" />

          {/* Route lines from requester (155,155) to providers */}
          {matches.slice(0, 3).map((m, idx) => {
            const targets = [
              { x: 295, y: 78 },
              { x: 350, y: 175 },
              { x: 190, y: 55 },
            ];
            const t = targets[idx] || targets[0];
            return (
              <line
                key={m.provider_id}
                x1="155"
                y1="155"
                x2={t.x}
                y2={t.y}
                stroke="#2563EB"
                strokeWidth="2.5"
                strokeDasharray="6 4"
              />
            );
          })}

          {/* Zone Labels */}
          <text x="58" y="88" fontSize="11" fontWeight="700" fill="#64748B">
            Hingna MIDC
          </text>
          <text x="335" y="232" fontSize="11" fontWeight="700" fill="#64748B">
            MIHAN SEZ
          </text>
        </svg>

        {/* Requester Pin (Orange Pulsing) */}
        <div className="absolute left-[29%] top-[56%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
          <div className="relative">
            <span className="animate-ping absolute inline-flex h-8 w-8 rounded-full bg-[#F97316]/40" />
            <div className="relative w-8 h-8 rounded-full bg-[#F97316] border-2 border-white shadow-md flex items-center justify-center text-white">
              <Factory className="w-4 h-4" />
            </div>
          </div>
          <span className="mt-1 px-1.5 py-0.5 rounded bg-slate-900/80 text-white text-[10px] font-semibold">
            Your Factory
          </span>
        </div>

        {/* Provider Pins */}
        <div className="absolute left-[59%] top-[28%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
          <div className="w-7 h-7 rounded-full bg-[#2563EB] border-2 border-white shadow flex items-center justify-center text-white">
            <MapPin className="w-3.5 h-3.5" />
          </div>
          <span className="mt-0.5 px-1.5 py-0.5 rounded bg-white/90 text-[#2563EB] border border-blue-200 text-[10px] font-bold shadow-sm">
            {matches[0] ? `${matches[0].distance_km} km` : "MIDC Unit #04"}
          </span>
        </div>

        <div className="absolute left-[70%] top-[67%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
          <div className="w-7 h-7 rounded-full bg-[#10B981] border-2 border-white shadow flex items-center justify-center text-white">
            <MapPin className="w-3.5 h-3.5" />
          </div>
          <span className="mt-0.5 px-1.5 py-0.5 rounded bg-white/90 text-emerald-700 border border-emerald-200 text-[10px] font-bold shadow-sm">
            {matches[1] ? `${matches[1].distance_km} km` : "Bearing House"}
          </span>
        </div>

        {/* Zoom Controls */}
        <div className="absolute right-3 bottom-3 flex flex-col bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <button
            onClick={() => setZoom((z) => Math.min(1.4, z + 0.15))}
            className="p-1.5 hover:bg-slate-50 border-b border-slate-100 text-slate-600"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(0.9, z - 0.15))}
            className="p-1.5 hover:bg-slate-50 text-slate-600"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
