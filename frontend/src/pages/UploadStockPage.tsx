import {
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  fetchFactoryInventory,
  fetchSampleFile,
  ingestStock,
  saveInventoryToDb,
} from "../lib/api";
import type { AccountProfile, IngestedPartItem, UploadDraft } from "../types";

interface UploadStockPageProps {
  currentAccount: AccountProfile;
  draft?: UploadDraft | null;
  onDraftChange?: (draft: UploadDraft) => void;
  onNotify?: (msg: string) => void;
}

export function UploadStockPage({
  currentAccount,
  draft = null,
  onDraftChange,
  onNotify,
}: UploadStockPageProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<IngestedPartItem[]>(draft?.items ?? []);
  const [indexedItems, setIndexedItems] = useState<IngestedPartItem[]>([]);
  const [aiMode, setAiMode] = useState<string>(draft?.aiMode ?? "");
  const [warnings, setWarnings] = useState<string[]>(draft?.warnings ?? []);
  const [saved, setSaved] = useState(draft?.saved ?? false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  useEffect(() => {
    onDraftChange?.({ items, aiMode, warnings, saved });
  }, [items, aiMode, warnings, saved]);

  async function refreshIndexed() {
    const rows = await fetchFactoryInventory(currentAccount.id);
    setIndexedItems(rows);
  }

  useEffect(() => {
    refreshIndexed();
  }, [currentAccount.id]);

  async function handleCleanAndIndex(fileOverride?: File) {
    const file = fileOverride || selectedFile;
    if (!file) return;
    setLoading(true);
    setSaved(false);
    try {
      const res = await ingestStock(file);
      setAiMode(res.mode);
      setItems(
        res.items.map((it) => ({
          ...it,
          allow_borrow: it.allow_borrow ?? true,
          price: it.price ?? 620,
        }))
      );
      setWarnings(res.warnings);
    } finally {
      setLoading(false);
    }
  }

  async function loadRealRegisterSample() {
    try {
      const file = await fetchSampleFile("handwritten_register_demo.jpg", "image/jpeg");
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      await handleCleanAndIndex(file);
    } catch {
      onNotify?.("Could not load sample register image—check backend connection.");
    }
  }

  async function loadSampleCsv() {
    try {
      const file = await fetchSampleFile("messy_stock.csv", "text/csv");
      setSelectedFile(file);
      setPreviewUrl(null);
      await handleCleanAndIndex(file);
    } catch {
      const csvContent =
        "Item Description,Stock Qty,Notes\nbrg 6205 rs skf,5,new sealed box\nv belt b52 fenner,8,rack 2\nomron 24v proximity sensor e2e,2,spare panel";
      const sample = new File([csvContent], "messy_stock.csv", { type: "text/csv" });
      setSelectedFile(sample);
      setPreviewUrl(null);
      await handleCleanAndIndex(sample);
    }
  }

  function updateItem(idx: number, field: keyof IngestedPartItem, value: string | number | boolean) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 lg:pb-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">
            Upload Messy Stock · {currentAccount.name}
          </h1>
          <p className="text-sm text-slate-500">
            Turn handwritten store registers or messy Excel/CSV files into a Blind Private Index in 30 seconds.
          </p>
        </div>

        <button
          onClick={() => setPrivacyModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#2563EB] text-xs font-bold border border-blue-200"
        >
          <ShieldCheck className="w-4 h-4" />
          Privacy Audit: What Competitors See
        </button>
      </div>

      {/* Privacy Banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-start gap-3">
        <Lock className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-blue-950">
          <span className="font-bold">True Blind Private Index:</span> Competitors can{" "}
          <span className="font-bold underline">NEVER</span> browse your stock or see your factory name in search results until you accept a request.
        </div>
      </div>

      {/* Upload Dropzone */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="grid sm:grid-cols-12 gap-4 items-center">
          <label className="sm:col-span-8 block border-2 border-dashed border-slate-300 hover:border-[#2563EB] rounded-xl p-7 text-center cursor-pointer transition bg-slate-50">
            <FileSpreadsheet className="w-9 h-9 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">
              {selectedFile
                ? selectedFile.name
                : "Drop handwritten register photo (.jpg/.png) or messy Excel/CSV"}
            </p>
            <p className="text-xs text-slate-400 mt-1">No clean SKUs or formatting required</p>
            <input
              type="file"
              accept=".csv,.xlsx,.xls,image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                setSelectedFile(f);
                setPreviewUrl(f && f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
                setSaved(false);
              }}
            />
          </label>

          {previewUrl ? (
            <div className="sm:col-span-4 rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
              <img src={previewUrl} alt="Register preview" className="w-full h-36 object-cover" />
              <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-600 bg-white border-t border-slate-100">
                Uploaded Register Photo
              </div>
            </div>
          ) : (
            <div className="sm:col-span-4 rounded-xl border border-slate-200 p-4 bg-slate-50 text-xs text-slate-500 space-y-2">
              <div className="font-bold text-[#0F172A]">1-Click Stage Samples:</div>
              <button
                type="button"
                onClick={loadRealRegisterSample}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-blue-200 hover:bg-blue-50 text-[#2563EB] font-bold"
              >
                <Camera className="w-3.5 h-3.5" />
                Try Real Handwritten Register Photo
              </button>
              <button
                type="button"
                onClick={loadSampleCsv}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold"
              >
                <Upload className="w-3.5 h-3.5" />
                Try Messy Stock CSV
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {previewUrl && (
            <button
              type="button"
              onClick={loadSampleCsv}
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              Switch to Messy Stock CSV
            </button>
          )}
          <button
            type="button"
            disabled={!selectedFile || loading}
            onClick={() => handleCleanAndIndex()}
            className="ml-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs sm:text-sm font-semibold shadow-sm disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Clean &amp; Index with AI
          </button>
        </div>
      </div>

      {warnings.length > 0 && (
        <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5">
          {warnings.join(" ")}
        </div>
      )}

      {/* Inline Editable AI-Cleaned Preview Table */}
      {items.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                AI-Cleaned Preview ({items.length} items) · Editable
              </h2>
              <p className="text-[11px] text-slate-500">
                Engine mode: <span className="font-mono font-bold uppercase">{aiMode || "gemini"}</span>
              </p>
            </div>
            <span className="text-xs text-emerald-700 font-semibold">Edit fields before indexing</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-3 font-semibold">Raw Text</th>
                  <th className="px-3 py-3 font-semibold">Part Name</th>
                  <th className="px-3 py-3 font-semibold">Code</th>
                  <th className="px-3 py-3 font-semibold">Brand</th>
                  <th className="px-3 py-3 font-semibold">Qty</th>
                  <th className="px-3 py-3 font-semibold">Condition</th>
                  <th className="px-3 py-3 font-semibold">Price (₹)</th>
                  <th className="px-3 py-3 font-semibold">Borrow?</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((it, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 text-slate-500 font-mono max-w-[160px] truncate" title={it.raw_text}>
                      {it.raw_text}
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        value={it.part_name}
                        onChange={(e) => updateItem(idx, "part_name", e.target.value)}
                        className="w-36 rounded border border-slate-200 px-2 py-1 font-semibold text-[#0F172A]"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        value={it.part_code}
                        onChange={(e) => updateItem(idx, "part_code", e.target.value)}
                        className="w-24 rounded border border-slate-200 px-2 py-1 font-mono font-bold text-[#2563EB]"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        value={it.brand}
                        onChange={(e) => updateItem(idx, "brand", e.target.value)}
                        className="w-24 rounded border border-slate-200 px-2 py-1"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="number"
                        min={0}
                        value={it.qty}
                        onChange={(e) => updateItem(idx, "qty", Number(e.target.value))}
                        className="w-16 rounded border border-slate-200 px-2 py-1 font-semibold"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <select
                        value={it.condition}
                        onChange={(e) => updateItem(idx, "condition", e.target.value)}
                        className="rounded border border-slate-200 px-2 py-1 bg-white"
                      >
                        <option value="new">new</option>
                        <option value="sealed">sealed</option>
                        <option value="refurbished">refurbished</option>
                        <option value="used">used</option>
                      </select>
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="number"
                        min={0}
                        value={it.price ?? 620}
                        onChange={(e) => updateItem(idx, "price", Number(e.target.value))}
                        className="w-20 rounded border border-slate-200 px-2 py-1 font-semibold"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => updateItem(idx, "allow_borrow", !it.allow_borrow)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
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
                const ok = await saveInventoryToDb(items, currentAccount.id);
                if (ok) {
                  setSaved(true);
                  await refreshIndexed();
                  onNotify?.(`Saved ${items.length} parts to ${currentAccount.name}'s Blind Private Index.`);
                }
              }}
              className="px-5 py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs sm:text-sm font-semibold shadow-sm"
            >
              Save to Blind Private Index
            </button>
          </div>
        </div>
      )}

      {/* Factory's Currently Indexed Private Items */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#2563EB]" />
            <h2 className="text-sm font-bold text-[#0F172A]">
              Your Private Indexed Inventory ({indexedItems.length} SKUs)
            </h2>
          </div>
          <span className="text-[11px] font-mono text-slate-500">OWNER-ONLY VIEW</span>
        </div>
        <div className="divide-y divide-slate-100">
          {indexedItems.length === 0 ? (
            <div className="p-5 text-xs text-slate-500">No items indexed for this factory yet.</div>
          ) : (
            indexedItems.map((it, idx) => (
              <div key={idx} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold text-[#0F172A]">
                    {it.brand} {it.part_code}
                  </span>{" "}
                  — <span className="text-slate-600">{it.part_name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono font-semibold text-slate-700">Qty: {it.qty}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                    {it.allow_borrow ? "Borrow Ready" : "Buy Only"}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Privacy Audit Modal */}
      {privacyModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-sm text-[#0F172A]">
                <ShieldCheck className="w-5 h-5 text-[#2563EB]" />
                Blind Private Index · Privacy Audit
              </div>
              <button onClick={() => setPrivacyModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid sm:grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl border border-red-200 bg-red-50/60 p-4 space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-red-900">
                  <EyeOff className="w-4 h-4" /> What Competitors See
                </div>
                <p className="text-red-800">
                  <strong>Hidden / Masked:</strong> Competitors NEVER see your catalog, quantities, or factory name. Search results only show:
                </p>
                <div className="font-mono bg-white border border-red-200 rounded-lg p-2.5 text-[11px] text-slate-700">
                  &ldquo;Verified MIDC Factory · 1.4 km · Borrow Ready&rdquo;
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                  <Eye className="w-4 h-4" /> What Only AI Indexes
                </div>
                <p className="text-emerald-800">
                  Encrypted spec vectors (`part_code`, `dimensions`, `equivalents`, `qty &gt; 0`) used solely for silent matching. Your name unlocks only if <strong>you</strong> click &ldquo;Yes, I Have This&rdquo;.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
