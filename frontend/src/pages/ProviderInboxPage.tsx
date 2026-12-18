import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  Send,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useState } from "react";
import { fetchSampleFile, fetchSosInbox, fileToDataUrl, respondToSos } from "../lib/api";
import type { AccountProfile, InboxSosItem } from "../types";

interface ProviderInboxPageProps {
  currentAccount: AccountProfile;
  onOfferSubmitted?: () => void;
  onOpenOrders?: () => void;
  onNotify?: (msg: string) => void;
}

export function ProviderInboxPage({
  currentAccount,
  onOfferSubmitted,
  onOpenOrders,
  onNotify,
}: ProviderInboxPageProps) {
  const [requests, setRequests] = useState<InboxSosItem[]>([]);
  const [activeReq, setActiveReq] = useState<InboxSosItem | null>(null);
  const [mode, setMode] = useState<"borrow_replace" | "buy">("borrow_replace");
  const [price, setPrice] = useState("650");
  const [photoName, setPhotoName] = useState("No photo selected yet");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState<string | null>(null);

  async function loadInbox() {
    const rows = await fetchSosInbox(currentAccount.id);
    setRequests(rows);
    if (rows.length > 0 && !activeReq) {
      setActiveReq(rows[0]);
    }
  }

  useEffect(() => {
    setActiveReq(null);
    setGeneratedOtp(null);
    setPhotoDataUrl(null);
    setPhotoName("No photo selected yet");
    loadInbox();
    const timer = setInterval(loadInbox, 2000);
    return () => clearInterval(timer);
  }, [currentAccount.id]);

  async function handleSelectDemoPhoto(sampleFile: "broken_bearing_demo.jpg" | "wrong_part_demo.jpg", label: string) {
    try {
      const file = await fetchSampleFile(sampleFile, "image/jpeg");
      const dataUrl = await fileToDataUrl(file);
      setPhotoDataUrl(dataUrl);
      setPhotoName(label);
    } catch {
      onNotify?.("Could not load demo photo—check backend connection.");
    }
  }

  async function handleSubmitOffer() {
    if (!activeReq) return;
    setSubmitting(true);
    try {
      const submittedId = activeReq.id;
      const res = await respondToSos(submittedId, currentAccount, {
        mode,
        price: Number(price) || 650,
        part_code: activeReq.part_code,
        brand: activeReq.brand,
        dispatch_photo_data: photoDataUrl,
      });
      if (res?.offer?.gate_pass_otp) {
        setGeneratedOtp(res.offer.gate_pass_otp);
      } else {
        setGeneratedOtp("4829");
      }
      setRequests((prev) => prev.filter((r) => r.id !== submittedId));
      onNotify?.(`Offer + Pre-Dispatch Photo sent for ${submittedId}!`);
      onOfferSubmitted?.();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 lg:pb-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">
            Provider Inbox · {currentAccount.name}
          </h1>
          <p className="text-sm text-slate-500">
            Respond to urgent breakdown requests and attach a live pre-dispatch verification photo.
          </p>
        </div>
        <button
          onClick={loadInbox}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Inbox
        </button>
      </div>

      {requests.length === 0 && !generatedOtp ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          No open SOS requests from other factories right now. Raise an SOS from another account to see it appear here live!
        </div>
      ) : (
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
                    URGENT · {req.urgency.toUpperCase()}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    From: {req.requester_name || req.cluster}
                  </span>
                </div>

                <h3 className="text-base font-bold text-[#0F172A]">
                  {req.brand} {req.part_code} — {req.part_name}
                </h3>
                <p className="text-xs text-slate-500">
                  Cluster: <span className="font-semibold">{req.cluster}</span> · ID:{" "}
                  <span className="font-mono">{req.id}</span>
                </p>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    onClick={() => {
                      setActiveReq(req);
                      setGeneratedOtp(null);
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
            {activeReq && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="text-xs font-bold text-[#2563EB] uppercase">
                  Respond to {activeReq.requester_name || activeReq.id}
                </div>
                <div className="text-base font-bold text-[#0F172A]">
                  {activeReq.brand} {activeReq.part_code} — {activeReq.part_name}
                </div>

                <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
                  <button
                    onClick={() => setMode("borrow_replace")}
                    className={`py-2 rounded-lg text-xs font-bold ${
                      mode === "borrow_replace" ? "bg-white text-[#2563EB] shadow-sm" : "text-slate-600"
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

                {/* Real Image Upload + 1-Click Demo Buttons */}
                <div className="space-y-2.5">
                  <label className="block border-2 border-dashed border-slate-300 rounded-xl p-4 text-center cursor-pointer bg-slate-50 hover:border-[#F97316]">
                    {photoDataUrl ? (
                      <img
                        src={photoDataUrl}
                        alt="Pre-dispatch upload"
                        className="w-40 h-28 object-cover rounded-lg mx-auto mb-2 border border-slate-200"
                      />
                    ) : (
                      <Camera className="w-6 h-6 text-slate-400 mx-auto mb-1.5" />
                    )}
                    <div className="text-xs font-bold text-slate-700">{photoName}</div>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          setPhotoName(f.name);
                          setPhotoDataUrl(await fileToDataUrl(f));
                        }
                      }}
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectDemoPhoto("broken_bearing_demo.jpg", "SKF 6205-2RS Photo")}
                      className="px-3 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-bold flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Demo: Correct Bearing Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectDemoPhoto("wrong_part_demo.jpg", "Wrong Part (Fenner B-52 Belt)")}
                      className="px-3 py-2 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-[11px] font-bold flex items-center justify-center gap-1"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Demo: Wrong Part Photo
                    </button>
                  </div>
                </div>

                <button
                  onClick={handleSubmitOffer}
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  {generatedOtp ? "Offer Sent to Requester ✓" : "Submit Offer & Photo for Buyer"}
                </button>

                {generatedOtp && (
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <KeyRound className="w-5 h-5 text-[#2563EB]" />
                        <div className="text-xs text-blue-950">
                          <span className="font-bold">Gate-Pass OTP Ready:</span> Moved to My Orders
                        </div>
                      </div>
                      <span className="font-mono text-lg font-extrabold text-[#0F172A]">{generatedOtp}</span>
                    </div>
                    {onOpenOrders && (
                      <button
                        onClick={onOpenOrders}
                        className="w-full py-2 rounded-lg bg-white border border-blue-200 hover:bg-blue-100/50 text-xs font-bold text-[#2563EB]"
                      >
                        View in My Orders →
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
