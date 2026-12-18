import {
  CheckCircle2,
  Copy,
  FileText,
  KeyRound,
  Loader2,
  PackageCheck,
  ShieldAlert,
  ShieldCheck,
  Truck,
  XCircle,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { LossTicker } from "../components/LossTicker";
import { NagpurMap } from "../components/NagpurMap";
import { RdcModal } from "../components/RdcModal";
import {
  dataUrlToFile,
  fetchOrderById,
  fetchSampleFile,
  fileToDataUrl,
  gateCheckOrder,
  updateOrderInDb,
  verifyDispatchPhoto,
} from "../lib/api";
import type { ActiveOrder } from "../types";

interface DispatchPageProps {
  order: ActiveOrder;
  onUpdateOrder: (updated: ActiveOrder) => void;
  onBackToSos: () => void;
  onNotify?: (msg: string) => void;
}

export function DispatchPage({ order, onUpdateOrder, onBackToSos, onNotify }: DispatchPageProps) {
  const [verifying, setVerifying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [rdcOpen, setRdcOpen] = useState(false);
  const [guardOtpInput, setGuardOtpInput] = useState("");
  const [guardError, setGuardError] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(order.dispatchPhotoData || null);

  // Show only the provider's actual uploaded photo (leave blank if none uploaded)
  useEffect(() => {
    setPhotoUrl(order.dispatchPhotoData || null);
  }, [order.orderId, order.dispatchPhotoData]);

  // Poll backend for a newly attached provider photo if none was uploaded yet
  useEffect(() => {
    if (photoUrl || order.delivered) return;
    const timer = setInterval(async () => {
      const live = await fetchOrderById(order.orderId);
      if (live?.dispatch_photo_data) {
        setPhotoUrl(live.dispatch_photo_data);
        onUpdateOrder({ ...order, dispatchPhotoData: live.dispatch_photo_data });
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [order.orderId, photoUrl, order.delivered]);

  // Ticking live ETA countdown when approved and not yet delivered
  useEffect(() => {
    if (!order.approved || order.delivered || order.etaRemaining <= 1) return;
    const timer = setInterval(() => {
      onUpdateOrder({ ...order, etaRemaining: Math.max(1, order.etaRemaining - 1) });
    }, 15000);
    return () => clearInterval(timer);
  }, [order.approved, order.delivered, order.etaRemaining]);

  async function runAiPhotoCheck(overrideSample?: "broken_bearing_demo.jpg" | "wrong_part_demo.jpg") {
    setVerifying(true);
    setRejected(false);
    try {
      let fileToVerify: File | null = null;
      let latestPhotoData: string | null = photoUrl;
      if (overrideSample) {
        fileToVerify = await fetchSampleFile(overrideSample, "image/jpeg");
        latestPhotoData = await fileToDataUrl(fileToVerify);
        setPhotoUrl(latestPhotoData);
      } else if (photoUrl && photoUrl.startsWith("data:")) {
        fileToVerify = dataUrlToFile(photoUrl, "provider-dispatch.jpg");
      } else {
        onNotify?.("No photo uploaded by provider yet.");
        return;
      }

      const res = await verifyDispatchPhoto(order.match.part_code, fileToVerify);
      await updateOrderInDb(order.orderId, {
        ai_verified: res.verified ? 1 : 0,
        ai_confidence: res.confidence,
        ai_reason: res.reason,
      });
      onUpdateOrder({ ...order, aiVerified: res, dispatchPhotoData: latestPhotoData });
    } finally {
      setVerifying(false);
    }
  }

  async function handleApprove() {
    if (order.aiVerified && !order.aiVerified.verified) return;
    await updateOrderInDb(order.orderId, { approved: 1 });
    onUpdateOrder({ ...order, approved: true, stage: 3 });
    onNotify?.(`Order ${order.orderId} approved! Runner dispatched.`);
  }

  function handleCopyOtp() {
    navigator.clipboard?.writeText(order.gatePassOtp);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function handleGateCheck(action: "gate_out" | "gate_in") {
    setGuardError("");
    const res = await gateCheckOrder(order.orderId, action, guardOtpInput || order.gatePassOtp);
    if (!res.ok) {
      setGuardError(res.error || "Invalid OTP");
      return;
    }
    onUpdateOrder({
      ...order,
      gateOutAt: (res.order?.gate_out_at as string) || order.gateOutAt,
      gateInAt: (res.order?.gate_in_at as string) || order.gateInAt,
    });
    onNotify?.(action === "gate_out" ? "Gate-Out logged at Provider security!" : "Gate-In logged at Requester gate!");
  }

  async function handleConfirmDelivery() {
    await updateOrderInDb(order.orderId, { delivered: 1, eta_mins: 0 });
    onUpdateOrder({ ...order, delivered: true, stage: 4, etaRemaining: 0 });
    onNotify?.(`Order ${order.orderId} delivered! Inventory updated & Escrow released.`);
  }

  const qrPayload = JSON.stringify({
    orderId: order.orderId,
    otp: order.gatePassOtp,
    runner: order.runnerName,
    part: order.match.part_code,
  });

  const isBlocked = Boolean(order.aiVerified && !order.aiVerified.verified);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 lg:pb-12 space-y-5">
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

      {/* Live Financial Loss / Savings Ticker */}
      <LossTicker rescued={order.delivered || order.approved} etaMins={order.match.eta_mins} />

      {/* Stage 1: Real Pre-Dispatch Photo Verification */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#0F172A]">
            Stage 1 · Real Pre-Dispatch Photo Verification
          </h2>
          {order.approved && (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
              Approved ✓
            </span>
          )}
        </div>

        <div className="grid sm:grid-cols-12 gap-4 items-center">
          <div className="sm:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
            {photoUrl ? (
              <>
                <img
                  src={photoUrl}
                  alt="Pre-dispatch part"
                  className="w-full h-36 object-cover rounded-lg border border-slate-200"
                />
                <p className="text-[11px] text-slate-500 mt-1.5">Provider&apos;s uploaded photo</p>
              </>
            ) : (
              <div className="h-36 rounded-lg border-2 border-dashed border-slate-200 bg-white flex flex-col items-center justify-center px-3 text-xs text-slate-400">
                <span>No photo uploaded by provider yet</span>
              </div>
            )}
          </div>

          <div className="sm:col-span-7 space-y-3">
            {order.aiVerified && (
              <div
                className={`rounded-xl p-3.5 border text-xs ${
                  order.aiVerified.verified
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-red-50 border-2 border-red-300 text-red-900"
                }`}
              >
                <div className="flex items-center gap-1.5 font-extrabold mb-1">
                  {order.aiVerified.verified ? (
                    <ShieldCheck className="w-4 h-4" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-red-600" />
                  )}
                  AI Guardrail: {order.aiVerified.verified ? "Verified Match" : "DISPATCH BLOCKED — MISMATCH"} (
                  {Math.round(order.aiVerified.confidence * 100)}% · {order.aiVerified.mode})
                </div>
                <p>{order.aiVerified.reason}</p>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => runAiPhotoCheck()}
                disabled={verifying || !photoUrl}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#2563EB] text-xs font-bold border border-blue-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {verifying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                {order.aiVerified ? "Re-Run AI Guardrail" : "Run AI Photo Guardrail"}
              </button>
              <button
                onClick={() => runAiPhotoCheck("wrong_part_demo.jpg")}
                disabled={verifying}
                className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold border border-red-200"
              >
                Test Wrong-Part Block
              </button>
              {isBlocked && (
                <button
                  onClick={() => runAiPhotoCheck("broken_bearing_demo.jpg")}
                  disabled={verifying}
                  className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold border border-emerald-200"
                >
                  Upload Correct Bearing Photo
                </button>
              )}
            </div>

            {!order.approved && !rejected && (
              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  onClick={handleApprove}
                  disabled={isBlocked}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs sm:text-sm font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {isBlocked ? "Approval Disabled (Mismatch)" : "Approve Part & Dispatch"}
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
                Part rejected. Please select another provider from SOS results.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stage 2: Printable Rule 55 RDC / Escrow */}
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
                Rule 55 Returnable Delivery Challan ready. Replacement PO #{order.autoReplacePo} queued (ETA: 48 hrs).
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
          onClick={() => setRdcOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-blue-200 text-[#2563EB] text-xs font-bold hover:bg-blue-50 whitespace-nowrap"
        >
          <FileText className="w-3.5 h-3.5" />
          View / Print RDC
        </button>
      </div>

      {/* Stage 3: Scannable QR + Security Gate Check-In + Live Runner Map */}
      <div className="grid lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center justify-between gap-4">
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-slate-500 uppercase">
                Stage 3 · Scannable Gate-Pass QR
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
            <div className="p-2.5 bg-white border border-slate-200 rounded-xl shadow-inner">
              <QRCodeSVG value={qrPayload} size={88} level="M" />
            </div>
          </div>

          {/* Interactive Security Guard Check-In Panel */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <KeyRound className="w-4 h-4 text-[#F97316]" />
                Security Guard Gate Check-In
              </span>
              <span className="text-[11px] font-mono text-slate-400">2-MIN GATE SLA</span>
            </div>

            <div className="flex gap-2">
              <input
                value={guardOtpInput}
                onChange={(e) => setGuardOtpInput(e.target.value)}
                placeholder={`Enter OTP (${order.gatePassOtp})`}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 font-mono text-xs font-bold"
              />
              <button
                onClick={() => handleGateCheck("gate_out")}
                className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#2563EB] text-xs font-bold border border-blue-200"
              >
                Gate Out
              </button>
              <button
                onClick={() => handleGateCheck("gate_in")}
                className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold border border-emerald-200"
              >
                Gate In
              </button>
            </div>

            {guardError && <div className="text-xs font-semibold text-red-600">{guardError}</div>}

            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                <span className="text-slate-400 block">GATE OUT (PROVIDER)</span>
                <span className="font-bold text-[#0F172A]">{order.gateOutAt || "Pending"}</span>
              </div>
              <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                <span className="text-slate-400 block">GATE IN (REQUESTER)</span>
                <span className="font-bold text-[#0F172A]">{order.gateInAt || "Pending"}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase">Cluster Runner</span>
              <span className="text-xs font-bold text-[#F97316]">
                {order.delivered ? "Delivered ✓" : `${order.etaRemaining} mins remaining`}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-orange-50 text-[#F97316] flex items-center justify-center">
                <Truck className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-[#0F172A]">{order.runnerName}</div>
                <div className="text-xs text-slate-500">2-Wheeler MIDC Express · {order.match.distance_km} km</div>
              </div>
            </div>
          </div>
        </div>

        {/* Live Animated Runner Telemetry Map */}
        <div className="lg:col-span-6">
          <NagpurMap
            title="Live Runner Telemetry"
            subtitle={`${order.match.provider_label} → ${order.requesterName || "Your Factory"}`}
            heightClass="h-80"
            center={[order.match.lat, order.match.lng]}
            activeRoute={{
              from: [order.match.lat, order.match.lng],
              to: [order.requesterLat ?? 21.1167, order.requesterLng ?? 78.9833],
              fromLabel: order.match.provider_label,
              toLabel: order.requesterName || "Requester Factory",
              runnerActive: order.approved,
              delivered: order.delivered,
              etaMins: order.etaRemaining,
            }}
          />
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
                  Inventory automatically decremented and logged in My Orders.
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

      {rdcOpen && <RdcModal order={order} onClose={() => setRdcOpen(false)} />}
    </div>
  );
}
