import { Bell, CheckCircle2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Navbar } from "./components/Navbar";
import {
  acceptSosOffer,
  checkAiHealth,
  createOrderInDb,
  fetchNotifications,
  fetchSosInbox,
  matchParts,
  parseSos,
} from "./lib/api";
import { DashboardPage } from "./pages/DashboardPage";
import { DispatchPage } from "./pages/DispatchPage";
import { HistoryPage } from "./pages/HistoryPage";
import { HomePage } from "./pages/HomePage";
import { JudgeDemoPage } from "./pages/JudgeDemoPage";
import { ProviderInboxPage } from "./pages/ProviderInboxPage";
import { SosPage } from "./pages/SosPage";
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
  type RoleMode,
  type SOSParseResponse,
} from "./types";

export default function App() {
  const [page, setPage] = useState<PageId>("home");
  const [currentAccount, setCurrentAccount] = useState<AccountProfile>(ACCOUNTS[0]);
  const [cluster, setCluster] = useState<ClusterZone>(ACCOUNTS[0].cluster);
  const [role, setRole] = useState<RoleMode>("requester");
  const [aiOnline, setAiOnline] = useState(false);
  const [inboxCount, setInboxCount] = useState(0);
  const [notifications, setNotifications] = useState<OfferNotification[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [demoSos, setDemoSos] = useState<SOSParseResponse | null>(null);
  const [demoMatches, setDemoMatches] = useState<MatchResultItem[]>([]);
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(null);

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((cur) => (cur === msg ? null : cur)), 3800);
  }

  useEffect(() => {
    checkAiHealth().then((h) => setAiOnline(h.online));
  }, []);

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

  function handleAccountChange(acc: AccountProfile) {
    setCurrentAccount(acc);
    setCluster(acc.cluster);
  }

  function handleToggleRole() {
    const next = role === "requester" ? "provider" : "requester";
    setRole(next);
    setPage(next === "provider" ? "provider" : "home");
  }

  async function handleLoadDemoSos() {
    const sos = await parseSos({ text: "Line stopped urgent need SKF 6205-2RS bearing" });
    const matched = await matchParts(sos, { lat: currentAccount.lat, lng: currentAccount.lng }, 10, currentAccount.id);
    setDemoSos(sos);
    setDemoMatches(matched.matches);
    setPage("sos");
  }

  async function handleSelectMatch(
    sos: SOSParseResponse,
    match: MatchResultItem,
    existingOffer?: LiveOffer,
    sosId?: string | null
  ) {
    if (existingOffer?.order_id) {
      setActiveOrder({
        orderId: existingOffer.order_id,
        sosId,
        requesterName: currentAccount.name,
        sos,
        match,
        stage: 1,
        dispatchPhotoData: existingOffer.dispatch_photo_data || null,
        aiVerified: null,
        approved: false,
        rdcNumber: `RDC-2026-${existingOffer.gate_pass_otp}`,
        autoReplacePo: `PO-AUTO-2026-${existingOffer.gate_pass_otp.slice(0, 3)}`,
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
      await acceptSosOffer(sosId);
      setNotifications((prev) => prev.filter((n) => n.sos_id !== sosId));
      syncAccountNow();
    }
    const order: ActiveOrder = {
      orderId: dbOrder?.id || "ORD-104",
      sosId,
      requesterName: currentAccount.name,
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
    await acceptSosOffer(notif.sos_id);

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
      lat: 21.058,
      lng: 79.048,
    };
    await handleSelectMatch(sos, match, notif.offer, notif.sos_id);
    syncAccountNow();
  }

  function handleOpenHistoryOrder(ord: HistoryOrderItem) {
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
      lat: 21.124,
      lng: 78.991,
    };
    setActiveOrder({
      orderId: ord.id,
      sosId: ord.sos_id,
      requesterName: ord.requester_name || currentAccount.name,
      sos,
      match,
      stage: ord.delivered ? 4 : ord.approved ? 3 : 1,
      dispatchPhotoData: ord.dispatch_photo_data || null,
      aiVerified: null,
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
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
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
      {activeToast && page !== "dispatch" && page !== "demo" && (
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
              Accept &amp; Verify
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
        {page === "sos" && (
          <SosPage
            cluster={cluster}
            currentAccount={currentAccount}
            initialSos={demoSos}
            initialMatches={demoMatches}
            notifications={notifications}
            onAcceptNotification={handleAcceptNotification}
            onSelectMatch={handleSelectMatch}
            onNotify={showToast}
          />
        )}
        {page === "dispatch" && activeOrder && (
          <DispatchPage
            order={activeOrder}
            onUpdateOrder={setActiveOrder}
            onBackToSos={() => setPage("sos")}
            onNotify={showToast}
          />
        )}
        {page === "upload" && (
          <UploadStockPage currentAccount={currentAccount} onNotify={showToast} />
        )}
        {page === "provider" && (
          <ProviderInboxPage
            currentAccount={currentAccount}
            onOfferSubmitted={() => syncAccountNow()}
            onOpenOrders={() => setPage("history")}
            onNotify={showToast}
          />
        )}
        {page === "history" && (
          <HistoryPage currentAccount={currentAccount} onOpenOrder={handleOpenHistoryOrder} />
        )}
        {page === "dashboard" && <DashboardPage />}
        {page === "demo" && <JudgeDemoPage onNotify={showToast} />}
      </main>
    </div>
  );
}
