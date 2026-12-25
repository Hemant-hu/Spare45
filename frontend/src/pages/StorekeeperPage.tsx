import {
  AlertTriangle,
  Archive,
  Camera,
  CheckCircle2,
  Clock,
  Database,
  Loader2,
  MapPin,
  MessageSquarePlus,
  Mic,
  Package,
  RotateCcw,
  Search,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { PhotoPinCanvas } from "../components/PhotoPinCanvas";
import { RackMapGrid } from "../components/RackMapGrid";
import { scanShelfPhoto, findPartInRack } from "../lib/api";
import { parseWorkerKnowledge, searchStorekeeperMemory } from "../lib/storekeeperSearch";
import {
  addOrUpdateStorekeeperItem,
  collectStorekeeperUnit,
  compressImageFile,
  computeStorekeeperKpis,
  loadDemoFactory,
  loadStorekeeperItems,
  markWrongLocation,
  normalizeBinLabel,
  normalizeRackLabel,
  normalizeShelfLabel,
  resetDemoFactory,
  verifyStorekeeperItem,
} from "../lib/storekeeperStorage";
import type {
  AccountProfile,
  FindPartInRackResponse,
  ShelfDetectedPart,
  StorekeeperItem,
} from "../types";

interface StorekeeperPageProps {
  currentAccount: AccountProfile;
  onNotify?: (msg: string) => void;
}

const EXAMPLE_QUERIES = [
  "6205 bearing kaha hai?",
  "B52 belt kidhar hai?",
  "Where is the proximity sensor?",
  "Show low stock parts",
];

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function StorekeeperPage({ currentAccount, onNotify }: StorekeeperPageProps) {
  const [items, setItems] = useState<StorekeeperItem[]>(() =>
    loadStorekeeperItems(currentAccount.id)
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<StorekeeperItem[] | null>(null);
  const [searchIntent, setSearchIntent] = useState<"search" | "low_stock" | "pending">("search");
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<{ rack: string; shelf: string } | null>(
    null
  );

  // Active tool panels: scan shelf or capture worker knowledge
  const [activePanel, setActivePanel] = useState<"none" | "scan" | "knowledge">("none");

  // Search microphone state
  const [listeningSearch, setListeningSearch] = useState(false);

  // Wrong-location inline correction state
  const [editingLocationId, setEditingLocationId] = useState<string | null>(null);
  const [locRoom, setLocRoom] = useState("Main Store");
  const [locRack, setLocRack] = useState("Rack 01");
  const [locShelf, setLocShelf] = useState("Shelf A");
  const [locBin, setLocBin] = useState("Bin 01");
  const [locPinX, setLocPinX] = useState<number | undefined>(undefined);
  const [locPinY, setLocPinY] = useState<number | undefined>(undefined);

  // Shelf photo scan state
  const [scanPhotoDataUrl, setScanPhotoDataUrl] = useState<string | null>(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [scanDetections, setScanDetections] = useState<ShelfDetectedPart[]>([]);
  const [scanMode, setScanMode] = useState<string | null>(null);
  const [scanConfirmed, setScanConfirmed] = useState(false);
  const [scanForm, setScanForm] = useState({
    partName: "",
    partCode: "",
    brand: "",
    qty: "1",
    room: "Main Store",
    rack: "Rack 03",
    shelf: "Shelf B",
    bin: "Bin 01",
    pinX: 50,
    pinY: 50,
  });

  // Worker knowledge capture state
  const [knowledgeText, setKnowledgeText] = useState(
    "Rack 3 shelf B mein 4 SKF 6205 bearings hain."
  );
  const [listeningKnowledge, setListeningKnowledge] = useState(false);
  const [knowledgeDraft, setKnowledgeDraft] = useState({
    partName: "",
    partCode: "",
    brand: "",
    qty: "1",
    room: "Main Store",
    rack: "Rack 03",
    shelf: "Shelf B",
    bin: "Bin 01",
    notes: "",
    parsed: false,
  });

  const rackSectionRef = useRef<HTMLDivElement | null>(null);
  const findSectionRef = useRef<HTMLDivElement | null>(null);

  // AI Visual Part Finder state (works with zero pre-existing inventory data)
  const [finderQuery, setFinderQuery] = useState("SKF 6205-2RS bearing");
  const [finderRefFile, setFinderRefFile] = useState<File | null>(null);
  const [finderRackFile, setFinderRackFile] = useState<File | null>(null);
  const [finderRackPreview, setFinderRackPreview] = useState<string | null>(null);
  const [finderLoading, setFinderLoading] = useState(false);
  const [finderResult, setFinderResult] = useState<FindPartInRackResponse | null>(null);
  const [finderManualPin, setFinderManualPin] = useState<{ x: number; y: number } | null>(null);
  const [finderSaveLoc, setFinderSaveLoc] = useState({
    room: "Main Store",
    rack: "Rack 03",
    shelf: "Shelf B",
    bin: "Bin 01",
    qty: "1",
  });

  useEffect(() => {
    const loaded = loadStorekeeperItems(currentAccount.id);
    setItems(loaded);
    setSearchResults(null);
    setSearchQuery("");
    setFocusedItemId(loaded[0]?.id || null);
    setSelectedLocation(
      loaded[0] ? { rack: loaded[0].rack, shelf: loaded[0].shelf } : null
    );
    setEditingLocationId(null);
  }, [currentAccount.id]);

  // Keep search results synced whenever underlying items change
  useEffect(() => {
    if (searchQuery.trim()) {
      const { results, intent } = searchStorekeeperMemory(searchQuery, items);
      setSearchResults(results);
      setSearchIntent(intent);
    } else {
      setSearchResults(null);
    }
  }, [items, searchQuery]);

  const kpis = computeStorekeeperKpis(items);
  const hasDemoItems = items.some((i) => i.isDemo);
  const displayedResults = searchResults !== null ? searchResults : items.slice(0, 3);
  const focusedItem =
    items.find((i) => i.id === focusedItemId) || displayedResults[0] || null;

  function runSearch(q: string) {
    setSearchQuery(q);
    const { results, intent } = searchStorekeeperMemory(q, items);
    setSearchResults(q.trim() ? results : null);
    setSearchIntent(intent);
    if (results.length > 0) {
      setFocusedItemId(results[0].id);
      setSelectedLocation({ rack: results[0].rack, shelf: results[0].shelf });
    }
  }

  function handleLoadDemo() {
    const { items: next, added } = loadDemoFactory(currentAccount.id);
    setItems(next);
    if (next.length > 0) {
      const bearing = next.find((i) => i.partCode === "6205-2RS") || next[0];
      setFocusedItemId(bearing.id);
      setSelectedLocation({ rack: bearing.rack, shelf: bearing.shelf });
    }
    onNotify?.(
      added > 0
        ? `Loaded ${added} demo factory parts for ${currentAccount.name}.`
        : "Demo factory inventory is already loaded (no duplicates added)."
    );
  }

  function handleResetDemo() {
    const kept = resetDemoFactory(currentAccount.id);
    setItems(kept);
    setFocusedItemId(kept[0]?.id || null);
    setSelectedLocation(kept[0] ? { rack: kept[0].rack, shelf: kept[0].shelf } : null);
    onNotify?.("Removed demo records. Your real uploaded factory photos & records were kept.");
  }

  function handleLocatePart(item: StorekeeperItem) {
    setFocusedItemId(item.id);
    setSelectedLocation({ rack: item.rack, shelf: item.shelf });
    rackSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    onNotify?.(`Located ${item.partCode} at ${item.room} → ${item.rack} → ${item.shelf}`);
  }

  function handleCollectPart(itemId: string) {
    const { items: next, updated } = collectStorekeeperUnit(currentAccount.id, itemId);
    setItems(next);
    if (updated) {
      setSelectedLocation({ rack: updated.rack, shelf: updated.shelf });
      onNotify?.(
        `Collected 1 unit of ${updated.partCode}. ${updated.qty} unit(s) remaining at ${updated.rack} · ${updated.shelf}.`
      );
    }
  }

  function handleVerifyPart(itemId: string) {
    const next = verifyStorekeeperItem(currentAccount.id, itemId);
    setItems(next);
    onNotify?.("Physical availability confirmed and timestamp updated!");
  }

  function startWrongLocation(item: StorekeeperItem) {
    const next = markWrongLocation(currentAccount.id, item.id);
    setItems(next);
    setEditingLocationId(item.id);
    setLocRoom(item.room);
    setLocRack(item.rack);
    setLocShelf(item.shelf);
    setLocBin(item.bin);
    setLocPinX(item.pinX);
    setLocPinY(item.pinY);
    onNotify?.("Marked pending verification. Update the correct rack/shelf or photo pin below.");
  }

  function saveCorrectedLocation(itemId: string) {
    const next = markWrongLocation(currentAccount.id, itemId, {
      room: locRoom.trim() || "Main Store",
      rack: locRack,
      shelf: locShelf,
      bin: locBin,
      pinX: locPinX,
      pinY: locPinY,
    });
    setItems(next);
    setEditingLocationId(null);
    setSelectedLocation({
      rack: normalizeRackLabel(locRack),
      shelf: normalizeShelfLabel(locShelf),
    });
    onNotify?.("Location corrected and re-verified!");
  }

  function startVoiceInput(
    onTranscript: (text: string) => void,
    setBusy: (b: boolean) => void
  ) {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      onNotify?.("Voice recognition not supported in this browser — type your query instead.");
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setBusy(true);
      rec.onresult = (ev: any) => {
        const spoken = ev.results?.[0]?.[0]?.transcript || "";
        if (spoken) onTranscript(spoken);
      };
      rec.onerror = () => setBusy(false);
      rec.onend = () => setBusy(false);
      rec.start();
    } catch {
      setBusy(false);
    }
  }

  async function handleShelfFileSelect(file: File | null) {
    if (!file) return;
    setScanLoading(true);
    setScanNotice(null);
    setScanDetections([]);
    setScanMode(null);
    setScanConfirmed(false);
    try {
      const { file: compressedFile, dataUrl } = await compressImageFile(file, 1024, 0.75);
      setScanPhotoDataUrl(dataUrl);

      const res = await scanShelfPhoto(compressedFile);
      setScanMode(res.mode);
      setScanDetections(res.items || []);

      if (res.items && res.items.length > 0) {
        const first = res.items[0];
        setScanForm((prev) => ({
          ...prev,
          partName: first.part_name,
          partCode: first.part_code,
          brand: first.brand,
          qty: String(first.qty ?? 1),
          pinX: first.pin_x,
          pinY: first.pin_y,
        }));
        setScanNotice(
          `Gemini Vision detected ${res.items.length} visible part(s). Review fields, click photo to refine pin, and confirm below.`
        );
      } else {
        setScanNotice(
          res.warnings?.[0] ||
            "Gemini could not auto-detect parts in this photo. Enter the part details manually and click the photo to pin."
        );
      }
    } finally {
      setScanLoading(false);
    }
  }

  function applyScanDetection(d: ShelfDetectedPart) {
    setScanForm((prev) => ({
      ...prev,
      partName: d.part_name,
      partCode: d.part_code,
      brand: d.brand,
      qty: String(d.qty ?? 1),
      pinX: d.pin_x,
      pinY: d.pin_y,
    }));
  }

  function handleSaveScannedPart() {
    if (!scanForm.partName.trim() && !scanForm.partCode.trim()) {
      onNotify?.("Enter a Part Name or Part Code before saving.");
      return;
    }
    if (!scanConfirmed) {
      onNotify?.("Please check the worker confirmation box before saving verified stock.");
      return;
    }
    const now = new Date().toISOString();
    const newItem: StorekeeperItem = {
      id: `scan-${Date.now()}`,
      accountId: currentAccount.id,
      partName: scanForm.partName.trim() || `${scanForm.brand || "Store"} ${scanForm.partCode}`,
      partCode: scanForm.partCode.trim().toUpperCase() || "GEN-PART",
      brand: scanForm.brand.trim() || "Generic",
      qty: Math.max(0, Number(scanForm.qty) || 1),
      room: scanForm.room.trim() || "Main Store",
      rack: normalizeRackLabel(scanForm.rack),
      shelf: normalizeShelfLabel(scanForm.shelf),
      bin: normalizeBinLabel(scanForm.bin),
      photoDataUrl: scanPhotoDataUrl,
      isDemoPhoto: false,
      pinX: scanForm.pinX,
      pinY: scanForm.pinY,
      status: Math.max(0, Number(scanForm.qty) || 1) === 0 ? "empty" : "verified",
      source: "shelf_scan",
      isDemo: false,
      notes: "Mapped via Shelf Photograph + Visual Pin",
      lastVerifiedAt: now,
      updatedAt: now,
    };
    const next = addOrUpdateStorekeeperItem(currentAccount.id, newItem);
    setItems(next);
    setFocusedItemId(newItem.id);
    setSelectedLocation({ rack: newItem.rack, shelf: newItem.shelf });
    setSearchQuery("");
    setActivePanel("none");
    setScanConfirmed(false);
    onNotify?.(`Saved ${newItem.partCode} with visual pin at ${newItem.rack} · ${newItem.shelf}!`);
  }

  function handleParseKnowledge(overrideText?: string) {
    const text = (overrideText ?? knowledgeText).trim();
    if (!text) return;
    const parsed = parseWorkerKnowledge(text);
    setKnowledgeDraft({
      partName: parsed.partName,
      partCode: parsed.partCode,
      brand: parsed.brand,
      qty: String(parsed.qty),
      room: parsed.room,
      rack: parsed.rack,
      shelf: parsed.shelf,
      bin: parsed.bin,
      notes: parsed.notes,
      parsed: true,
    });
  }

  function handleSaveKnowledge() {
    if (!knowledgeDraft.partName.trim() && !knowledgeDraft.partCode.trim()) return;
    const now = new Date().toISOString();
    const newItem: StorekeeperItem = {
      id: `know-${Date.now()}`,
      accountId: currentAccount.id,
      partName: knowledgeDraft.partName.trim() || knowledgeDraft.partCode.trim(),
      partCode: knowledgeDraft.partCode.trim().toUpperCase() || "GEN-PART",
      brand: knowledgeDraft.brand.trim() || "Generic",
      qty: Math.max(0, Number(knowledgeDraft.qty) || 1),
      room: knowledgeDraft.room.trim() || "Main Store",
      rack: normalizeRackLabel(knowledgeDraft.rack),
      shelf: normalizeShelfLabel(knowledgeDraft.shelf),
      bin: normalizeBinLabel(knowledgeDraft.bin),
      photoDataUrl: null,
      status: "pending_verification",
      source: "knowledge_capture",
      isDemo: false,
      notes: knowledgeDraft.notes,
      lastVerifiedAt: now,
      updatedAt: now,
    };
    const next = addOrUpdateStorekeeperItem(currentAccount.id, newItem);
    setItems(next);
    setFocusedItemId(newItem.id);
    setSelectedLocation({ rack: newItem.rack, shelf: newItem.shelf });
    setActivePanel("none");
    onNotify?.(
      `Captured ${newItem.partCode} as Pending Verification at ${newItem.rack} · ${newItem.shelf}.`
    );
  }

  async function handleRackFileSelect(file: File | null) {
    setFinderResult(null);
    setFinderManualPin(null);
    if (!file) {
      setFinderRackFile(null);
      setFinderRackPreview(null);
      return;
    }
    const { file: compressedFile, dataUrl } = await compressImageFile(file, 1024, 0.75);
    setFinderRackFile(compressedFile);
    setFinderRackPreview(dataUrl);
  }

  async function handleFindPartInRack() {
    if (!finderRackFile) {
      onNotify?.("Please upload a rack photograph first.");
      return;
    }
    if (!finderQuery.trim() && !finderRefFile) {
      onNotify?.("Enter a required part name/code or upload a reference photo.");
      return;
    }
    setFinderLoading(true);
    setFinderResult(null);
    setFinderManualPin(null);
    try {
      const compressedRack = (await compressImageFile(finderRackFile, 1024, 0.75)).file;
      const compressedRef = finderRefFile
        ? (await compressImageFile(finderRefFile, 1024, 0.75)).file
        : null;
      const res = await findPartInRack({
        partQuery: finderQuery.trim() || "Required spare part matching reference photo",
        rackPhoto: compressedRack,
        referencePhoto: compressedRef,
      });
      setFinderResult(res);
    } catch (err) {
      setFinderResult({
        found: false,
        matched_part: "",
        confidence: 0,
        visible_label: "",
        location_description: "",
        bounding_box: null,
        mode: "fallback",
        message: "Part not identified. Scan another rack.",
        error: err instanceof Error ? err.message : "Unexpected error analyzing rack photo.",
      });
    } finally {
      setFinderLoading(false);
    }
  }

  function handleSaveManualFinderPin() {
    if (!finderRackPreview || !finderManualPin) {
      onNotify?.("Click directly on the rack photo to place an orange pin first.");
      return;
    }
    const now = new Date().toISOString();
    const parsedFromQuery = parseWorkerKnowledge(finderQuery || "Spare Part");
    const newItem: StorekeeperItem = {
      id: `manual-pin-${Date.now()}`,
      accountId: currentAccount.id,
      partName: parsedFromQuery.partName,
      partCode: parsedFromQuery.partCode,
      brand: parsedFromQuery.brand,
      qty: Math.max(1, Number(finderSaveLoc.qty) || 1),
      room: finderSaveLoc.room.trim() || "Main Store",
      rack: normalizeRackLabel(finderSaveLoc.rack),
      shelf: normalizeShelfLabel(finderSaveLoc.shelf),
      bin: normalizeBinLabel(finderSaveLoc.bin),
      photoDataUrl: finderRackPreview,
      isDemoPhoto: false,
      pinX: finderManualPin.x,
      pinY: finderManualPin.y,
      status: "verified",
      source: "shelf_scan",
      isDemo: false,
      notes: "Manually pinned on rack photograph",
      lastVerifiedAt: now,
      updatedAt: now,
    };
    const next = addOrUpdateStorekeeperItem(currentAccount.id, newItem);
    setItems(next);
    setFocusedItemId(newItem.id);
    setSelectedLocation({ rack: newItem.rack, shelf: newItem.shelf });
    onNotify?.(`Saved manual pin for ${newItem.partCode} at ${newItem.rack} · ${newItem.shelf}!`);
  }

  function handleConfirmSaveFinderMatch() {
    if (!finderResult || !finderResult.found) return;
    const now = new Date().toISOString();
    const box = finderResult.bounding_box;
    const pinX = box ? Number(((box[1] + box[3]) / 20).toFixed(1)) : 50;
    const pinY = box ? Number(((box[0] + box[2]) / 20).toFixed(1)) : 50;
    const parsedFromQuery = parseWorkerKnowledge(
      `${finderResult.visible_label} ${finderResult.matched_part} ${finderQuery}`
    );

    const newItem: StorekeeperItem = {
      id: `finder-${Date.now()}`,
      accountId: currentAccount.id,
      partName: finderResult.matched_part || parsedFromQuery.partName,
      partCode:
        (finderResult.visible_label && !finderResult.visible_label.toLowerCase().includes("unlabeled")
          ? finderResult.visible_label.toUpperCase()
          : parsedFromQuery.partCode) || "PART-01",
      brand: parsedFromQuery.brand,
      qty: Math.max(1, Number(finderSaveLoc.qty) || 1),
      room: finderSaveLoc.room.trim() || "Main Store",
      rack: normalizeRackLabel(finderSaveLoc.rack),
      shelf: normalizeShelfLabel(finderSaveLoc.shelf),
      bin: normalizeBinLabel(finderSaveLoc.bin),
      photoDataUrl: finderRackPreview,
      isDemoPhoto: false,
      pinX,
      pinY,
      status: "verified",
      source: "shelf_scan",
      isDemo: false,
      notes: finderResult.location_description,
      lastVerifiedAt: now,
      updatedAt: now,
    };

    const next = addOrUpdateStorekeeperItem(currentAccount.id, newItem);
    setItems(next);
    setFocusedItemId(newItem.id);
    setSelectedLocation({ rack: newItem.rack, shelf: newItem.shelf });
    onNotify?.(`Saved ${newItem.partCode} to Factory Memory (${newItem.rack} · ${newItem.shelf})!`);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 lg:pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-50 border border-orange-200 text-[#F97316] text-[11px] font-bold uppercase tracking-wide">
              <Sparkles className="w-3 h-3" />
              People retire. Factory memory shouldn&apos;t.
            </span>
            <span className="text-xs font-semibold text-[#2563EB] bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
              {currentAccount.name}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">AI Storekeeper</h1>
          <p className="text-sm text-slate-500">
            Rebuild your factory&apos;s memory from zero records.
          </p>
        </div>

        {/* Prominent Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActivePanel(activePanel === "scan" ? "none" : "scan")}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs sm:text-sm font-bold shadow-sm transition"
          >
            <Camera className="w-4 h-4" />
            Scan Shelf
          </button>

          <button
            type="button"
            onClick={() => {
              const nextOpen = activePanel === "knowledge" ? "none" : "knowledge";
              setActivePanel(nextOpen);
              if (nextOpen === "knowledge" && !knowledgeDraft.parsed) {
                handleParseKnowledge(knowledgeText);
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm transition"
          >
            <MessageSquarePlus className="w-4 h-4" />
            Capture Knowledge
          </button>

          <button
            type="button"
            onClick={handleLoadDemo}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-[#0F172A] text-xs sm:text-sm font-bold shadow-sm transition"
          >
            <Database className="w-4 h-4 text-[#2563EB]" />
            Load Demo Factory
          </button>

          {hasDemoItems && (
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white hover:bg-red-50 border border-slate-200 text-slate-600 hover:text-red-600 text-xs font-semibold transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo
            </button>
          )}
        </div>
      </div>

      {/* 4 Dynamic KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Parts Identified",
            value: kpis.partsIdentified,
            sub: "Tracked inside factory",
            icon: Wrench,
            tone: "bg-blue-50 text-[#2563EB]",
          },
          {
            label: "Locations Mapped",
            value: kpis.locationsMapped,
            sub: "Unique rack shelves",
            icon: MapPin,
            tone: "bg-orange-50 text-[#F97316]",
          },
          {
            label: "Available Units",
            value: kpis.availableUnits,
            sub: "Ready for instant pickup",
            icon: Package,
            tone: "bg-emerald-50 text-[#10B981]",
          },
          {
            label: "Pending Verification",
            value: kpis.pendingVerification,
            sub: "Needs physical confirmation",
            icon: AlertTriangle,
            tone: "bg-amber-50 text-amber-600",
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex items-center gap-3.5"
            >
              <div className={`w-11 h-11 rounded-xl ${kpi.tone} flex items-center justify-center shrink-0`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-2xl font-extrabold text-[#0F172A]">{kpi.value}</div>
                <div className="text-xs font-bold text-slate-700 truncate">{kpi.label}</div>
                <div className="text-[11px] text-slate-400 truncate">{kpi.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* TOP FEATURE: AI VISUAL PART FINDER (Zero Pre-Existing Inventory Required) */}
      <section className="bg-white rounded-2xl border-2 border-emerald-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A] flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#10B981]" />
                AI Visual Part Finder
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-extrabold text-emerald-700 uppercase">
                Zero-Record Scan
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              No inventory records yet? Enter the part you need, upload a photo of any storage rack, and Gemini Vision will highlight where it is.
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-5">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              1. Required Part Name / Code
            </label>
            <input
              value={finderQuery}
              onChange={(e) => setFinderQuery(e.target.value)}
              placeholder="e.g. SKF 6205-2RS bearing"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#10B981]"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-bold text-slate-500 mb-1">
              Ref Photo (Optional)
            </label>
            <label className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 px-3 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer truncate">
              <Camera className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="truncate">{finderRefFile ? finderRefFile.name : "Upload Ref"}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setFinderRefFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              2. Storage Rack Photograph
            </label>
            <label className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-300 hover:border-[#F97316] bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-700 cursor-pointer truncate">
              <Camera className="w-4 h-4 text-[#F97316] shrink-0" />
              <span className="truncate">
                {finderRackFile ? finderRackFile.name : "Upload Rack Photo"}
              </span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleRackFileSelect(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div className="lg:col-span-2">
            <button
              type="button"
              onClick={handleFindPartInRack}
              disabled={finderLoading || !finderRackFile}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs sm:text-sm font-bold shadow-sm disabled:opacity-50 transition"
            >
              {finderLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Find Part in Rack
            </button>
          </div>
        </div>

        {/* Visual Finder Output */}
        {(finderRackPreview || finderResult) && (
          <div className="grid lg:grid-cols-12 gap-5 pt-2 items-start">
            <div className="lg:col-span-6">
              <PhotoPinCanvas
                photoDataUrl={finderRackPreview}
                boundingBox={finderResult?.found ? finderResult.bounding_box : null}
                boxLabel={
                  finderResult?.found
                    ? `${finderResult.visible_label || finderResult.matched_part} (${Math.round(
                        finderResult.confidence * 100
                      )}%)`
                    : undefined
                }
                editable={Boolean(finderRackPreview && !finderLoading && (!finderResult || !finderResult.found))}
                pinX={!finderResult?.found ? finderManualPin?.x : undefined}
                pinY={!finderResult?.found ? finderManualPin?.y : undefined}
                label={!finderResult?.found && finderManualPin ? finderQuery || "MANUAL PIN" : undefined}
                onPlacePin={(x, y) => setFinderManualPin({ x, y })}
                heightClass="h-64"
              />
            </div>

            <div className="lg:col-span-6 space-y-3">
              {finderLoading && (
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs font-semibold text-[#2563EB] flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Compressing photo &amp; analyzing rack with Gemini Vision (15s max)...
                </div>
              )}

              {!finderLoading && finderResult && !finderResult.found && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-red-800">
                      <AlertTriangle className="w-4 h-4" />
                      Part not identified. Scan another rack.
                    </div>
                    {finderResult.error && (
                      <div className="text-xs font-mono bg-white/90 border border-red-200 text-red-800 rounded-lg px-2.5 py-1.5">
                        {finderResult.error}
                      </div>
                    )}
                    <p className="text-xs text-red-700">
                      Manual pinning enabled: click directly on the rack photo on the left to drop an orange pin and save the part location manually.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <input
                      value={finderSaveLoc.room}
                      onChange={(e) => setFinderSaveLoc((p) => ({ ...p, room: e.target.value }))}
                      placeholder="Room"
                      className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={finderSaveLoc.rack}
                      onChange={(e) => setFinderSaveLoc((p) => ({ ...p, rack: e.target.value }))}
                      placeholder="Rack 03"
                      className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={finderSaveLoc.shelf}
                      onChange={(e) => setFinderSaveLoc((p) => ({ ...p, shelf: e.target.value }))}
                      placeholder="Shelf B"
                      className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={finderSaveLoc.bin}
                      onChange={(e) => setFinderSaveLoc((p) => ({ ...p, bin: e.target.value }))}
                      placeholder="Bin 01"
                      className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      value={finderSaveLoc.qty}
                      onChange={(e) => setFinderSaveLoc((p) => ({ ...p, qty: e.target.value }))}
                      placeholder="Qty"
                      className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={!finderManualPin}
                    onClick={handleSaveManualFinderPin}
                    className="w-full py-2.5 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs sm:text-sm font-bold shadow-sm disabled:opacity-45 transition"
                  >
                    {finderManualPin
                      ? `Save Manual Pin (X ${finderManualPin.x}% · Y ${finderManualPin.y}%) to Factory Memory`
                      : "Click Rack Photo to Place Manual Pin"}
                  </button>
                </div>
              )}

              {!finderLoading && finderResult && finderResult.found && (
                <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#10B981] text-white text-[11px] font-extrabold uppercase">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Possible Match Found
                    </span>
                    <span className="font-mono text-xs font-extrabold text-emerald-800">
                      {Math.round(finderResult.confidence * 100)}% confidence
                    </span>
                  </div>

                  <div>
                    <div className="text-base font-extrabold text-[#0F172A]">
                      {finderResult.matched_part}
                    </div>
                    <div className="text-xs font-mono font-bold text-[#2563EB] mt-0.5">
                      Detected Label: {finderResult.visible_label || "Visual match"}
                    </div>
                    <div className="text-xs font-semibold text-emerald-900 mt-1 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#F97316]" />
                      {finderResult.location_description}
                    </div>
                  </div>

                  <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    Physical confirmation required before exact identification. Confirm rack/shelf below to save to Factory Memory:
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <input
                      value={finderSaveLoc.room}
                      onChange={(e) => setFinderSaveLoc((p) => ({ ...p, room: e.target.value }))}
                      placeholder="Room"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={finderSaveLoc.rack}
                      onChange={(e) => setFinderSaveLoc((p) => ({ ...p, rack: e.target.value }))}
                      placeholder="Rack 03"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={finderSaveLoc.shelf}
                      onChange={(e) => setFinderSaveLoc((p) => ({ ...p, shelf: e.target.value }))}
                      placeholder="Shelf B"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={finderSaveLoc.bin}
                      onChange={(e) => setFinderSaveLoc((p) => ({ ...p, bin: e.target.value }))}
                      placeholder="Bin 01"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      value={finderSaveLoc.qty}
                      onChange={(e) => setFinderSaveLoc((p) => ({ ...p, qty: e.target.value }))}
                      placeholder="Qty"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmSaveFinderMatch}
                    className="w-full py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs sm:text-sm font-bold shadow-sm transition"
                  >
                    Confirm &amp; Save to Factory Memory
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Drawer Panel A: Shelf Photo Scanning + Visual Pin */}
      {activePanel === "scan" && (
        <div className="bg-white rounded-2xl border-2 border-orange-200 p-5 sm:p-6 shadow-md space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-[#0F172A] flex items-center gap-2">
                <Camera className="w-5 h-5 text-[#F97316]" />
                Scan Shelf Photograph &amp; Place Visual Location Pin
              </h2>
              <p className="text-xs text-slate-500">
                Upload a real shelf photo. Gemini Vision detects visible parts when available, or enter fields manually and click the photo to drop an orange pin.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel("none")}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Close
            </button>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Left: Upload + Clickable Pin Canvas */}
            <div className="lg:col-span-6 space-y-3">
              <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border-2 border-dashed border-slate-300 hover:border-[#F97316] bg-slate-50 cursor-pointer transition">
                <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-slate-700">
                  {scanLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#F97316]" />
                  ) : (
                    <Camera className="w-4 h-4 text-[#F97316]" />
                  )}
                  <span>
                    {scanLoading
                      ? "Scanning shelf with Gemini Vision..."
                      : scanPhotoDataUrl
                      ? "Change Shelf Photograph"
                      : "Upload or Capture Shelf Photograph"}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-[#2563EB]">JPG / PNG</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => handleShelfFileSelect(e.target.files?.[0] || null)}
                />
              </label>

              {scanNotice && (
                <div
                  className={`rounded-xl px-3.5 py-2.5 text-xs border ${
                    scanDetections.length > 0
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-amber-50 border-amber-200 text-amber-800"
                  }`}
                >
                  <span className="font-bold mr-1">
                    {scanMode === "gemini" ? "Gemini Vision:" : "Manual Assist:"}
                  </span>
                  {scanNotice}
                </div>
              )}

              {scanDetections.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase text-slate-500">
                    Detected Parts (click to pre-fill):
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {scanDetections.map((d, idx) => (
                      <button
                        key={`${d.part_code}-${idx}`}
                        type="button"
                        onClick={() => applyScanDetection(d)}
                        className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-bold text-[#2563EB]"
                      >
                        {d.brand} {d.part_code} ({d.qty}) · {Math.round(d.confidence * 100)}%
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <PhotoPinCanvas
                photoDataUrl={scanPhotoDataUrl}
                pinX={scanForm.pinX}
                pinY={scanForm.pinY}
                editable={Boolean(scanPhotoDataUrl)}
                label={scanForm.partCode || "PIN"}
                onPlacePin={(x, y) => setScanForm((p) => ({ ...p, pinX: x, pinY: y }))}
                heightClass="h-64"
              />
            </div>

            {/* Right: Editable Structured Fields + Confirmation */}
            <div className="lg:col-span-6 space-y-3 bg-slate-50 rounded-xl border border-slate-200 p-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Part Name</label>
                  <input
                    value={scanForm.partName}
                    onChange={(e) => setScanForm((p) => ({ ...p, partName: e.target.value }))}
                    placeholder="e.g. SKF 6205-2RS Bearing"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Part Code</label>
                  <input
                    value={scanForm.partCode}
                    onChange={(e) => setScanForm((p) => ({ ...p, partCode: e.target.value }))}
                    placeholder="e.g. 6205-2RS"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Brand</label>
                  <input
                    value={scanForm.brand}
                    onChange={(e) => setScanForm((p) => ({ ...p, brand: e.target.value }))}
                    placeholder="e.g. SKF"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Quantity</label>
                  <input
                    type="number"
                    min={0}
                    value={scanForm.qty}
                    onChange={(e) => setScanForm((p) => ({ ...p, qty: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Room</label>
                  <input
                    value={scanForm.room}
                    onChange={(e) => setScanForm((p) => ({ ...p, room: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Rack</label>
                  <input
                    value={scanForm.rack}
                    onChange={(e) => setScanForm((p) => ({ ...p, rack: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Shelf</label>
                  <input
                    value={scanForm.shelf}
                    onChange={(e) => setScanForm((p) => ({ ...p, shelf: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Bin</label>
                  <input
                    value={scanForm.bin}
                    onChange={(e) => setScanForm((p) => ({ ...p, bin: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 bg-white border border-slate-200 rounded-xl p-3 cursor-pointer text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={scanConfirmed}
                  onChange={(e) => setScanConfirmed(e.target.checked)}
                  className="mt-0.5 accent-[#10B981]"
                />
                <span>
                  <span className="font-bold text-[#0F172A]">Worker Confirmation:</span> I physically verified this part, quantity, and visual shelf pin.
                </span>
              </label>

              <button
                type="button"
                onClick={handleSaveScannedPart}
                disabled={!scanConfirmed}
                className="w-full py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs sm:text-sm font-bold disabled:opacity-45 transition"
              >
                Save Verified Part &amp; Pin to Factory Memory
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drawer Panel B: Worker Knowledge Capture */}
      {activePanel === "knowledge" && (
        <div className="bg-white rounded-2xl border-2 border-blue-200 p-5 sm:p-6 shadow-md space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-[#0F172A] flex items-center gap-2">
                <MessageSquarePlus className="w-5 h-5 text-[#2563EB]" />
                Capture Worker Knowledge (Voice or Hinglish Note)
              </h2>
              <p className="text-xs text-slate-500">
                Record what senior technicians know in their head before it walks out the door. Saved as Pending Verification until checked physically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel("none")}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Close
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              value={knowledgeText}
              onChange={(e) => setKnowledgeText(e.target.value)}
              placeholder="e.g. Rack 3 shelf B mein 4 SKF 6205 bearings hain."
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
            <button
              type="button"
              onClick={() =>
                startVoiceInput((spoken) => {
                  setKnowledgeText(spoken);
                  handleParseKnowledge(spoken);
                }, setListeningKnowledge)
              }
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs font-bold ${
                listeningKnowledge
                  ? "bg-red-50 border-red-300 text-red-600 animate-pulse"
                  : "bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Mic className="w-4 h-4" />
              {listeningKnowledge ? "Listening..." : "Speak"}
            </button>
            <button
              type="button"
              onClick={() => handleParseKnowledge()}
              className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs sm:text-sm font-bold"
            >
              Extract Fields
            </button>
          </div>

          <div className="grid sm:grid-cols-4 gap-3 bg-slate-50 rounded-xl border border-slate-200 p-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Part Name</label>
              <input
                value={knowledgeDraft.partName}
                onChange={(e) => setKnowledgeDraft((p) => ({ ...p, partName: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Part Code</label>
              <input
                value={knowledgeDraft.partCode}
                onChange={(e) => setKnowledgeDraft((p) => ({ ...p, partCode: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Brand</label>
              <input
                value={knowledgeDraft.brand}
                onChange={(e) => setKnowledgeDraft((p) => ({ ...p, brand: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Qty</label>
              <input
                type="number"
                min={0}
                value={knowledgeDraft.qty}
                onChange={(e) => setKnowledgeDraft((p) => ({ ...p, qty: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Room</label>
              <input
                value={knowledgeDraft.room}
                onChange={(e) => setKnowledgeDraft((p) => ({ ...p, room: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Rack</label>
              <input
                value={knowledgeDraft.rack}
                onChange={(e) => setKnowledgeDraft((p) => ({ ...p, rack: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Shelf</label>
              <input
                value={knowledgeDraft.shelf}
                onChange={(e) => setKnowledgeDraft((p) => ({ ...p, shelf: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Bin</label>
              <input
                value={knowledgeDraft.bin}
                onChange={(e) => setKnowledgeDraft((p) => ({ ...p, bin: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveKnowledge}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-bold shadow-sm"
            >
              Save as Pending Verification
            </button>
          </div>
        </div>
      )}

      {/* SECTION 1: FIND A PART (ASK AI STOREKEEPER) */}
      <section ref={findSectionRef} className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-[#0F172A]">Find a Part · Ask AI Storekeeper</h2>
              <p className="text-xs text-slate-500">
                Ask in Hinglish or English — matches codes, shop-floor terms, and low-stock queries instantly.
              </p>
            </div>
            {searchResults !== null && (
              <button
                type="button"
                onClick={() => runSearch("")}
                className="text-xs font-bold text-[#2563EB] hover:underline"
              >
                Clear search
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => runSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && runSearch(searchQuery)}
                placeholder='Ask e.g. "6205 bearing kaha hai?" or "Show low stock parts"'
                className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#F97316]"
              />
            </div>

            <button
              type="button"
              onClick={() => startVoiceInput((spoken) => runSearch(spoken), setListeningSearch)}
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border text-xs sm:text-sm font-bold ${
                listeningSearch
                  ? "bg-red-50 border-red-300 text-red-600 animate-pulse"
                  : "bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100"
              }`}
              title="Voice Search"
            >
              <Mic className="w-4 h-4 text-[#F97316]" />
              {listeningSearch ? "Listening..." : "Voice"}
            </button>

            <button
              type="button"
              onClick={() => runSearch(searchQuery)}
              className="px-5 py-3 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs sm:text-sm font-bold shadow-sm"
            >
              Search Factory
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-400">Try:</span>
            {EXAMPLE_QUERIES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => runSearch(q)}
                className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-orange-50 hover:text-[#F97316] text-slate-700 font-medium transition"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Empty State if no items at all */}
        {items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-3">
            <Archive className="w-9 h-9 text-slate-400 mx-auto" />
            <div className="text-sm font-bold text-[#0F172A]">
              No factory memory stored for {currentAccount.name} yet
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Click <strong>Load Demo Factory</strong> to test instant Hinglish search &amp; interactive rack highlighting, or upload a real shelf photo using <strong>Scan Shelf</strong>.
            </p>
            <button
              type="button"
              onClick={handleLoadDemo}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs font-bold"
            >
              <Database className="w-4 h-4" />
              Load Demo Factory
            </button>
          </div>
        ) : displayedResults.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
            No matching parts found inside {currentAccount.name} for &ldquo;{searchQuery}&rdquo;.
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            {/* Search Result Cards */}
            <div className="lg:col-span-7 space-y-3">
              {searchResults !== null && (
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                  {searchIntent === "low_stock"
                    ? `Low Stock & Empty Parts (${displayedResults.length})`
                    : `Matched Parts Inside Your Factory (${displayedResults.length})`}
                </div>
              )}

              {displayedResults.map((item) => {
                const isFocused = focusedItem?.id === item.id;
                const isEditing = editingLocationId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`bg-white rounded-2xl border p-5 shadow-sm space-y-3 transition ${
                      isFocused ? "border-[#F97316] ring-1 ring-orange-200" : "border-slate-200"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          item.qty === 0
                            ? "bg-red-50 text-red-700 border border-red-200"
                            : item.status === "pending_verification"
                            ? "bg-amber-50 text-amber-800 border border-amber-200"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {item.qty === 0
                          ? "OUT OF STOCK IN FACTORY"
                          : item.status === "pending_verification"
                          ? "PENDING VERIFICATION"
                          : "FOUND IN YOUR FACTORY"}
                      </span>

                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock className="w-3 h-3" />
                        Last verified: {formatTimestamp(item.lastVerifiedAt)}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-lg font-extrabold text-[#0F172A]">{item.partName}</h3>
                      <p className="text-xs font-mono font-bold text-[#2563EB] mt-0.5">
                        {item.room} → {item.rack} → {item.shelf} → {item.bin}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span
                        className={`font-extrabold ${
                          item.qty === 0
                            ? "text-red-600"
                            : item.qty <= 2
                            ? "text-[#F97316]"
                            : "text-[#10B981]"
                        }`}
                      >
                        {item.qty} {item.qty === 1 ? "unit" : "units"} available
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono text-slate-600">
                        {item.brand} {item.partCode}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleLocatePart(item)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold transition"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        Locate Part
                      </button>

                      <button
                        type="button"
                        disabled={item.qty <= 0}
                        onClick={() => handleCollectPart(item.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs font-bold transition disabled:opacity-40"
                      >
                        <Package className="w-3.5 h-3.5" />
                        Collect Part
                      </button>

                      <button
                        type="button"
                        onClick={() => startWrongLocation(item)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-amber-50 hover:border-amber-300 text-slate-700 text-xs font-semibold transition"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                        Wrong Location
                      </button>

                      {item.status === "pending_verification" && (
                        <button
                          type="button"
                          onClick={() => handleVerifyPart(item.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-bold transition"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verify
                        </button>
                      )}
                    </div>

                    {/* Inline Wrong-Location Correction Editor */}
                    {isEditing && (
                      <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 space-y-3">
                        <div className="text-xs font-bold text-amber-900">
                          Correct Storage Location (Click photo on right to re-pin if needed)
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <input
                            value={locRoom}
                            onChange={(e) => setLocRoom(e.target.value)}
                            placeholder="Room"
                            className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <input
                            value={locRack}
                            onChange={(e) => setLocRack(e.target.value)}
                            placeholder="Rack"
                            className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <input
                            value={locShelf}
                            onChange={(e) => setLocShelf(e.target.value)}
                            placeholder="Shelf"
                            className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <input
                            value={locBin}
                            onChange={(e) => setLocBin(e.target.value)}
                            placeholder="Bin"
                            className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => saveCorrectedLocation(item.id)}
                            className="px-3.5 py-1.5 rounded-lg bg-[#10B981] text-white text-xs font-bold"
                          >
                            Save Corrected Location
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingLocationId(null)}
                            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Original Photo with Highlighted Marker */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#0F172A] uppercase tracking-wide">
                  Visual Location Pin
                </span>
                {focusedItem && (
                  <span className="text-[11px] font-mono font-bold text-[#F97316]">
                    {focusedItem.rack} · {focusedItem.shelf} · {focusedItem.bin}
                  </span>
                )}
              </div>

              {focusedItem ? (
                <>
                  <PhotoPinCanvas
                    photoDataUrl={focusedItem.photoDataUrl}
                    pinX={editingLocationId === focusedItem.id ? locPinX : focusedItem.pinX}
                    pinY={editingLocationId === focusedItem.id ? locPinY : focusedItem.pinY}
                    isDemoPhoto={focusedItem.isDemoPhoto}
                    editable={editingLocationId === focusedItem.id}
                    label={focusedItem.partCode}
                    onPlacePin={(x, y) => {
                      setLocPinX(x);
                      setLocPinY(y);
                    }}
                    heightClass="h-64"
                  />
                  <div className="text-xs text-slate-600">
                    <span className="font-bold text-[#0F172A]">{focusedItem.partName}</span> —{" "}
                    {focusedItem.notes || `${focusedItem.brand} ${focusedItem.partCode}`}
                  </div>
                </>
              ) : (
                <PhotoPinCanvas photoDataUrl={null} />
              )}
            </div>
          </div>
        )}
      </section>

      {/* SECTION 2: VISUAL RACK MAP */}
      <section ref={rackSectionRef}>
        <RackMapGrid
          items={items}
          selectedLocation={selectedLocation}
          highlightedItemId={focusedItem?.id}
          onSelectCell={(rack, shelf) => setSelectedLocation({ rack, shelf })}
          onCollectItem={handleCollectPart}
          onVerifyItem={handleVerifyPart}
          onLocateItem={(it) => {
            setFocusedItemId(it.id);
            findSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }}
        />
      </section>

      {/* SECTION 3: FACTORY MEMORY LEDGER */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-[#0F172A]">
              Factory Memory ({items.length})
            </h2>
            <p className="text-xs text-slate-500">
              Persistent local storekeeper memory for {currentAccount.name}.
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            Account-scoped persistence active
          </span>
        </div>

        {items.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Empty ledger. Scan a shelf photo, capture worker knowledge, or click Load Demo Factory.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Part</th>
                  <th className="px-4 py-3 font-semibold">Location</th>
                  <th className="px-4 py-3 font-semibold">Qty</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((it) => (
                  <tr key={it.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#0F172A]">{it.partName}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {it.brand} · {it.partCode}
                        {it.isDemo ? " · Demo" : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#2563EB] font-semibold">
                      {it.room} → {it.rack} → {it.shelf} → {it.bin}
                    </td>
                    <td className="px-4 py-3 font-extrabold text-[#0F172A]">{it.qty}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          it.qty === 0
                            ? "bg-red-100 text-red-700"
                            : it.status === "pending_verification"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {it.qty === 0
                          ? "Empty"
                          : it.status === "pending_verification"
                          ? "Pending Verification"
                          : "Verified"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleLocatePart(it)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#0F172A]"
                        >
                          Locate
                        </button>
                        <button
                          type="button"
                          disabled={it.qty <= 0}
                          onClick={() => handleCollectPart(it.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#F97316] hover:bg-orange-600 text-white text-xs font-bold disabled:opacity-40"
                        >
                          Collect
                        </button>
                        {it.status === "pending_verification" && (
                          <button
                            type="button"
                            onClick={() => handleVerifyPart(it.id)}
                            className="px-2.5 py-1 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-bold"
                          >
                            Verify
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
