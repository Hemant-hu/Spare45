import { Bell, CheckCircle2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Navbar } from "./components/Navbar";
import {
  acceptSosOffer,
  checkAiHealth,
  createOrderInDb,
  createSosInDb,
  fetchAccountSession,
  fetchNotifications,
  fetchSosInbox,
  matchParts,
  parseSos,
  saveAccountSession,
} from "./lib/api";
import { DashboardPage } from "./pages/DashboardPage";
import { DispatchPage } from "./pages/DispatchPage";
import { HistoryPage } from "./pages/HistoryPage";
import { HomePage } from "./pages/HomePage";
import { ProviderInboxPage } from "./pages/ProviderInboxPage";
import { SosPage } from "./pages/SosPage";
import { StorekeeperPage } from "./pages/StorekeeperPage";
import { UploadStockPage } from "./pages/UploadStockPage";
import {
  ACCOUNTS,
  type AccountProfile,
  type ActiveOrder,
  type ClusterZone,
  type HistoryOrderItem,
  type LiveOffer,
  type MatchResultItem,
  type OfferNotification,
  type PageId,
  type ProviderDraft,
  type RoleMode,
  type SOSParseResponse,
  type SosDraft,
  type UploadDraft,
} from "./types";

const ACTIVE_ACCOUNT_KEY = "spare45_active_account_id";

function getInitialAccount(): AccountProfile {
  try {
    const savedId = localStorage.getItem(ACTIVE_ACCOUNT_KEY);
    if (savedId) {
      const found = ACCOUNTS.find((a) => a.id === savedId);
      if (found) return found;
    }
  } catch {
    // ignore storage errors
  }
  return ACCOUNTS[0];
}

export default function App() {
  const initialAcc = getInitialAccount();
  const [page, setPage] = useState<PageId>("home");
  const [currentAccount, setCurrentAccount] = useState<AccountProfile>(initialAcc);
  const [cluster, setCluster] = useState<ClusterZone>(initialAcc.cluster);
  const [role, setRole] = useState<RoleMode>("requester");
  const [aiOnline, setAiOnline] = useState(false);
  const [inboxCount, setInboxCount] = useState(0);
  const [notifications, setNotifications] = useState<OfferNotification[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [demoSos, setDemoSos] = useState<SOSParseResponse | null>(null);
  const [demoSosId, setDemoSosId] = useState<string | null>(null);
  const [demoMatches, setDemoMatches] = useState<MatchResultItem[]>([]);
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(null);
  const [sosDraft, setSosDraft] = useState<SosDraft | null>(null);
  const [uploadDraft, setUploadDraft] = useState<UploadDraft | null>(null);
  const [providerDraft, setProviderDraft] = useState<ProviderDraft | null>(null);

  const hydratedAccountRef = useRef<string | null>(null);

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((cur) => (cur === msg ? null : cur)), 3800);
  }

  function buildSessionPayload() {
    return {
      page,
      role,
      cluster,
      active_order_id: activeOrder?.orderId ?? null,
      active_order_snapshot: activeOrder,
      sos_draft: sosDraft,
      upload_draft: uploadDraft,
      provider_draft: providerDraft,
      dismissed_notification_ids: dismissedIds,
    };
  }

  function mergeLiveOrder(
    snapshot: ActiveOrder | null,
    live: HistoryOrderItem | null | undefined,
    acc: AccountProfile
  ): ActiveOrder | null {
    if (!snapshot && !live) return null;
    if (snapshot && live) {
      return {
        ...snapshot,
        dispatchPhotoData: live.dispatch_photo_data ?? snapshot.dispatchPhotoData,
        approved: Boolean(live.approved),
        delivered: Boolean(live.delivered),
        gateOutAt: live.gate_out_at ?? snapshot.gateOutAt,
        gateInAt: live.gate_in_at ?? snapshot.gateInAt,
        etaRemaining: live.delivered ? 0 : live.eta_mins ?? snapshot.etaRemaining,
        stage: live.delivered ? 4 : live.approved ? 3 : snapshot.stage,
        aiVerified:
          snapshot.aiVerified ??
          (live.ai_verified !== null && live.ai_verified !== undefined
            ? {
                verified: Boolean(live.ai_verified),
                confidence: live.ai_confidence ?? 0.95,
                reason: live.ai_reason || "Pre-dispatch verification logged.",
                mode: "persisted",
              }
            : null),
      };
    }
    if (live) {
      const provAccount = ACCOUNTS.find((a) => a.id === live.provider_id);
      const reqAccount = ACCOUNTS.find((a) => a.id === live.requester_id);
      return {
        orderId: live.id,
        sosId: live.sos_id,
        requesterName: live.requester_name || acc.name,
        requesterLat: live.requester_lat ?? reqAccount?.lat ?? acc.lat,
        requesterLng: live.requester_lng ?? reqAccount?.lng ?? acc.lng,
        sos: {
          part_name: "Industrial Spare Part",
          part_code: live.part_code,
          brand: live.brand,
          specs: "",
          equivalents: [],
          urgency: "high",
          confidence: 0.99,
          mode: "persisted",
        },
        match: {
          provider_id: live.provider_id,
          provider_label: live.provider_label,
          provider_type: "factory",
          part_name: "Industrial Spare Part",
          part_code: live.part_code,
          brand: live.brand,
          match_type: "exact",
          match_score: 0.99,
          distance_km: live.distance_km,
          eta_mins: live.eta_mins,
          mode: live.mode,
          price: live.price,
          lat: live.provider_lat ?? provAccount?.lat ?? 21.058,
          lng: live.provider_lng ?? provAccount?.lng ?? 79.048,
        },
        stage: live.delivered ? 4 : live.approved ? 3 : 1,
        dispatchPhotoData: live.dispatch_photo_data || null,
        aiVerified:
          live.ai_verified !== null && live.ai_verified !== undefined
            ? {
                verified: Boolean(live.ai_verified),
                confidence: live.ai_confidence ?? 0.95,
                reason: live.ai_reason || "Pre-dispatch verification logged.",
                mode: "persisted",
              }
            : null,
        approved: Boolean(live.approved),
        rdcNumber: live.rdc_number,
        autoReplacePo: live.auto_replace_po || "PO-AUTO-2026-412",
        gatePassOtp: live.gate_pass_otp,
        runnerName: live.runner_name || "Ramesh K.",
        etaRemaining: live.delivered ? 0 : live.eta_mins,
        gateOutAt: live.gate_out_at || null,
        gateInAt: live.gate_in_at || null,
        delivered: Boolean(live.delivered),
      };
    }
    return snapshot;
  }

  async function hydrateAccountFromDb(acc: AccountProfile) {
    hydratedAccountRef.current = null;
    const session = await fetchAccountSession(acc.id);
    if (!session) {
      setPage("home");
      setRole("requester");
      setCluster(acc.cluster);
      setActiveOrder(null);
      setSosDraft(null);
      setUploadDraft(null);
      setProviderDraft(null);
      setDismissedIds([]);
      setDemoSos(null);
      setDemoSosId(null);
      setDemoMatches([]);
      hydratedAccountRef.current = acc.id;
      return;
    }

    const hydratedOrder = mergeLiveOrder(
      session.active_order_snapshot || null,
      session.live_order || null,
      acc
    );
    const nextPage: PageId =
      session.page === "dispatch" && !hydratedOrder ? "sos" : (session.page as PageId) || "home";

    setPage(nextPage);
    setRole((session.role as RoleMode) || "requester");
    setCluster((session.cluster as ClusterZone) || acc.cluster);
    setActiveOrder(hydratedOrder);
    setSosDraft(session.sos_draft || null);
    setUploadDraft(session.upload_draft || null);
    setProviderDraft(session.provider_draft || null);
    setDismissedIds(session.dismissed_notification_ids || []);
    setDemoSos(null);
    setDemoSosId(null);
    setDemoMatches([]);
    hydratedAccountRef.current = acc.id;
  }

  useEffect(() => {
    checkAiHealth().then((h) => setAiOnline(h.online));
    hydrateAccountFromDb(currentAccount);
  }, []);

  useEffect(() => {
    if (hydratedAccountRef.current !== currentAccount.id) return;
    const timer = setTimeout(() => {
      saveAccountSession(currentAccount.id, buildSessionPayload());
    }, 250);
    return () => clearTimeout(timer);
  }, [
    currentAccount.id,
    page,
    role,
    cluster,
    activeOrder,
    sosDraft,
    uploadDraft,
    providerDraft,
    dismissedIds,
  ]);

  async function syncAccountNow(accountId = currentAccount.id) {
    const [inboxItems, notifs] = await Promise.all([
      fetchSosInbox(accountId),
      fetchNotifications(accountId),
    ]);
    setInboxCount(inboxItems.length);
    setNotifications(notifs);
  }

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      const [inboxItems, notifs] = await Promise.all([
        fetchSosInbox(currentAccount.id),
        fetchNotifications(currentAccount.id),
      ]);
      if (!cancelled) {
        setInboxCount(inboxItems.length);
        setNotifications(notifs);
      }
    };
    poll();
    const timer = setInterval(poll, 1500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [currentAccount.id]);

  async function handleAccountChange(acc: AccountProfile) {
    if (acc.id === currentAccount.id) return;
    if (hydratedAccountRef.current === currentAccount.id) {
      await saveAccountSession(currentAccount.id, buildSessionPayload());
    }
    try {
      localStorage.setItem(ACTIVE_ACCOUNT_KEY, acc.id);
    } catch {
      // ignore storage errors
    }
    setCurrentAccount(acc);
    await hydrateAccountFromDb(acc);
  }

  function handleToggleRole() {
    const next = role === "requester" ? "provider" : "requester";
    setRole(next);
    setPage(next === "provider" ? "provider" : "home");
  }

  async function handleLoadDemoSos() {
    const sos = await parseSos({ text: "Line stopped urgent need SKF 6205-2RS bearing" });
    const [sosId, matched] = await Promise.all([
      createSosInDb(sos, currentAccount),
      matchParts(sos, { lat: currentAccount.lat, lng: currentAccount.lng }, 10, currentAccount.id),
    ]);
    setDemoSos(sos);
    setDemoSosId(sosId);
    setDemoMatches(matched.matches);
    if (sosId) {
      showToast(`SOS ${sosId} sent to all other factories (excluding ${currentAccount.name})!`);
    }
    setPage("sos");
  }

  async function handleSelectMatch(
    sos: SOSParseResponse,
    match: MatchResultItem,
    existingOffer?: LiveOffer,
    sosId?: string | null,
    requesterCoords?: { lat?: number; lng?: number }
  ) {
    if (existingOffer?.order_id) {
      setActiveOrder({
        orderId: existingOffer.order_id,
        sosId,
        requesterName: currentAccount.name,
        requesterLat: requesterCoords?.lat ?? currentAccount.lat,
        requesterLng: requesterCoords?.lng ?? currentAccount.lng,
        sos,
        match,
        stage: 1,
        dispatchPhotoData: existingOffer.dispatch_photo_data || null,
        aiVerified: null,
        approved: false,
        rdcNumber: existingOffer.rdc_number || `RDC-2026-${existingOffer.gate_pass_otp}`,
        autoReplacePo:
          existingOffer.auto_replace_po || `PO-AUTO-2026-${existingOffer.gate_pass_otp.slice(0, 3)}`,
        gatePassOtp: existingOffer.gate_pass_otp,
        runnerName: "Ramesh K.",
        etaRemaining: existingOffer.eta_mins,
        delivered: false,
      });
      setPage("dispatch");
      return;
    }

    const dbOrder = await createOrderInDb(sosId || null, match, currentAccount);
    if (sosId) {
      await acceptSosOffer(sosId, dbOrder?.id || null);
      setNotifications((prev) => prev.filter((n) => n.sos_id !== sosId));
      syncAccountNow();
    }
    const order: ActiveOrder = {
      orderId: dbOrder?.id || "ORD-104",
      sosId,
      requesterName: currentAccount.name,
      requesterLat: currentAccount.lat,
      requesterLng: currentAccount.lng,
      sos,
      match,
      stage: 1,
      dispatchPhotoData: dbOrder?.dispatch_photo_data || null,
      aiVerified: null,
      approved: false,
      rdcNumber: dbOrder?.rdc_number || "RDC-2026-884",
      autoReplacePo: dbOrder?.auto_replace_po || "PO-AUTO-2026-412",
      gatePassOtp: dbOrder?.gate_pass_otp || "4829",
      runnerName: dbOrder?.runner_name || "Ramesh K.",
      etaRemaining: dbOrder?.eta_mins || match.eta_mins,
      delivered: false,
    };
    setActiveOrder(order);
    setPage("dispatch");
  }

  async function handleAcceptNotification(notif: OfferNotification) {
    setDismissedIds((prev) => [...prev, notif.id]);
    setNotifications((prev) => prev.filter((n) => n.sos_id !== notif.sos_id));
    await acceptSosOffer(notif.sos_id, notif.offer.order_id);

    const provAccount = ACCOUNTS.find((a) => a.id === notif.offer.provider_id);
    const provLat = notif.offer.provider_lat ?? provAccount?.lat ?? 21.058;
    const provLng = notif.offer.provider_lng ?? provAccount?.lng ?? 79.048;

    const sos: SOSParseResponse = {
      part_name: notif.part_name,
      part_code: notif.part_code,
      brand: notif.brand,
      specs: notif.specs,
      equivalents: notif.equivalents,
      urgency: notif.urgency,
      confidence: 0.99,
      mode: "live-offer",
    };
    const match: MatchResultItem = {
      provider_id: notif.offer.provider_id,
      provider_label: notif.offer.provider_label,
      provider_type: "factory",
      part_name: notif.part_name,
      part_code: notif.offer.part_code,
      brand: notif.offer.brand,
      match_type: "exact",
      match_score: 0.99,
      distance_km: notif.offer.distance_km,
      eta_mins: notif.offer.eta_mins,
      mode: notif.offer.mode,
      price: notif.offer.price,
      lat: provLat,
      lng: provLng,
    };
    await handleSelectMatch(sos, match, notif.offer, notif.sos_id, {
      lat: notif.requester_lat,
      lng: notif.requester_lng,
    });
    showToast(
      `${notif.offer.provider_label} confirmed! Verification & Dispatch started for ${notif.offer.order_id}.`
    );
    syncAccountNow();
  }

  function handleOpenHistoryOrder(ord: HistoryOrderItem) {
    const provAccount = ACCOUNTS.find((a) => a.id === ord.provider_id);
    const reqAccount = ACCOUNTS.find((a) => a.id === ord.requester_id);
    const sos: SOSParseResponse = {
      part_name: "Industrial Spare Part",
      part_code: ord.part_code,
      brand: ord.brand,
      specs: "",
      equivalents: [],
      urgency: "high",
      confidence: 0.99,
      mode: "history",
    };
    const match: MatchResultItem = {
      provider_id: ord.provider_id,
      provider_label: ord.provider_label,
      provider_type: "factory",
      part_name: "Industrial Spare Part",
      part_code: ord.part_code,
      brand: ord.brand,
      match_type: "exact",
      match_score: 0.99,
      distance_km: ord.distance_km,
      eta_mins: ord.eta_mins,
      mode: ord.mode,
      price: ord.price,
      lat: ord.provider_lat ?? provAccount?.lat ?? 21.058,
      lng: ord.provider_lng ?? provAccount?.lng ?? 79.048,
    };
    setActiveOrder({
      orderId: ord.id,
      sosId: ord.sos_id,
      requesterName: ord.requester_name || currentAccount.name,
      requesterLat: ord.requester_lat ?? reqAccount?.lat ?? currentAccount.lat,
      requesterLng: ord.requester_lng ?? reqAccount?.lng ?? currentAccount.lng,
      sos,
      match,
      stage: ord.delivered ? 4 : ord.approved ? 3 : 1,
      dispatchPhotoData: ord.dispatch_photo_data || null,
      aiVerified:
        ord.ai_verified !== null && ord.ai_verified !== undefined
          ? {
              verified: Boolean(ord.ai_verified),
              confidence: ord.ai_confidence ?? 0.95,
              reason: ord.ai_reason || "Pre-dispatch verification logged.",
              mode: "persisted",
            }
          : null,
      approved: ord.approved,
      rdcNumber: ord.rdc_number,
      autoReplacePo: ord.auto_replace_po || "PO-AUTO-2026-412",
      gatePassOtp: ord.gate_pass_otp,
      runnerName: ord.runner_name || "Ramesh K.",
      etaRemaining: ord.delivered ? 0 : ord.eta_mins,
      gateOutAt: ord.gate_out_at || null,
      gateInAt: ord.gate_in_at || null,
      delivered: ord.delivered,
    });
    setPage("dispatch");
  }

  const activeToast = notifications.find((n) => !dismissedIds.includes(n.id));

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] overflow-x-clip">
      <Navbar
        activePage={page}
        onNavigate={setPage}
        cluster={cluster}
        onClusterChange={setCluster}
        currentAccount={currentAccount}
        onAccountChange={handleAccountChange}
        role={role}
        onToggleRole={handleToggleRole}
        inboxCount={inboxCount}
        notifications={notifications}
        onAcceptOffer={handleAcceptNotification}
        aiOnline={aiOnline}
      />

      {/* General Action Toast */}
      {toastMsg && (
        <div className="fixed top-20 right-4 z-50 bg-[#0F172A] text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2 print:hidden">
          <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Live Offer Toast Notification */}
      {activeToast && page !== "dispatch" && (
        <div className="fixed bottom-20 lg:bottom-5 right-4 z-50 max-w-sm bg-white border-2 border-emerald-400 rounded-2xl shadow-xl p-4 space-y-2.5 print:hidden">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-700">
              <Bell className="w-4 h-4 text-emerald-600 animate-bounce" />
              NEW OFFER FOR {activeToast.sos_id}
            </div>
            <button
              onClick={() => setDismissedIds((prev) => [...prev, activeToast.id])}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs font-bold text-[#0F172A]">
            {activeToast.offer.provider_label} responded: &ldquo;Yes, I have {activeToast.brand}{" "}
            {activeToast.part_code}!&rdquo;
          </p>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              {activeToast.offer.mode === "borrow_replace"
                ? "Borrow & Auto-Replace"
                : `Buy ₹${activeToast.offer.price}`}{" "}
              · ~{activeToast.offer.eta_mins}m
            </span>
            <button
              onClick={() => handleAcceptNotification(activeToast)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-bold"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Accept &amp; Start Dispatch
            </button>
          </div>
        </div>
      )}

      <main>
        {page === "home" && (
          <HomePage
            currentAccount={currentAccount}
            onNavigate={setPage}
            onLoadDemoSos={handleLoadDemoSos}
          />
        )}
        {page === "storekeeper" && (
          <StorekeeperPage
            key={currentAccount.id}
            currentAccount={currentAccount}
            onNotify={showToast}
          />
        )}
        {page === "sos" && (
          <SosPage
            key={currentAccount.id}
            cluster={cluster}
            currentAccount={currentAccount}
            initialSos={demoSos}
            initialSosId={demoSosId}
            initialMatches={demoMatches}
            draft={sosDraft}
            onDraftChange={setSosDraft}
            notifications={notifications}
            onAcceptNotification={handleAcceptNotification}
            onSelectMatch={handleSelectMatch}
            onNotify={showToast}
          />
        )}
        {page === "dispatch" && activeOrder && (
          <DispatchPage
            key={`${currentAccount.id}-${activeOrder.orderId}`}
            order={activeOrder}
            onUpdateOrder={setActiveOrder}
            onBackToSos={() => setPage("sos")}
            onNotify={showToast}
          />
        )}
        {page === "upload" && (
          <UploadStockPage
            key={currentAccount.id}
            currentAccount={currentAccount}
            draft={uploadDraft}
            onDraftChange={setUploadDraft}
            onNotify={showToast}
          />
        )}
        {page === "provider" && (
          <ProviderInboxPage
            key={currentAccount.id}
            currentAccount={currentAccount}
            draft={providerDraft}
            onDraftChange={setProviderDraft}
            onOfferSubmitted={() => syncAccountNow()}
            onOpenOrders={() => setPage("history")}
            onNotify={showToast}
          />
        )}
        {page === "history" && (
          <HistoryPage
            key={currentAccount.id}
            currentAccount={currentAccount}
            onOpenOrder={handleOpenHistoryOrder}
          />
        )}
        {page === "dashboard" && <DashboardPage />}
      </main>
    </div>
  );
}
