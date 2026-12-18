import { Printer, ShieldCheck, X } from "lucide-react";
import type { ActiveOrder } from "../types";

interface RdcModalProps {
  order: ActiveOrder;
  onClose: () => void;
}

export function RdcModal({ order, onClose }: RdcModalProps) {
  const today = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full shadow-2xl overflow-hidden">
        {/* Modal Header (hidden in print) */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#2563EB]" />
            <span className="text-sm font-extrabold text-[#0F172A]">
              Returnable Delivery Challan (Rule 55 CGST)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document */}
        <div className="p-6 space-y-5 text-xs text-slate-700">
          <div className="flex items-start justify-between border-b border-slate-200 pb-4">
            <div>
              <div className="text-lg font-extrabold text-[#0F172A]">
                Spare<span className="text-[#F97316]">45</span> · Industrial Returnable Challan
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Issued under Rule 55 of CGST Rules, 2017 (Returnable Loan / Emergency Replacement)
              </div>
            </div>
            <div className="text-right font-mono">
              <div className="font-bold text-[#2563EB] text-sm">{order.rdcNumber}</div>
              <div className="text-slate-500">Date: {today}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200">
              <div className="font-bold text-[11px] text-slate-500 uppercase mb-1">
                Consignor (Lender Factory)
              </div>
              <div className="font-bold text-sm text-[#0F172A]">{order.match.provider_label}</div>
              <div className="text-slate-500 mt-0.5">Gate-Out OTP: {order.gatePassOtp}</div>
            </div>
            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200">
              <div className="font-bold text-[11px] text-slate-500 uppercase mb-1">
                Consignee (Borrower Factory)
              </div>
              <div className="font-bold text-sm text-[#0F172A]">
                {order.requesterName || "Hingna Packaging (Unit #04)"}
              </div>
              <div className="text-slate-500 mt-0.5">Order ID: {order.orderId}</div>
            </div>
          </div>

          <table className="w-full border border-slate-200 rounded-lg overflow-hidden">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2.5 text-left">Part Description</th>
                <th className="p-2.5 text-left">SKU / Code</th>
                <th className="p-2.5 text-left">HSN</th>
                <th className="p-2.5 text-right">Qty</th>
                <th className="p-2.5 text-right">Security Value</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-slate-200">
                <td className="p-2.5 font-semibold text-[#0F172A]">
                  {order.match.brand} {order.match.part_name}
                </td>
                <td className="p-2.5 font-mono font-bold">{order.match.part_code}</td>
                <td className="p-2.5 font-mono">84821011</td>
                <td className="p-2.5 text-right font-bold">1 NOS</td>
                <td className="p-2.5 text-right font-semibold">₹{order.match.price}</td>
              </tr>
            </tbody>
          </table>

          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 space-y-1">
            <div className="font-bold text-blue-950">
              48-Hour Auto-Replacement Commitment · PO #{order.autoReplacePo}
            </div>
            <p className="text-blue-900">
              Brand-new OEM replacement unit has been auto-queued from Authorized Distributor for
              direct gate delivery to Consignor within 48 hours. Zero GST invoice mismatch.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-[11px] text-slate-500">
            <span>Digitally Signed via Spare45 Escrow · Runner: {order.runnerName}</span>
            <span>Status: {order.approved ? "APPROVED FOR TRANSIT" : "PENDING APPROVAL"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
