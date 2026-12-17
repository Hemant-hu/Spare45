import {
  CheckCircle2,
  Copy,
  FileText,
  Loader2,
  PackageCheck,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Truck,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { updateOrderInDb, verifyDispatchPhoto } from "../lib/api";
import type { ActiveOrder } from "../types";

interface DispatchPageProps {
  order: ActiveOrder;
  onUpdateOrder: (updated: ActiveOrder) => void;
  onBackToSos: () => void;
}

export function DispatchPage({ order, onUpdateOrder, onBackToSos }: DispatchPageProps) {
  const [verifying, setVerifying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [rejected, setRejected] = useState(false);

  async function runAiPhotoCheck() {
    setVerifying(true);
    try {
      const res = await verifyDispatchPhoto(order.match.part_code);
      await updateOrderInDb(order.orderId, {
        ai_verified: res.verified ? 1 : 0,
        ai_confidence: res.confidence,
        ai_reason: res.reason,
      });
      onUpdateOrder({ ...order, aiVerified: res });
    } finally {
      setVerifying(false);
    }
  }

  async function handleApprove() {
    await updateOrderInDb(order.orderId, { approved: 1 });
    onUpdateOrder({ ...order, approved: true, stage: 3 });
  }

  function handleCopyOtp() {
    navigator.clipboard?.writeText(order.gatePassOtp);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function handleConfirmDelivery() {
    await updateOrderInDb(order.orderId, { delivered: 1, eta_mins: 0 });
    onUpdateOrder({ ...order, delivered: true, stage: 4, etaRemaining: 0 });
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 lg:pb-12 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-xs font-bold text-[#2563EB] uppercase">
            Order #{order.orderId}
          </span>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">
            Verification, Gate-Pass &amp; Runner Tracking
          </h1>
          <p className="text-sm text-slate-500">
            {order.match.brand} {order.match.part_code} from {order.match.provider_label}
          </p>
        </div>
        <button
          onClick={onBackToSos}
          className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          ← Back to Matches
        </button>
      </div>

      {/* Stage 1: Pre-Dispatch Photo Verification */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#0F172A]">
            Stage 1 · Pre-Dispatch Photo Verification
          </h2>
          {order.approved && (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
              Approved ✓
            </span>
          )}
        </div>

        <div className="grid sm:grid-cols-12 gap-4 items-center">
          <div className="sm:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
            <svg viewBox="0 0 180 110" className="w-36 h-24 mx-auto">
              <circle cx="70" cy="55" r="38" fill="#CBD5E1" stroke="#334155" strokeWidth="2.5" />
              <circle cx="70" cy="55" r="18" fill="#F8FAFC" stroke="#475569" strokeWidth="2" />
              <rect x="118" y="25" width="46" height="58" rx="4" fill="#FFFFFF" stroke="#94A3B8" />
              <text x="123" y="46" fontSize="9" fontFamily="monospace" fontWeight="bold" fill="#0F172A">SKF</text>
              <text x="123" y="60" fontSize="8" fontFamily="monospace" fill="#F97316">{order.match.part_code}</text>
            </svg>
            <p className="text-[11px] text-slate-500 mt-1">Provider's live pre-dispatch photo</p>
          </div>

          <div className="sm:col-span-7 space-y-3">
            {order.aiVerified ? (
              <div
                className={`rounded-xl p-3 border text-xs ${
                  order.aiVerified.verified
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-red-50 border-red-200 text-red-800"
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold mb-1">
                  {order.aiVerified.verified ? (
                    <ShieldCheck className="w-4 h-4" />
                  ) : (
                    <ShieldAlert className="w-4 h-4" />
                  )}
                  AI Guardrail: {order.aiVerified.verified ? "Verified Match" : "Mismatch Warning"} (
                  {Math.round(order.aiVerified.confidence * 100)}% confidence)
                </div>
                <p>{order.aiVerified.reason}</p>
              </div>
            ) : (
              <button
                onClick={runAiPhotoCheck}
                disabled={verifying}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#2563EB] text-xs font-bold border border-blue-200"
              >
                {verifying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                Run AI Photo Guardrail Check
              </button>
            )}

            {!order.approved && !rejected && (
              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  onClick={handleApprove}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs sm:text-sm font-semibold transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve Part &amp; Dispatch
                </button>
                <button
                  onClick={() => setRejected(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs sm:text-sm font-semibold transition"
                >
                  <XCircle className="w-4 h-4" />
                  Reject / Wrong Part
                </button>
              </div>
            )}

            {rejected && (
              <div className="text-xs font-semibold text-red-600">
                Part rejected. Please pick another match from SOS results.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stage 2: Paperwork & Payment Mode */}
      <div className="bg-blue-50/70 rounded-2xl border border-blue-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-bold text-[#2563EB] uppercase">
            Stage 2 · Paperwork &amp; Escrow
          </div>
          {order.match.mode === "borrow_replace" ? (
            <>
              <div className="text-sm font-bold text-[#0F172A]">
                Borrow &amp; Auto-Replace Active — RDC #{order.rdcNumber}
              </div>
              <p className="text-xs text-slate-600">
                Returnable Delivery Challan generated. Brand-new replacement auto-ordered for Provider (ETA: 2 days).
              </p>
            </>
          ) : (
            <>
              <div className="text-sm font-bold text-[#0F172A]">
                Escrow Hold Active — ₹{order.match.price}
              </div>
              <p className="text-xs text-slate-600">
                Payment is held safely in escrow and released only when you confirm delivery.
              </p>
            </>
          )}
        </div>
        <button
          onClick={() => alert(`RDC #${order.rdcNumber} ready for print/PDF.`)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-blue-200 text-[#2563EB] text-xs font-bold hover:bg-blue-50 whitespace-nowrap"
        >
          <FileText className="w-3.5 h-3.5" />
          View / Download RDC
        </button>
      </div>

      {/* Stage 3: Gate-Pass OTP & Cluster Runner */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-slate-500 uppercase">
              Stage 3 · Security Gate-Pass OTP
            </span>
            <div className="text-3xl font-mono font-extrabold tracking-widest text-[#0F172A]">
              {order.gatePassOtp}
            </div>
            <button
              onClick={handleCopyOtp}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? "Copied!" : "Copy OTP for Security Gate"}
            </button>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
            <QrCode className="w-14 h-14 text-[#0F172A]" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Cluster Runner</span>
            <span className="text-xs font-bold text-[#F97316]">
              {order.delivered ? "Delivered ✓" : `${order.etaRemaining} mins remaining`}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-orange-50 text-[#F97316] flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-[#0F172A]">{order.runnerName}</div>
              <div className="text-xs text-slate-500">2-Wheeler MIDC Express · {order.match.distance_km} km</div>
            </div>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                order.delivered ? "w-full bg-[#10B981]" : order.approved ? "w-2/3 bg-[#F97316]" : "w-1/4 bg-slate-300"
              }`}
            />
          </div>
        </div>
      </div>

      {/* Stage 4: Confirm Delivery */}
      <div className="pt-1">
        {order.delivered ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <PackageCheck className="w-7 h-7 text-[#10B981]" />
              <div>
                <div className="font-bold text-emerald-900">
                  Part Received &amp; Escrow Released!
                </div>
                <div className="text-xs text-emerald-700">
                  Estimated downtime saved: ~35 hours (₹85,000+ protected).
                </div>
              </div>
            </div>
          </div>
        ) : (
          <button
            onClick={handleConfirmDelivery}
            className="w-full py-3.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white font-bold text-sm shadow-sm transition flex items-center justify-center gap-2"
          >
            <PackageCheck className="w-4 h-4" />
            Confirm Part Received &amp; Release Escrow
          </button>
        )}
      </div>
    </div>
  );
}
