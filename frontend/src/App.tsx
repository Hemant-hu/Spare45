import { useEffect, useState } from "react";
import { Navbar } from "./components/Navbar";
import { checkAiHealth, createOrderInDb, matchParts, parseSos } from "./lib/api";
import { DashboardPage } from "./pages/DashboardPage";
import { DispatchPage } from "./pages/DispatchPage";
import { HomePage } from "./pages/HomePage";
import { ProviderInboxPage } from "./pages/ProviderInboxPage";
import { SosPage } from "./pages/SosPage";
import { UploadStockPage } from "./pages/UploadStockPage";
import type {
  ActiveOrder,
  ClusterZone,
  MatchResultItem,
  PageId,
  RoleMode,
  SOSParseResponse,
} from "./types";

export default function App() {
  const [page, setPage] = useState<PageId>("home");
  const [cluster, setCluster] = useState<ClusterZone>("Hingna MIDC, Nagpur");
  const [role, setRole] = useState<RoleMode>("requester");
  const [aiOnline, setAiOnline] = useState(false);

  const [demoSos, setDemoSos] = useState<SOSParseResponse | null>(null);
  const [demoMatches, setDemoMatches] = useState<MatchResultItem[]>([]);
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(null);

  useEffect(() => {
    checkAiHealth().then((h) => setAiOnline(h.online));
  }, []);

  function handleToggleRole() {
    const next = role === "requester" ? "provider" : "requester";
    setRole(next);
    setPage(next === "provider" ? "provider" : "home");
  }

  async function handleLoadDemoSos() {
    const sos = await parseSos({ text: "Line stopped urgent need SKF 6205-2RS bearing" });
    const matched = await matchParts(sos, { lat: 21.1167, lng: 78.9833 }, 10);
    setDemoSos(sos);
    setDemoMatches(matched.matches);
    setPage("sos");
  }

  async function handleSelectMatch(sos: SOSParseResponse, match: MatchResultItem) {
    const dbOrder = await createOrderInDb(null, match);
    const order: ActiveOrder = {
      orderId: dbOrder?.id || "ORD-104",
      sos,
      match,
      stage: 1,
      aiVerified: null,
      approved: false,
      rdcNumber: dbOrder?.rdc_number || "RDC-2026-884",
      gatePassOtp: dbOrder?.gate_pass_otp || "4829",
      runnerName: dbOrder?.runner_name || "Ramesh K.",
      etaRemaining: dbOrder?.eta_mins || match.eta_mins,
      delivered: false,
    };
    setActiveOrder(order);
    setPage("dispatch");
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <Navbar
        activePage={page}
        onNavigate={setPage}
        cluster={cluster}
        onClusterChange={setCluster}
        role={role}
        onToggleRole={handleToggleRole}
        inboxCount={2}
        aiOnline={aiOnline}
      />

      <main>
        {page === "home" && (
          <HomePage onNavigate={setPage} onLoadDemoSos={handleLoadDemoSos} />
        )}
        {page === "sos" && (
          <SosPage
            cluster={cluster}
            initialSos={demoSos}
            initialMatches={demoMatches}
            onSelectMatch={handleSelectMatch}
          />
        )}
        {page === "dispatch" && activeOrder && (
          <DispatchPage
            order={activeOrder}
            onUpdateOrder={setActiveOrder}
            onBackToSos={() => setPage("sos")}
          />
        )}
        {page === "upload" && <UploadStockPage />}
        {page === "provider" && <ProviderInboxPage />}
        {page === "dashboard" && <DashboardPage />}
      </main>
    </div>
  );
}
