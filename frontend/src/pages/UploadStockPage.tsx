import { CheckCircle2, FileSpreadsheet, Loader2, Lock, Sparkles, Upload } from "lucide-react";
import { useState } from "react";
import { ingestStock, saveInventoryToDb } from "../lib/api";
import type { AccountProfile, IngestedPartItem } from "../types";

interface UploadStockPageProps {
  currentAccount: AccountProfile;
}

export function UploadStockPage({ currentAccount }: UploadStockPageProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<IngestedPartItem[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  async function handleCleanAndIndex(fileOverride?: File) {
    const file = fileOverride || selectedFile;
    if (!file) return;
    setLoading(true);
    setSaved(false);
    try {
      const res = await ingestStock(file);
      setItems(res.items.map((it) => ({ ...it, allow_borrow: true })));
      setWarnings(res.warnings);
    } finally {
      setLoading(false);
    }
  }

  function loadSampleCsv() {
    const csvContent =
      "Item Description,Stock Qty,Notes\nbrg 6205 rs skf,5,new sealed box\nv belt b52 fenner,8,rack 2\nomron 24v proximity sensor e2e,2,spare panel\nsmc solenoid valve 1/2 inch,1,used tested ok";
    const sample = new File([csvContent], "sample_handwritten_register.csv", { type: "text/csv" });
    setSelectedFile(sample);
    handleCleanAndIndex(sample);
  }

  function toggleBorrow(idx: number) {
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, allow_borrow: !it.allow_borrow } : it))
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 lg:pb-12 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0F172A]">Upload Messy Stock</h1>
        <p className="text-sm text-slate-500">
          Turn handwritten store registers or messy Excel/CSV files into a private, searchable index in 30 seconds.
        </p>
      </div>

      {/* Privacy Banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-start gap-3">
        <Lock className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-blue-950">
          <span className="font-bold">Blind Private Index:</span> Competitors can{" "}
          <span className="font-bold underline">NEVER</span> browse your inventory. We only alert you privately when someone nearby urgently needs a part you have.
        </div>
      </div>

      {/* Upload Dropzone */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <label className="block border-2 border-dashed border-slate-300 hover:border-[#2563EB] rounded-xl p-8 text-center cursor-pointer transition bg-slate-50">
          <FileSpreadsheet className="w-9 h-9 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-700">
            {selectedFile
              ? selectedFile.name
              : "Drop handwritten register photo (.jpg/.png) or messy Excel/CSV"}
          </p>
          <p className="text-xs text-slate-400 mt-1">No formatting or clean SKUs required</p>
          <input
            type="file"
            accept=".csv,.xlsx,.xls,image/*"
            className="hidden"
            onChange={(e) => {
              setSelectedFile(e.target.files?.[0] || null);
              setSaved(false);
            }}
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={loadSampleCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700"
          >
            <Upload className="w-4 h-4" />
            Load Sample Handwritten Register
          </button>

          <button
            type="button"
            disabled={!selectedFile || loading}
            onClick={() => handleCleanAndIndex()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs sm:text-sm font-semibold shadow-sm disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Clean &amp; Index with AI
          </button>
        </div>
      </div>

      {/* Warnings */}
      {warnings.length > 0 && (
        <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5">
          {warnings.join(" ")}
        </div>
      )}

      {/* AI-Cleaned Table */}
      {items.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0F172A]">
              AI-Cleaned Preview ({items.length} items)
            </h2>
            <span className="text-xs text-emerald-700 font-semibold">Ready for Blind Index</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Raw Input</th>
                  <th className="px-4 py-3 font-semibold">Standard Part Name</th>
                  <th className="px-4 py-3 font-semibold">Code</th>
                  <th className="px-4 py-3 font-semibold">Brand</th>
                  <th className="px-4 py-3 font-semibold">Qty</th>
                  <th className="px-4 py-3 font-semibold">Allow Borrow?</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((it, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-slate-500 font-mono text-xs">{it.raw_text}</td>
                    <td className="px-4 py-3 font-semibold text-[#0F172A]">{it.part_name}</td>
                    <td className="px-4 py-3 font-mono font-bold text-[#2563EB]">{it.part_code}</td>
                    <td className="px-4 py-3">{it.brand}</td>
                    <td className="px-4 py-3 font-semibold">{it.qty}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => toggleBorrow(idx)}
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          it.allow_borrow
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {it.allow_borrow ? "ON" : "OFF"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
            {saved ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                Saved to Blind Private Index!
              </span>
            ) : (
              <span className="text-xs text-slate-500">Only matched requests will notify you.</span>
            )}
            <button
              onClick={async () => {
                await saveInventoryToDb(items, currentAccount.id);
                setSaved(true);
              }}
              className="px-5 py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs sm:text-sm font-semibold shadow-sm"
            >
              Save to Blind Private Index
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
