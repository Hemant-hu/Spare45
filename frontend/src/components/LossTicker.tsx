import { Flame, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

interface LossTickerProps {
  rescued?: boolean;
  etaMins?: number;
  ratePerMin?: number;
}

export function LossTicker({ rescued = false, etaMins = 28, ratePerMin = 420 }: LossTickerProps) {
  const [elapsedSec, setElapsedSec] = useState(14);

  useEffect(() => {
    if (rescued) return;
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [rescued]);

  const currentLoss = Math.round((elapsedSec / 60) * ratePerMin);
  // Traditional 36-hour OEM delay = 2,160 mins; Spare45 rescues in etaMins
  const savedInr = Math.round((2160 - etaMins) * (ratePerMin * 0.12));

  if (rescued) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-[#10B981] shrink-0" />
          <div className="text-xs">
            <span className="font-extrabold text-emerald-900">Production Line Protected:</span>{" "}
            <span className="text-emerald-800">
              Rescued in {etaMins} mins vs 36-hr OEM wait
            </span>
          </div>
        </div>
        <span className="font-mono text-sm font-extrabold text-emerald-700 whitespace-nowrap">
          ₹{savedInr.toLocaleString("en-IN")} Saved
        </span>
      </div>
    );
  }

  return (
    <div className="bg-red-50/90 border border-red-200 rounded-2xl p-3.5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <Flame className="w-5 h-5 text-red-600 animate-pulse shrink-0" />
        <div className="text-xs">
          <span className="font-extrabold text-red-900">Line-Down Loss Ticker:</span>{" "}
          <span className="text-red-700">₹{ratePerMin}/min factory idle cost</span>
        </div>
      </div>
      <span className="font-mono text-sm font-extrabold text-red-700 whitespace-nowrap">
        -₹{currentLoss.toLocaleString("en-IN")} ({elapsedSec}s)
      </span>
    </div>
  );
}
