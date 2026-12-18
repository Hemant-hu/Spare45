import {
  Camera,
  CheckCircle2,
  KeyRound,
  Lock,
  PackageCheck,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { LossTicker } from "../components/LossTicker";
import { RdcModal } from "../components/RdcModal";
import {
  acceptSosOffer,
  createSosInDb,
  dataUrlToFile,
  fetchNotifications,
  fetchSampleFile,
  fetchSosInbox,
  fileToDataUrl,
  gateCheckOrder,
  matchParts,
  parseSos,
  respondToSos,
  updateOrderInDb,
  verifyDispatchPhoto,
} from "../lib/api";
import {
  ACCOUNTS,
  type ActiveOrder,
  type InboxSosItem,
  type MatchResultItem,
  type OfferNotification,
  type SOSParseResponse,
  type VerifyDispatchResponse,
} from "../types";

export function JudgeDemoPage({ onNotify }: { onNotify?: (msg: string) => void }) {
  const hingna = ACCOUNTS[0];
  const mihan = ACCOUNTS[1];

  // Requester state (Left)
  const [sosId, setSosId] = useState<string | null>(null);
  const [sosParsed, setSosParsed] = useState<SOSParseResponse | null>(null);
  const [matches, setMatches] = useState<MatchResultItem[]>([]);
  const [notifs, setNotifs] = useState<OfferNotification[]>([]);
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(null);
  const [rdcOpen, setRdcOpen] = useState(false);

  // Provider state (Right)
  const [mihanInbox, setMihanInbox] = useState<InboxSosItem[]>([]);
  const [providerPhotoUrl, setProviderPhotoUrl] = useState<string | null>(null);
  const [guardOtp, setGuardOtp] = useState("");
  const [busy, setBusy] = useState(false);

  async function syncBothSides() {
    const [inboxRows, hingnaNotifs] = await Promise.all([
      fetchSosInbox(mihan.id),
      fetchNotifications(hingna.id),
    ]);
    setMihanInbox(inboxRows);
    setNotifs(hingnaNotifs);
  }

  useEffect(() => {
    syncBothSides();
    const t = setInterval(syncBothSides, 1500);
    return () => clearInterval(t);
  }, []);

  async function step1RaiseSos() {
    setBusy(true);
    try {
      const file = await fetchSampleFile("broken_bearing_demo.jpg", "image/jpeg");
      const parsed = await parseSos({ image: file });
      setSosParsed(parsed);
      const id = await createSosInDb(parsed, hingna);
      setSosId(id);
      const m = await matchParts(parsed, { lat: hingna.lat, lng: hingna.lng }, 10, hingna.id);
      setMatches(m.matches);
      setActiveOrder(null);
      await syncBothSides();
      onNotify?.(`Step 1: Hingna raised ${id} — MIHAN Inbox updated live!`);
    } finally {
      setBusy(false);
    }
  }

  async function step2MihanResponds(photoKind: "wrong_part_demo.jpg" | "broken_bearing_demo.jpg") {
    const targetSos = mihanInbox.find((r) => r.id === sosId) || mihanInbox[0];
    if (!targetSos) {
      onNotify?.("Raise an SOS on the left first!");
      return;
    }
    setBusy(true);
    try {
      const file = await fetchSampleFile(photoKind, "image/jpeg");
      const dataUrl = await fileToDataUrl(file);
      setProviderPhotoUrl(dataUrl);

      const res = await respondToSos(targetSos.id, mihan, {
        mode: "borrow_replace",
        price: 620,
        part_code: targetSos.part_code,
        brand: targetSos.brand,
        dispatch_photo_data: dataUrl,
      });

      // Automatically run AI Guardrail check on the uploaded photo so judge sees instant feedback
      const verify: VerifyDispatchResponse = await verifyDispatchPhoto(targetSos.part_code, file);

      if (res?.order) {
        const orderObj = res.order as Record<string, unknown>;
        setActiveOrder({
          orderId: String(orderObj.id),
          sosId: targetSos.id,
          requesterName: hingna.name,
          sos: sosParsed || {
            part_name: targetSos.part_name,
            part_code: targetSos.part_code,
            brand: targetSos.brand,
            specs: "",
            equivalents: [],
            urgency: "critical",
            confidence: 0.95,
            mode: "live",
          },
          match: {
            provider_id: mihan.id,
            provider_label: mihan.name,
            provider_type: "factory",
            part_name: targetSos.part_name,
            part_code: targetSos.part_code,
            brand: targetSos.brand,
            match_type: "exact",
            match_score: 0.98,
            distance_km: 2.4,
            eta_mins: 26,
            mode: "borrow_replace",
            price: 620,
            lat: mihan.lat,
            lng: mihan.lng,
          },
          stage: 1,
          dispatchPhotoData: dataUrl,
          aiVerified: verify,
          approved: false,
          rdcNumber: String(orderObj.rdc_number || "RDC-2026-884"),
          autoReplacePo: String(orderObj.auto_replace_po || "PO-AUTO-2026-412"),
          gatePassOtp: String(orderObj.gate_pass_otp || "4829"),
          runnerName: "Ramesh K.",
          etaRemaining: 26,
          delivered: false,
        });
        setGuardOtp(String(orderObj.gate_pass_otp || "4829"));
        await acceptSosOffer(targetSos.id);
      }
      await syncBothSides();
      onNotify?.(
        verify.verified
          ? "AI Guardrail Verified! Ready for Approval & Gate-Pass."
          : "AI Guardrail BLOCKED mismatching photo!"
      );
    } finally {
      setBusy(false);
    }
  }

  async function step3ApproveAndVerify() {
    if (!activeOrder) return;
    if (activeOrder.aiVerified && !activeOrder.aiVerified.verified) return;
    await updateOrderInDb(activeOrder.orderId, { approved: true });
    setActiveOrder({ ...activeOrder, approved: true, stage: 3 });
    onNotify?.("Dispatch approved! Security Guard can now scan Gate-Pass OTP.");
  }

  async function step4GateCheck(action: "gate_out" | "gate_in") {
    if (!activeOrder) return;
    const res = await gateCheckOrder(activeOrder.orderId, action, guardOtp || activeOrder.gatePassOtp);
    if (res.ok) {
      setActiveOrder({
        ...activeOrder,
        gateOutAt: (res.order?.gate_out_at as string) || activeOrder.gateOutAt,
        gateInAt: (res.order?.gate_in_at as string) || activeOrder.gateInAt,
      });
      onNotify?.(action === "gate_out" ? "Provider Gate-Out logged!" : "Requester Gate-In logged!");
    }
  }

  async function step5ConfirmDelivered() {
    if (!activeOrder) return;
    await updateOrderInDb(activeOrder.orderId, { delivered: true, eta_mins: 0 });
    setActiveOrder({ ...activeOrder, delivered: true, stage: 4, etaRemaining: 0 });
    onNotify?.("Part delivered! Inventory decremented & logged in My Orders.");
  }

  const isBlocked = Boolean(activeOrder?.aiVerified && !activeOrder.aiVerified.verified);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-12 space-y-5">
      <div className="bg-[#0F172A] text-white rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-mono text-[#F97316] font-bold uppercase tracking-wider">
            Judge Split-Screen Demo Mode · Simultaneous Sync
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold">
            Breakdown → Blind AI Match → Wrong-Part Block → Gate-Pass OTP → Delivery
          </h1>
        </div>
        <button
          onClick={step1RaiseSos}
          disabled={busy}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs sm:text-sm font-bold shadow"
        >
          <Zap className="w-4 h-4 fill-white" />
          1. Trigger Hingna Breakdown SOS
        </button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        {/* LEFT PANEL: REQUESTER (HINGNA) */}
        <div className="bg-white rounded-2xl border-2 border-orange-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase text-[#F97316]">
                Requester Side
              </span>
              <h2 className="text-base font-extrabold text-[#0F172A]">{hingna.name}</h2>
            </div>
            {sosId && (
              <span className="px-2.5 py-1 rounded-full bg-orange-50 text-[#F97316] font-mono text-xs font-bold">
                {sosId}
              </span>
            )}
          </div>

          <LossTicker rescued={Boolean(activeOrder?.approved || activeOrder?.delivered)} etaMins={26} />

          {!sosParsed ? (
            <div className="p-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 text-xs text-slate-500">
              Click <strong>&ldquo;1. Trigger Hingna Breakdown SOS&rdquo;</strong> above to snap a broken SKF 6205-2RS bearing and run Blind AI Matching.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs space-y-1">
                <div className="font-bold text-[#2563EB] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> AI Identified ({sosParsed.mode})
                </div>
                <div className="font-bold text-[#0F172A]">
                  {sosParsed.brand} {sosParsed.part_code} — {sosParsed.part_name}
                </div>
                <div className="text-slate-600">{sosParsed.compatibility_notes}</div>
              </div>

              {matches.length > 0 && !activeOrder && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-600 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5 text-[#2563EB]" /> Blind Index Matches (Self-Excluded):
                  </div>
                  {matches.slice(0, 2).map((m) => (
                    <div key={m.provider_id} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs flex justify-between">
                      <span className="font-semibold text-[#0F172A]">{m.provider_label}</span>
                      <span className="font-mono text-emerald-700 font-bold">{Math.round(m.match_score * 100)}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {notifs.length > 0 && !activeOrder && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900">
              Live notification received from {notifs[0].offer.provider_label}!
            </div>
          )}

          {activeOrder && (
            <div className="border-t border-slate-200 pt-4 space-y-3">
              <div className="flex items-center gap-3">
                {providerPhotoUrl && (
                  <img
                    src={providerPhotoUrl}
                    alt="Verification"
                    className="w-24 h-20 object-cover rounded-xl border border-slate-200 shrink-0"
                  />
                )}
                {activeOrder.aiVerified && (
                  <div
                    className={`flex-1 rounded-xl p-3 border text-xs ${
                      activeOrder.aiVerified.verified
                        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                        : "bg-red-50 border-2 border-red-300 text-red-900"
                    }`}
                  >
                    <div className="font-extrabold flex items-center gap-1">
                      {activeOrder.aiVerified.verified ? (
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <ShieldAlert className="w-4 h-4 text-red-600" />
                      )}
                      {activeOrder.aiVerified.verified ? "AI VERIFIED" : "AI GUARDRAIL BLOCKED"}
                    </div>
                    <p className="mt-0.5">{activeOrder.aiVerified.reason}</p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {!activeOrder.approved && (
                  <button
                    onClick={step3ApproveAndVerify}
                    disabled={isBlocked}
                    className="px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-bold disabled:opacity-40"
                  >
                    {isBlocked ? "Approval Blocked (Wrong Part)" : "3. Approve & Dispatch"}
                  </button>
                )}
                <button
                  onClick={() => setRdcOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-blue-50 border border-blue-200 text-[#2563EB] text-xs font-bold"
                >
                  View Rule 55 RDC
                </button>
                {activeOrder.approved && !activeOrder.delivered && (
                  <button
                    onClick={step5ConfirmDelivered}
                    className="px-4 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <PackageCheck className="w-3.5 h-3.5" />
                    5. Confirm Delivered
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT PANEL: PROVIDER (MIHAN) + SECURITY GATE */}
        <div className="bg-white rounded-2xl border-2 border-blue-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase text-[#2563EB]">
                Provider Side + Security Gate
              </span>
              <h2 className="text-base font-extrabold text-[#0F172A]">{mihan.name}</h2>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-blue-50 text-[#2563EB] text-xs font-bold">
              {mihanInbox.length} Open SOS
            </span>
          </div>

          {mihanInbox.length > 0 ? (
            <div className="bg-orange-50/70 border border-orange-200 rounded-xl p-4 space-y-3">
              <div className="text-xs font-bold text-[#F97316]">
                INCOMING SOS · {mihanInbox[0].requester_name} ({mihanInbox[0].id})
              </div>
              <div className="text-sm font-extrabold text-[#0F172A]">
                Needs: {mihanInbox[0].brand} {mihanInbox[0].part_code} — {mihanInbox[0].part_name}
              </div>
              <div className="grid sm:grid-cols-2 gap-2">
                <button
                  onClick={() => step2MihanResponds("wrong_part_demo.jpg")}
                  disabled={busy}
                  className="px-3 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Camera className="w-3.5 h-3.5" />
                  2a. Upload WRONG Part (Belt)
                </button>
                <button
                  onClick={() => step2MihanResponds("broken_bearing_demo.jpg")}
                  disabled={busy}
                  className="px-3 py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  2b. Upload CORRECT Bearing
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500">
              {activeOrder
                ? "Offer submitted! If AI blocked the wrong part, re-test with the correct bearing below."
                : "Waiting for incoming SOS from Hingna..."}
              {isBlocked && (
                <button
                  onClick={async () => {
                    if (!activeOrder) return;
                    const file = await fetchSampleFile("broken_bearing_demo.jpg", "image/jpeg");
                    const dUrl = await fileToDataUrl(file);
                    setProviderPhotoUrl(dUrl);
                    const verify = await verifyDispatchPhoto(activeOrder.match.part_code, file);
                    setActiveOrder({ ...activeOrder, dispatchPhotoData: dUrl, aiVerified: verify });
                    onNotify?.("Replaced with correct bearing photo — AI Verified!");
                  }}
                  className="mt-2 block px-3 py-2 rounded-lg bg-[#10B981] text-white font-bold"
                >
                  Re-Upload Correct SKF 6205-2RS Photo
                </button>
              )}
            </div>
          )}

          {activeOrder && (
            <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1">
                    <KeyRound className="w-3.5 h-3.5 text-[#F97316]" />
                    4. Security Gate-Pass QR &amp; OTP
                  </div>
                  <div className="text-2xl font-mono font-extrabold text-[#0F172A]">
                    OTP: {activeOrder.gatePassOtp}
                  </div>
                </div>
                <div className="p-1.5 bg-white rounded-lg border border-slate-200">
                  <QRCodeSVG
                    value={JSON.stringify({ orderId: activeOrder.orderId, otp: activeOrder.gatePassOtp })}
                    size={64}
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  value={guardOtp}
                  onChange={(e) => setGuardOtp(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs font-bold bg-white"
                  placeholder="Enter Gate OTP"
                />
                <button
                  onClick={() => step4GateCheck("gate_out")}
                  className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-bold"
                >
                  Gate Out
                </button>
                <button
                  onClick={() => step4GateCheck("gate_in")}
                  className="px-3 py-1.5 rounded-lg bg-[#10B981] text-white text-xs font-bold"
                >
                  Gate In
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                <div className="bg-white p-2 rounded border border-slate-200">
                  OUT: <strong>{activeOrder.gateOutAt || "Pending"}</strong>
                </div>
                <div className="bg-white p-2 rounded border border-slate-200">
                  IN: <strong>{activeOrder.gateInAt || "Pending"}</strong>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {rdcOpen && activeOrder && <RdcModal order={activeOrder} onClose={() => setRdcOpen(false)} />}
    </div>
  );
}
