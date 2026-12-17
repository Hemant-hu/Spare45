import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Bell,
  ChevronDown,
  MapPin,
  Upload,
  Zap,
} from "lucide-react";
import type { ClusterZone, PageId, RoleMode } from "../types";

interface NavbarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  cluster: ClusterZone;
  onClusterChange: (c: ClusterZone) => void;
  role: RoleMode;
  onToggleRole: () => void;
  inboxCount: number;
  aiOnline: boolean;
}

export function Spare45Logo() {
  return (
    <div className="flex items-center gap-2 select-none">
      <div className="w-8 h-8 rounded-full bg-[#0F172A] flex items-center justify-center shadow-sm relative">
        <Zap className="w-4 h-4 text-[#F97316] fill-[#F97316]" />
      </div>
      <span className="text-lg font-extrabold tracking-tight">
        <span className="text-[#0F172A]">Spare</span>
        <span className="text-[#F97316]">45</span>
      </span>
    </div>
  );
}

export function Navbar({
  activePage,
  onNavigate,
  cluster,
  onClusterChange,
  role,
  onToggleRole,
  inboxCount,
  aiOnline,
}: NavbarProps) {
  const navItems: { id: PageId; label: string; badge?: number }[] = [
    { id: "home", label: "Home" },
    { id: "sos", label: "SOS Request" },
    { id: "upload", label: "Upload Stock" },
    { id: "provider", label: "Provider Inbox", badge: inboxCount },
    { id: "dashboard", label: "Impact Dashboard" },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Left: Logo + Cluster */}
          <div className="flex items-center gap-3">
            <button onClick={() => onNavigate("home")} className="focus:outline-none">
              <Spare45Logo />
            </button>
            <div className="relative hidden sm:flex items-center">
              <MapPin className="w-3.5 h-3.5 text-slate-500 absolute left-3 pointer-events-none" />
              <select
                value={cluster}
                onChange={(e) => onClusterChange(e.target.value as ClusterZone)}
                className="appearance-none bg-slate-100 hover:bg-slate-200/70 text-xs font-medium text-slate-700 pl-8 pr-7 py-1.5 rounded-full border border-slate-200 cursor-pointer focus:outline-none"
              >
                <option value="Hingna MIDC, Nagpur">Hingna MIDC, Nagpur</option>
                <option value="MIHAN SEZ, Nagpur">MIHAN SEZ, Nagpur</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 pointer-events-none" />
            </div>
          </div>

          {/* Center Nav (Desktop) */}
          <nav className="hidden lg:flex items-center gap-6">
            {navItems.map((item) => {
              const isActive = activePage === item.id || (item.id === "sos" && activePage === "dispatch");
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-5 text-sm font-medium transition-colors flex items-center gap-1.5 ${
                    isActive
                      ? "text-[#F97316] border-b-2 border-[#F97316]"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {item.label}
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
          <div className="flex items-center gap-2.5">
            <button
              onClick={onToggleRole}
              title="Switch between Requester and Provider view"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">
                {role === "requester" ? "Requester" : "Provider"}
              </span>
            </button>

            <button
              onClick={() => onNavigate("sos")}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F97316] hover:bg-orange-600 text-white text-xs sm:text-sm font-semibold shadow-sm transition"
            >
              <Zap className="w-3.5 h-3.5 fill-white" />
              <span>Emergency SOS</span>
            </button>

            <button
              onClick={() => onNavigate("provider")}
              className="hidden md:flex relative p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              <Bell className="w-4 h-4" />
              {inboxCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#F97316]" />
              )}
            </button>

            <div className="hidden md:flex w-8 h-8 rounded-full bg-slate-100 border border-slate-200 items-center justify-center text-xs font-bold text-slate-700">
              AK
            </div>
          </div>
        </div>

        {/* Sub-status strip matching Figma */}
        <div className="bg-[#F8FAFC] border-t border-slate-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {aiOnline ? "AI SERVICE ONLINE" : "NETWORK OPERATIONAL · DEMO"}
              </span>
              <span className="text-slate-500 hidden sm:inline">
                3 factories currently active in your cluster.
              </span>
            </div>
            <span className="font-mono text-slate-400 tracking-wider">
              JUNCTION 2027 · {aiOnline ? "LIVE AI" : "DEMO MODE"}
            </span>
          </div>
        </div>
      </header>

      {/* Mobile Sticky Bottom Tab Bar (< 1024px) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 px-2 py-1.5 flex justify-around">
        {[
          { id: "sos" as PageId, label: "SOS", icon: AlertTriangle },
          { id: "upload" as PageId, label: "Upload", icon: Upload },
          { id: "provider" as PageId, label: "Inbox", icon: Bell, badge: inboxCount },
          { id: "dashboard" as PageId, label: "Impact", icon: BarChart3 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activePage === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onNavigate(tab.id)}
              className={`relative flex flex-col items-center justify-center min-w-[64px] py-1 rounded-lg text-[11px] font-semibold ${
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
