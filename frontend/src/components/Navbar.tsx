import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Bell,
  ChevronDown,
  History,
  Upload,
  Wrench,
  Zap,
} from "lucide-react";
import { useState } from "react";
import {
  ACCOUNTS,
  type AccountProfile,
  type ClusterZone,
  type OfferNotification,
  type PageId,
  type RoleMode,
} from "../types";

interface NavbarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  cluster: ClusterZone;
  onClusterChange: (c: ClusterZone) => void;
  currentAccount: AccountProfile;
  onAccountChange: (acc: AccountProfile) => void;
  role: RoleMode;
  onToggleRole: () => void;
  inboxCount: number;
  notifications: OfferNotification[];
  onAcceptOffer: (notif: OfferNotification) => void;
  aiOnline: boolean;
}

export function Spare45Logo() {
  return (
    <div className="flex items-center gap-1.5 sm:gap-2 select-none">
      <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#0F172A] flex items-center justify-center shadow-sm relative shrink-0">
        <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F97316] fill-[#F97316]" />
      </div>
      <span className="text-base sm:text-lg font-extrabold tracking-tight">
        <span className="text-[#0F172A]">Spare</span>
        <span className="text-[#F97316]">45</span>
      </span>
    </div>
  );
}

export function Navbar({
  activePage,
  onNavigate,
  currentAccount,
  onAccountChange,
  role,
  onToggleRole,
  inboxCount,
  notifications,
  onAcceptOffer,
  aiOnline,
}: NavbarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const totalBadge = notifications.length + inboxCount;
  const navItems: { id: PageId; label: string; badge?: number; isNew?: boolean }[] = [
    { id: "home", label: "Home" },
    { id: "storekeeper", label: "AI Storekeeper", isNew: true },
    { id: "sos", label: "SOS Request" },
    { id: "upload", label: "Upload Stock" },
    { id: "provider", label: "Provider Inbox", badge: inboxCount },
    { id: "history", label: "My Orders" },
    { id: "dashboard", label: "Impact" },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 w-full">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          {/* Left: Logo + Active Account Switcher */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button onClick={() => onNavigate("home")} className="focus:outline-none shrink-0">
              <Spare45Logo />
            </button>
            <div className="relative flex items-center min-w-0">
              <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center text-[9px] sm:text-[10px] font-extrabold text-[#2563EB] absolute left-1 sm:left-1.5 pointer-events-none">
                {currentAccount.shortCode}
              </span>
              <select
                value={currentAccount.id}
                onChange={(e) => {
                  const found = ACCOUNTS.find((a) => a.id === e.target.value);
                  if (found) onAccountChange(found);
                }}
                aria-label="Switch active factory account"
                className="appearance-none bg-slate-100 hover:bg-slate-200/70 text-[11px] sm:text-xs font-semibold text-slate-800 pl-7 sm:pl-9 pr-6 sm:pr-7 py-1.5 rounded-full border border-slate-200 cursor-pointer w-full max-w-[125px] sm:max-w-[210px] truncate focus:outline-none"
              >
                {ACCOUNTS.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 sm:right-2.5 pointer-events-none" />
            </div>
          </div>

          {/* Center Nav (Desktop) */}
          <nav className="hidden lg:flex items-center gap-3.5 xl:gap-5">
            {navItems.map((item) => {
              const isActive = activePage === item.id || (item.id === "sos" && activePage === "dispatch");
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-5 text-sm font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                    isActive
                      ? "text-[#F97316] border-b-2 border-[#F97316]"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                  {item.isNew && (
                    <span className="px-1.5 py-0.5 text-[9px] font-extrabold rounded-full bg-[#F97316] text-white leading-none uppercase tracking-wider">
                      NEW
                    </span>
                  )}
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-emerald-100 text-emerald-700 leading-none">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={onToggleRole}
              title="Switch between Requester and Provider view"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap transition"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden xl:inline">
                {role === "requester" ? "Requester" : "Provider"}
              </span>
            </button>

            <button
              onClick={() => onNavigate("sos")}
              className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-[#F97316] hover:bg-orange-600 text-white text-xs sm:text-sm font-semibold whitespace-nowrap shadow-sm transition"
            >
              <Zap className="w-3.5 h-3.5 fill-white" />
              <span className="sm:hidden">SOS</span>
              <span className="hidden sm:inline">Emergency SOS</span>
            </button>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative p-1.5 sm:p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <Bell className="w-4 h-4" />
                {totalBadge > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F97316] text-white text-[10px] font-bold flex items-center justify-center">
                    {totalBadge}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-[calc(100vw-1.5rem)] max-w-sm sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                    <span className="text-xs font-extrabold text-[#0F172A] uppercase tracking-wide">
                      Notifications · {currentAccount.shortCode}
                    </span>
                    <button
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-400 hover:text-slate-700 font-semibold"
                    >
                      Close
                    </button>
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 && inboxCount === 0 && (
                      <div className="p-5 text-center text-xs text-slate-500">
                        No new offers or urgent requests right now.
                      </div>
                    )}

                    {notifications.map((n) => (
                      <div key={n.id} className="p-3.5 bg-emerald-50/40 space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-emerald-700">
                            ● Offer Received ({n.sos_id})
                          </span>
                          <span className="font-mono text-slate-500">~{n.offer.eta_mins}m</span>
                        </div>
                        <div className="text-xs font-bold text-[#0F172A]">
                          {n.offer.provider_label} says: &ldquo;Yes, I have {n.brand} {n.part_code}!&rdquo;
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-600">
                            {n.offer.mode === "borrow_replace"
                              ? "Borrow & Auto-Replace"
                              : `Buy ₹${n.offer.price}`}
                          </span>
                          <button
                            onClick={() => {
                              setNotifOpen(false);
                              onAcceptOffer(n);
                            }}
                            className="px-3 py-1 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-white text-[11px] font-bold"
                          >
                            Start Dispatch →
                          </button>
                        </div>
                      </div>
                    ))}

                    {inboxCount > 0 && (
                      <div className="p-3.5 flex items-center justify-between gap-2">
                        <div className="text-xs text-slate-700">
                          <span className="font-bold text-[#F97316]">{inboxCount} urgent SOS</span> waiting in Provider Inbox
                        </div>
                        <button
                          onClick={() => {
                            setNotifOpen(false);
                            onNavigate("provider");
                          }}
                          className="px-3 py-1 rounded-lg bg-[#0F172A] text-white text-[11px] font-bold"
                        >
                          Open Inbox
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sub-status strip matching Figma */}
        <div className="bg-[#F8FAFC] border-t border-slate-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {aiOnline ? "AI SERVICE ONLINE" : "NETWORK OPERATIONAL"}
              </span>
              <span className="text-slate-500 hidden sm:inline">
                3 factories currently active in your cluster.
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Sticky Bottom Tab Bar (< 1024px) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 px-2 py-1.5 flex justify-around">
        {[
          { id: "storekeeper" as PageId, label: "Memory", icon: Wrench },
          { id: "sos" as PageId, label: "SOS", icon: AlertTriangle },
          { id: "upload" as PageId, label: "Upload", icon: Upload },
          { id: "provider" as PageId, label: "Inbox", icon: Bell, badge: inboxCount },
          { id: "history" as PageId, label: "Orders", icon: History },
          { id: "dashboard" as PageId, label: "Impact", icon: BarChart3 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activePage === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onNavigate(tab.id)}
              className={`relative flex-1 min-w-0 flex flex-col items-center justify-center py-1 rounded-lg text-[11px] font-semibold ${
                active ? "text-[#F97316]" : "text-slate-500"
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span>{tab.label}</span>
              {tab.badge ? (
                <span className="absolute top-0.5 right-3 px-1.5 text-[10px] rounded-full bg-emerald-600 text-white">
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>
    </>
  );
}
