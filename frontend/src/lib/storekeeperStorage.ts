import type { StorekeeperItem } from "../types";
import { createDemoStorekeeperItems } from "./storekeeperDemo";

const STORAGE_PREFIX = "spare45_storekeeper_v1_";

export function normalizeRackLabel(raw: string): string {
  const m = raw.trim().match(/(?:rack\s*[-#:]?\s*)?(\d{1,2}|[A-Za-z0-9]+)/i);
  if (!m) return "Rack 01";
  const token = m[1];
  if (/^\d+$/.test(token)) return `Rack ${token.padStart(2, "0")}`;
  return `Rack ${token.toUpperCase()}`;
}

export function normalizeShelfLabel(raw: string): string {
  const m = raw.trim().match(/(?:shelf\s*[-#:]?\s*)?([A-Za-z0-9]+)/i);
  if (!m) return "Shelf A";
  return `Shelf ${m[1].toUpperCase()}`;
}

export function normalizeBinLabel(raw: string): string {
  const clean = raw.trim();
  if (!clean) return "Bin 01";
  const m = clean.match(/(?:bin\s*[-#:]?\s*)?(\d{1,2}|[A-Za-z0-9]+)/i);
  if (!m) return clean;
  const token = m[1];
  if (/^\d+$/.test(token)) return `Bin ${token.padStart(2, "0")}`;
  return `Bin ${token.toUpperCase()}`;
}

export function loadStorekeeperItems(accountId: string): StorekeeperItem[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${accountId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStorekeeperItems(accountId: string, items: StorekeeperItem[]): void {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${accountId}`, JSON.stringify(items));
  } catch (err) {
    console.warn("Storekeeper storage quota warning:", err);
  }
}

export function loadDemoFactory(accountId: string): { items: StorekeeperItem[]; added: number } {
  const existing = loadStorekeeperItems(accountId);
  const existingIds = new Set(existing.map((i) => i.id));
  const demoItems = createDemoStorekeeperItems(accountId).filter((d) => !existingIds.has(d.id));
  if (demoItems.length === 0) {
    return { items: existing, added: 0 };
  }
  const next = [...demoItems, ...existing];
  saveStorekeeperItems(accountId, next);
  return { items: next, added: demoItems.length };
}

export function resetDemoFactory(accountId: string): StorekeeperItem[] {
  const existing = loadStorekeeperItems(accountId);
  const kept = existing.filter((i) => !i.isDemo);
  saveStorekeeperItems(accountId, kept);
  return kept;
}

export function addOrUpdateStorekeeperItem(
  accountId: string,
  item: StorekeeperItem
): StorekeeperItem[] {
  const existing = loadStorekeeperItems(accountId);
  const idx = existing.findIndex((i) => i.id === item.id);
  const normalized: StorekeeperItem = {
    ...item,
    accountId,
    rack: normalizeRackLabel(item.rack),
    shelf: normalizeShelfLabel(item.shelf),
    bin: normalizeBinLabel(item.bin),
    qty: Math.max(0, Number(item.qty) || 0),
    status: Math.max(0, Number(item.qty) || 0) === 0 ? "empty" : item.status,
    updatedAt: new Date().toISOString(),
  };
  const next = idx >= 0 ? existing.map((it, i) => (i === idx ? normalized : it)) : [normalized, ...existing];
  saveStorekeeperItems(accountId, next);
  return next;
}

export function collectStorekeeperUnit(
  accountId: string,
  itemId: string
): { items: StorekeeperItem[]; updated: StorekeeperItem | null } {
  const existing = loadStorekeeperItems(accountId);
  let updatedItem: StorekeeperItem | null = null;
  const now = new Date().toISOString();
  const next = existing.map((it) => {
    if (it.id !== itemId) return it;
    const nextQty = Math.max(0, it.qty - 1);
    updatedItem = {
      ...it,
      qty: nextQty,
      status: nextQty === 0 ? "empty" : it.status,
      updatedAt: now,
    };
    return updatedItem;
  });
  saveStorekeeperItems(accountId, next);
  return { items: next, updated: updatedItem };
}

export function verifyStorekeeperItem(accountId: string, itemId: string): StorekeeperItem[] {
  const existing = loadStorekeeperItems(accountId);
  const now = new Date().toISOString();
  const next = existing.map((it) => {
    if (it.id !== itemId) return it;
    return {
      ...it,
      status: it.qty === 0 ? ("empty" as const) : ("verified" as const),
      lastVerifiedAt: now,
      updatedAt: now,
    };
  });
  saveStorekeeperItems(accountId, next);
  return next;
}

export function markWrongLocation(
  accountId: string,
  itemId: string,
  correction?: { room: string; rack: string; shelf: string; bin: string; pinX?: number; pinY?: number }
): StorekeeperItem[] {
  const existing = loadStorekeeperItems(accountId);
  const now = new Date().toISOString();
  const next = existing.map((it) => {
    if (it.id !== itemId) return it;
    if (!correction) {
      return {
        ...it,
        status: "pending_verification" as const,
        updatedAt: now,
      };
    }
    return {
      ...it,
      room: correction.room || it.room,
      rack: normalizeRackLabel(correction.rack),
      shelf: normalizeShelfLabel(correction.shelf),
      bin: normalizeBinLabel(correction.bin),
      pinX: correction.pinX ?? it.pinX,
      pinY: correction.pinY ?? it.pinY,
      status: it.qty === 0 ? ("empty" as const) : ("verified" as const),
      lastVerifiedAt: now,
      updatedAt: now,
    };
  });
  saveStorekeeperItems(accountId, next);
  return next;
}

export function computeStorekeeperKpis(items: StorekeeperItem[]) {
  const partsIdentified = items.length;
  const uniqueLocations = new Set(items.map((i) => `${i.room}|${i.rack}|${i.shelf}`));
  const availableUnits = items.reduce((sum, i) => sum + Math.max(0, i.qty), 0);
  const pendingVerification = items.filter((i) => i.status === "pending_verification").length;
  return {
    partsIdentified,
    locationsMapped: uniqueLocations.size,
    availableUnits,
    pendingVerification,
  };
}

export async function compressImageFile(
  file: File,
  maxDim = 1024,
  quality = 0.75
): Promise<{ file: File; dataUrl: string }> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (outFile: File, dataUrl: string) => {
      if (settled) return;
      settled = true;
      resolve({ file: outFile, dataUrl });
    };

    const timer = setTimeout(() => {
      finish(file, "");
    }, 6000);

    const reader = new FileReader();
    reader.onerror = () => {
      clearTimeout(timer);
      finish(file, "");
    };
    reader.onload = () => {
      const rawUrl = String(reader.result || "");
      const img = new Image();
      img.onerror = () => {
        clearTimeout(timer);
        finish(file, rawUrl);
      };
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          clearTimeout(timer);
          finish(file, rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const jpegDataUrl = canvas.toDataURL("image/jpeg", quality);
        canvas.toBlob(
          (blob) => {
            clearTimeout(timer);
            if (!blob) {
              finish(file, jpegDataUrl);
              return;
            }
            const cleanName = file.name.replace(/\.[^.]+$/, "") + ".jpg";
            finish(new File([blob], cleanName, { type: "image/jpeg" }), jpegDataUrl);
          },
          "image/jpeg",
          quality
        );
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function compressImageToDataUrl(file: File, maxDim = 1024, quality = 0.75): Promise<string> {
  const { dataUrl } = await compressImageFile(file, maxDim, quality);
  return dataUrl;
}
