import { AlertTriangle, Camera, CheckCircle2, KeyRound, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { fetchSosInbox } from "../lib/api";

interface IncomingSos {
  id: string;
  part: string;
  distance: string;
  cluster: string;
  urgency: string;
  payout: string;
}

const INITIAL_REQUESTS: IncomingSos[] = [
  {
    id: "sos-101",
    part: "SKF 6205-2RS Deep Groove Bearing",
    distance: "1.4 km away",
    cluster: "Hingna MIDC",
    urgency: "Line Stopped",
    payout: "₹650 or Auto-Replace + ₹100 credit",
  },
];

export function ProviderInboxPage() {
  const [requests, setRequests] = useState<IncomingSos[]>(INITIAL_REQUESTS);
  const [activeReq, setActiveReq] = useState<IncomingSos | null>(INITIAL_REQUESTS[0]);
  const [mode, setMode] = useState<"borrow" | "buy">("borrow");
  const [price, setPrice] = useState("650");
  const [photoName, setPhotoName] = useState("live_bearing_photo.jpg");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    fetchSosInbox().then((rows) => {
      if (rows.length > 0) {
        const mapped: IncomingSos[] = rows.map((r, i) => ({
          id: r.id,
          part: `${r.brand} ${r.part_code} ${r.part_name}`,
          distance: `${(1.4 + i * 0.9).toFixed(1)} km away`,
          cluster: r.cluster,
          urgency: r.urgency.toUpperCase(),
          payout: "₹650 or Auto-Replace + ₹100 credit",
        }));
        setRequests(mapped);
        setActiveReq(mapped[0]);
      }
    });
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 lg:pb-12">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-[#0F172A]">Provider Inbox &amp; Pull Broadcast</h1>
        <p className="text-sm text-slate-500">
          Respond to urgent nearby breakdowns in 1 tap and upload a live photo before pickup.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Incoming Urgent SOS */}
        <div className="lg:col-span-6 space-y-4">
          {requests.map((req) => (
            <div
              key={req.id}
              className={`bg-white rounded-2xl border p-5 shadow-sm space-y-3 transition ${
                activeReq?.id === req.id ? "border-[#F97316] ring-1 ring-orange-200" : "border-slate-200"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-50 text-[#F97316] text-xs font-bold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  URGENT · {req.urgency}
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  {req.distance} ({req.cluster})
                </span>
              </div>

              <h3 className="text-base font-bold text-[#0F172A]">{req.part}</h3>
              <p className="text-xs text-slate-600">
                Payout / Lending Fee: <span className="font-semibold text-[#0F172A]">{req.payout}</span>
              </p>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  onClick={() => {
                    setActiveReq(req);
                    setSubmitted(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-bold"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Yes, I Have This
                </button>
                <button
                  onClick={() => setRequests((prev) => prev.filter((r) => r.id !== req.id))}
                  className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600"
                >
                  Ignore
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Right: Active Handover Panel */}
        <div className="lg:col-span-6 space-y-4">
          {activeReq ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="text-xs font-bold text-[#2563EB] uppercase">Active Handover Panel</div>
              <div className="text-base font-bold text-[#0F172A]">{activeReq.part}</div>

              <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
                <button
                  onClick={() => setMode("borrow")}
                  className={`py-2 rounded-lg text-xs font-bold ${
                    mode === "borrow" ? "bg-white text-[#2563EB] shadow-sm" : "text-slate-600"
                  }`}
                >
                  Borrow &amp; Auto-Replace
                </button>
                <button
                  onClick={() => setMode("buy")}
                  className={`py-2 rounded-lg text-xs font-bold ${
                    mode === "buy" ? "bg-white text-[#10B981] shadow-sm" : "text-slate-600"
                  }`}
                >
                  Buy Now
                </button>
              </div>

              {mode === "buy" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Price (₹)</label>
                  <input
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                  />
                </div>
              )}

              <label className="block border-2 border-dashed border-slate-300 rounded-xl p-5 text-center cursor-pointer bg-slate-50 hover:border-[#F97316]">
                <Camera className="w-6 h-6 text-slate-400 mx-auto mb-1.5" />
                <div className="text-xs font-bold text-slate-700">
                  Upload Live Part Photo ({photoName})
                </div>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setPhotoName(e.target.files?.[0]?.name || photoName)}
                />
              </label>

              <button
                onClick={() => setSubmitted(true)}
                className="w-full py-3 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-sm font-bold flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                {submitted ? "Submitted for Buyer Approval ✓" : "Submit for Buyer Approval"}
              </button>

              {submitted && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <KeyRound className="w-5 h-5 text-[#2563EB]" />
                    <div className="text-xs text-blue-950">
                      <span className="font-bold">Gate-Pass OTP Ready:</span> Hand part to security gate
                    </div>
                  </div>
                  <span className="font-mono text-lg font-extrabold text-[#0F172A]">4829</span>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
