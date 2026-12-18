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
import {
  fetchSampleFile,
  fetchSosInbox,
  fileToDataUrl,
  respondToSos,
  updateOrderInDb,
} from "../lib/api";
import type { AccountProfile, InboxSosItem, ProviderAcceptedOrder, ProviderDraft } from "../types";

interface ProviderInboxPageProps {
  currentAccount: AccountProfile;
  draft?: ProviderDraft | null;
  onDraftChange?: (draft: ProviderDraft) => void;
  onOfferSubmitted?: () => void;
  onOpenOrders?: () => void;
  onNotify?: (msg: string) => void;
}

export function ProviderInboxPage({
  currentAccount,
  draft = null,
  onDraftChange,
  onOfferSubmitted,
  onOpenOrders,
  onNotify,
}: ProviderInboxPageProps) {
  const [requests, setRequests] = useState<InboxSosItem[]>([]);
  const [activeReq, setActiveReq] = useState<InboxSosItem | null>(null);
  const [mode, setMode] = useState<"borrow_replace" | "buy">(draft?.mode ?? "borrow_replace");
  const [price, setPrice] = useState(draft?.price ?? "650");
  const [photoName, setPhotoName] = useState(draft?.photoName ?? "No photo selected yet");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState<string | null>(draft?.generatedOtp ?? null);
  const [acceptedOrder, setAcceptedOrder] = useState<ProviderAcceptedOrder | null>(
    draft?.acceptedOrder ?? null
  );

  async function loadInbox() {
    const rows = await fetchSosInbox(currentAccount.id);
    setRequests(rows);
    setActiveReq((prev) => {
      if (prev && rows.some((r) => r.id === prev.id)) return prev;
      if (draft?.activeReqId) {
        const matchDraft = rows.find((r) => r.id === draft.activeReqId);
        if (matchDraft) return matchDraft;
      }
      return rows[0] || null;
    });
  }

  useEffect(() => {
    loadInbox();
    const timer = setInterval(loadInbox, 2000);
    return () => clearInterval(timer);
  }, [currentAccount.id]);

  useEffect(() => {
    onDraftChange?.({
      activeReqId: activeReq?.id ?? null,
      mode,
      price,
      photoName,
      generatedOtp,
      acceptedOrder,
    });
  }, [activeReq?.id, mode, price, photoName, generatedOtp, acceptedOrder]);

  async function syncPhotoToAcceptedOrder(dataUrl: string) {
    if (!acceptedOrder) return;
    await updateOrderInDb(acceptedOrder.orderId, { dispatch_photo_data: dataUrl });
    onNotify?.(`Pre-dispatch photo attached to Order ${acceptedOrder.orderId} for buyer!`);
  }

  async function handleSelectDemoPhoto(sampleFile: "broken_bearing_demo.jpg" | "wrong_part_demo.jpg", label: string) {
    try {
      const file = await fetchSampleFile(sampleFile, "image/jpeg");
      const dataUrl = await fileToDataUrl(file);
      setPhotoDataUrl(dataUrl);
      setPhotoName(label);
      await syncPhotoToAcceptedOrder(dataUrl);
    } catch {
      onNotify?.("Could not load demo photo—check backend connection.");
    }
  }

  async function handleSubmitOffer(targetReq: InboxSosItem | null = activeReq) {
    if (!targetReq) return;
    setSubmitting(true);
    try {
      const submittedId = targetReq.id;
      const isSameAsActive = activeReq?.id === submittedId;
      const res = await respondToSos(submittedId, currentAccount, {
        mode: isSameAsActive ? mode : "borrow_replace",
        price: isSameAsActive ? Number(price) || 650 : 650,
        part_code: targetReq.part_code,
        brand: targetReq.brand,
        dispatch_photo_data: isSameAsActive ? photoDataUrl : null,
      });
      if (!res) {
        onNotify?.("Could not accept SOS—check backend connection.");
        return;
      }
      const otp = res.offer?.gate_pass_otp || "4829";
      const orderId = String(res.order?.id || res.offer?.order_id || "");
      setActiveReq(targetReq);
      setGeneratedOtp(otp);
      setAcceptedOrder({
        orderId,
        sosId: submittedId,
        requesterName: targetReq.requester_name || targetReq.cluster,
        partLabel: `${targetReq.brand} ${targetReq.part_code}`,
        gatePassOtp: otp,
      });
      setRequests((prev) => prev.filter((r) => r.id !== submittedId));
      onNotify?.(`Confirmed "${targetReq.brand} ${targetReq.part_code}"! Requester notified.`);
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
            Showing urgent requests broadcasted by every other factory (excluding {currentAccount.name}). Click &ldquo;Yes, I Have This&rdquo; to notify the requester immediately.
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
                onClick={() => {
                  setActiveReq(req);
                  setGeneratedOtp(null);
                  setAcceptedOrder(null);
                }}
                className={`bg-white rounded-2xl border p-5 shadow-sm space-y-3 transition cursor-pointer ${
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
                    disabled={submitting}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSubmitOffer(req);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-bold disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Yes, I Have This
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setRequests((prev) => prev.filter((r) => r.id !== req.id));
                    }}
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
                          const dataUrl = await fileToDataUrl(f);
                          setPhotoDataUrl(dataUrl);
                          await syncPhotoToAcceptedOrder(dataUrl);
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

                {!acceptedOrder && (
                  <button
                    onClick={() => handleSubmitOffer(activeReq)}
                    disabled={submitting}
                    className="w-full py-3 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                    Submit Offer &amp; Photo for Buyer
                  </button>
                )}

                {generatedOtp && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-2.5">
                    <div className="text-xs font-extrabold text-emerald-800">
                      ✓ Accepted! {acceptedOrder?.requesterName || "Requester"} has been notified that you have {acceptedOrder?.partLabel || "this part"}.
                    </div>
                    <div className="flex items-center justify-between bg-white rounded-lg p-2.5 border border-emerald-200">
                      <div className="flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-[#2563EB]" />
                        <div className="text-xs text-slate-700">
                          <span className="font-bold">Gate-Pass OTP:</span> Ready for requester verification
                        </div>
                      </div>
                      <span className="font-mono text-lg font-extrabold text-[#0F172A]">{generatedOtp}</span>
                    </div>
                    <p className="text-[11px] text-emerald-700">
                      Optional: attach or swap a pre-dispatch photo above — it syncs live to the requester&apos;s Dispatch screen.
                    </p>
                    {onOpenOrders && (
                      <button
                        onClick={onOpenOrders}
                        className="w-full py-2 rounded-lg bg-white border border-emerald-200 hover:bg-emerald-100/50 text-xs font-bold text-[#2563EB]"
                      >
                        Track in My Orders →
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
