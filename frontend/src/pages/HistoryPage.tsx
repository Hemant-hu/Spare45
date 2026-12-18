import {
  CheckCircle2,
  Clock,
  FileText,
  History,
  PackageCheck,
  RefreshCw,
  Send,
  Truck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { fetchAccountHistory } from "../lib/api";
import type { AccountHistoryResponse, AccountProfile, HistoryOrderItem } from "../types";

interface HistoryPageProps {
  currentAccount: AccountProfile;
  onOpenOrder: (order: HistoryOrderItem) => void;
}

export function HistoryPage({ currentAccount, onOpenOrder }: HistoryPageProps) {
  const [tab, setTab] = useState<"requester" | "provider">("requester");
  const [history, setHistory] = useState<AccountHistoryResponse>({
    account_id: currentAccount.id,
    requester_sos: [],
    requester_orders: [],
    provider_orders: [],
  });
  const [loading, setLoading] = useState(false);

  async function loadHistory() {
    setLoading(true);
    try {
      const data = await fetchAccountHistory(currentAccount.id);
      setHistory(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHistory();
    const timer = setInterval(() => {
      fetchAccountHistory(currentAccount.id).then(setHistory);
    }, 2000);
    return () => clearInterval(timer);
  }, [currentAccount.id]);

  const totalDelivered =
    history.requester_orders.filter((o) => o.delivered).length +
    history.provider_orders.filter((o) => o.delivered).length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 lg:pb-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A] flex items-center gap-2">
            <History className="w-6 h-6 text-[#F97316]" />
            My Orders · {currentAccount.name}
          </h1>
          <p className="text-sm text-slate-500">
            Track every SOS request you raised, orders in transit, and spare parts you provided.
          </p>
        </div>

        <button
          onClick={loadHistory}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
            {history.requester_sos.length}
          </div>
          <div className="text-xs text-slate-500 font-medium">SOS Requests Raised</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xl sm:text-2xl font-extrabold text-[#2563EB]">
            {history.provider_orders.length}
          </div>
          <div className="text-xs text-slate-500 font-medium">Parts Provided</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xl sm:text-2xl font-extrabold text-[#10B981]">
            {totalDelivered}
          </div>
          <div className="text-xs text-slate-500 font-medium">Completed Deliveries</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex bg-slate-100 p-1 rounded-xl">
        <button
          onClick={() => setTab("requester")}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition ${
            tab === "requester" ? "bg-white text-[#0F172A] shadow-sm" : "text-slate-600"
          }`}
        >
          My Requests &amp; Orders ({history.requester_orders.length + history.requester_sos.length})
        </button>
        <button
          onClick={() => setTab("provider")}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition ${
            tab === "provider" ? "bg-white text-[#0F172A] shadow-sm" : "text-slate-600"
          }`}
        >
          Parts I Provided ({history.provider_orders.length})
        </button>
      </div>

      {tab === "requester" && (
        <div className="space-y-5">
          {/* Requester Dispatch Orders */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-[#0F172A]">Orders &amp; Deliveries</h2>
            {history.requester_orders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500">
                No orders created from this account yet.
              </div>
            ) : (
              history.requester_orders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#2563EB]">{ord.id}</span>
                      {ord.delivered ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                          <PackageCheck className="w-3.5 h-3.5" />
                          Delivered · Escrow Released
                        </span>
                      ) : ord.approved ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-50 text-[#F97316] text-xs font-bold border border-orange-200">
                          <Truck className="w-3.5 h-3.5" />
                          In Transit (~{ord.eta_mins}m)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                          <Clock className="w-3.5 h-3.5" />
                          Awaiting Photo Approval
                        </span>
                      )}
                    </div>

                    <div className="text-sm font-bold text-[#0F172A]">
                      {ord.brand} {ord.part_code} · From {ord.provider_label}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span>{ord.mode === "borrow_replace" ? "Borrow & Auto-Replace" : `Buy Now · ₹${ord.price}`}</span>
                      <span className="font-mono">RDC: {ord.rdc_number}</span>
                      <span className="font-mono">OTP: {ord.gate_pass_otp}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => onOpenOrder(ord)}
                    className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#0F172A] whitespace-nowrap"
                  >
                    {ord.delivered ? "View Receipt" : "Open Tracker"}
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Requester SOS Log */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-[#0F172A]">SOS Broadcast Log</h2>
            {history.requester_sos.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500">
                No SOS requests raised by this account yet.
              </div>
            ) : (
              history.requester_sos.map((sos) => (
                <div
                  key={sos.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-4 shadow-sm"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">{sos.id}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          sos.status === "delivered"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-orange-50 text-[#F97316]"
                        }`}
                      >
                        {sos.status}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#0F172A]">
                      {sos.brand} {sos.part_code} — {sos.part_name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {sos.cluster} · {sos.offers?.length || 0} provider offer(s) received
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "provider" && (
        <div className="space-y-3">
          {history.provider_orders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500">
              This account has not fulfilled or offered any spare parts yet. Respond to an SOS from Provider Inbox to see it here!
            </div>
          ) : (
            history.provider_orders.map((ord) => (
              <div
                key={ord.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#2563EB]">{ord.id}</span>
                    {ord.delivered ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Delivered ✓
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-[#2563EB] text-xs font-bold border border-blue-200">
                        <Send className="w-3.5 h-3.5" />
                        {ord.approved ? "Approved · Handover Active" : "Offer Sent"}
                      </span>
                    )}
                  </div>

                  <div className="text-sm font-bold text-[#0F172A]">
                    Provided {ord.brand} {ord.part_code} {ord.sos_id ? `for ${ord.sos_id}` : ""}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span>{ord.mode === "borrow_replace" ? "Borrow & Auto-Replace (RDC)" : `Sold for ₹${ord.price}`}</span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <FileText className="w-3 h-3" /> {ord.rdc_number}
                    </span>
                    <span className="font-mono">Gate OTP: {ord.gate_pass_otp}</span>
                  </div>
                </div>

                <button
                  onClick={() => onOpenOrder(ord)}
                  className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#0F172A] whitespace-nowrap"
                >
                  View Details
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
