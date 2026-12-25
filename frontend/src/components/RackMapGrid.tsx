import { AlertTriangle, CheckCircle2, MapPin, Package } from "lucide-react";
import type { StorekeeperItem } from "../types";

interface RackMapGridProps {
  items: StorekeeperItem[];
  selectedLocation: { rack: string; shelf: string } | null;
  highlightedItemId?: string | null;
  onSelectCell: (rack: string, shelf: string) => void;
  onCollectItem: (itemId: string) => void;
  onVerifyItem: (itemId: string) => void;
  onLocateItem: (item: StorekeeperItem) => void;
}

const BASE_RACKS = ["Rack 01", "Rack 02", "Rack 03", "Rack 04", "Rack 05"];
const BASE_SHELVES = ["Shelf A", "Shelf B", "Shelf C"];

type CellTone = "selected" | "available" | "pending" | "empty" | "unscanned";

function getCellTone(
  cellItems: StorekeeperItem[],
  isSelected: boolean
): { tone: CellTone; classes: string; dot: string; label: string } {
  if (isSelected) {
    return {
      tone: "selected",
      classes:
        "bg-orange-50 border-2 border-[#F97316] text-[#0F172A] ring-2 ring-[#F97316]/35 animate-pulse shadow-sm",
      dot: "bg-[#F97316]",
      label: "Located",
    };
  }
  if (cellItems.length === 0) {
    return {
      tone: "unscanned",
      classes: "bg-slate-50 border border-slate-200 text-slate-400 hover:border-slate-300",
      dot: "bg-slate-300",
      label: "Unscanned",
    };
  }
  const hasPending = cellItems.some((i) => i.status === "pending_verification");
  const totalUnits = cellItems.reduce((sum, i) => sum + Math.max(0, i.qty), 0);

  if (totalUnits === 0) {
    return {
      tone: "empty",
      classes: "bg-red-50 border border-red-300 text-red-900 hover:border-red-400",
      dot: "bg-red-500",
      label: "Empty",
    };
  }
  if (hasPending) {
    return {
      tone: "pending",
      classes: "bg-amber-50 border border-amber-300 text-amber-900 hover:border-amber-400",
      dot: "bg-amber-500",
      label: "Pending",
    };
  }
  return {
    tone: "available",
    classes: "bg-emerald-50 border border-emerald-300 text-emerald-950 hover:border-emerald-400",
    dot: "bg-[#10B981]",
    label: "Available",
  };
}

export function RackMapGrid({
  items,
  selectedLocation,
  highlightedItemId,
  onSelectCell,
  onCollectItem,
  onVerifyItem,
  onLocateItem,
}: RackMapGridProps) {
  const rackSet = new Set<string>(BASE_RACKS);
  const shelfSet = new Set<string>(BASE_SHELVES);
  for (const it of items) {
    if (it.rack) rackSet.add(it.rack);
    if (it.shelf) shelfSet.add(it.shelf);
  }
  const racks = Array.from(rackSet).sort();
  const shelves = Array.from(shelfSet).sort();

  const selectedCellItems = selectedLocation
    ? items.filter(
        (i) =>
          i.rack.toLowerCase() === selectedLocation.rack.toLowerCase() &&
          i.shelf.toLowerCase() === selectedLocation.shelf.toLowerCase()
      )
    : [];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#0F172A] flex items-center gap-2">
            <Package className="w-4 h-4 text-[#2563EB]" />
            Visual Rack Map
          </h2>
          <p className="text-xs text-slate-500">
            Click any compartment to inspect stored spare parts and bin quantities.
          </p>
        </div>

        {/* Status Legend */}
        <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" /> Available
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F97316]" /> Selected
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Pending
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300" /> Unscanned
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Empty
          </span>
        </div>
      </div>

      {/* Industrial Storage Rack Grid */}
      <div className="overflow-x-auto pb-1">
        <div
          className="grid gap-3 min-w-[640px]"
          style={{ gridTemplateColumns: `repeat(${racks.length}, minmax(0, 1fr))` }}
        >
          {racks.map((rack) => (
            <div
              key={rack}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-200">
                <span className="font-mono text-xs font-extrabold text-[#0F172A]">{rack}</span>
                <span className="text-[10px] font-mono text-slate-400">
                  {items.filter((i) => i.rack === rack).reduce((s, i) => s + Math.max(0, i.qty), 0)}u
                </span>
              </div>

              <div className="grid grid-rows-3 gap-2">
                {shelves.map((shelf) => {
                  const cellItems = items.filter(
                    (i) => i.rack === rack && i.shelf === shelf
                  );
                  const isSelected =
                    selectedLocation?.rack === rack && selectedLocation?.shelf === shelf;
                  const meta = getCellTone(cellItems, isSelected);
                  const totalUnits = cellItems.reduce((s, i) => s + Math.max(0, i.qty), 0);

                  return (
                    <button
                      key={`${rack}-${shelf}`}
                      type="button"
                      onClick={() => onSelectCell(rack, shelf)}
                      className={`text-left rounded-lg p-2.5 transition min-h-[74px] flex flex-col justify-between ${meta.classes}`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[11px] font-bold">{shelf}</span>
                        <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                      </div>

                      {cellItems.length > 0 ? (
                        <div className="space-y-0.5 mt-1">
                          <div className="text-[11px] font-bold truncate">
                            {cellItems[0].partCode}
                          </div>
                          <div className="text-[10px] opacity-80">
                            {totalUnits} {totalUnits === 1 ? "unit" : "units"}
                            {cellItems.length > 1 ? ` · +${cellItems.length - 1} more` : ""}
                          </div>
                        </div>
                      ) : (
                        <div className="text-[10px] font-medium opacity-75 mt-1">Unscanned</div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Selected Shelf Inspector */}
      {selectedLocation && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A] uppercase tracking-wide">
              <MapPin className="w-4 h-4 text-[#F97316]" />
              {selectedLocation.rack} · {selectedLocation.shelf} Contents ({selectedCellItems.length})
            </div>
          </div>

          {selectedCellItems.length === 0 ? (
            <p className="text-xs text-slate-500">
              This compartment has not been scanned yet. Use &ldquo;Scan Shelf&rdquo; or &ldquo;Capture Knowledge&rdquo; to map parts here.
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {selectedCellItems.map((it) => {
                const isFocused = highlightedItemId === it.id;
                return (
                  <div
                    key={it.id}
                    className={`bg-white rounded-xl border p-3.5 space-y-2 shadow-sm ${
                      isFocused ? "border-[#F97316] ring-1 ring-orange-200" : "border-slate-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-extrabold text-[#0F172A]">{it.partName}</div>
                        <div className="text-[11px] font-mono text-[#2563EB] font-semibold">
                          {it.brand} · {it.partCode} · {it.bin}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          it.qty === 0
                            ? "bg-red-100 text-red-700"
                            : it.status === "pending_verification"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {it.qty === 0 ? "Empty" : `${it.qty} avail`}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onLocateItem(it)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-[#0F172A]"
                      >
                        View Photo Pin
                      </button>
                      <button
                        type="button"
                        disabled={it.qty <= 0}
                        onClick={() => onCollectItem(it.id)}
                        className="px-2.5 py-1 rounded-lg bg-[#F97316] hover:bg-orange-600 text-white text-[11px] font-bold disabled:opacity-40"
                      >
                        Collect 1
                      </button>
                      {it.status === "pending_verification" && (
                        <button
                          type="button"
                          onClick={() => onVerifyItem(it.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-white text-[11px] font-bold"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Verify
                        </button>
                      )}
                      {it.status === "pending_verification" && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-amber-700 font-semibold">
                          <AlertTriangle className="w-3 h-3" /> Unverified
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
