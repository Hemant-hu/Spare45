import type { SOSParseResponse, StorekeeperItem } from "../types";
import { normalizeBinLabel, normalizeRackLabel, normalizeShelfLabel } from "./storekeeperStorage";

const SYNONYMS: Record<string, string[]> = {
  patta: ["belt", "v-belt", "b-52", "b52", "fenner"],
  belt: ["v-belt", "b-52", "b52", "a-42", "fenner"],
  chharra: ["bearing", "6205", "6206", "skf", "fag", "ntn"],
  chhara: ["bearing", "6205", "6206", "skf"],
  goli: ["bearing", "6205", "6206"],
  brg: ["bearing", "6205", "6206"],
  bearing: ["bearing", "6205", "6206", "6305", "6204"],
  sensor: ["sensor", "proximity", "e2e", "omron", "autonics"],
  proximity: ["sensor", "e2e", "omron"],
  valve: ["valve", "solenoid", "2w-160-15", "smc"],
  solenoid: ["valve", "2w-160-15", "smc"],
  contactor: ["contactor", "lc1d18", "schneider", "mnx"],
  seal: ["oil seal", "tc-35-52-8", "nok"],
  "25x52x15": ["6205-2rs", "6205"],
  "30x62x16": ["6206-2rs", "6206"],
  "35x52x8": ["tc-35-52-8"],
};

const STOPWORDS = new Set([
  "kaha",
  "kahan",
  "kidhar",
  "hai",
  "hain",
  "mein",
  "me",
  "where",
  "is",
  "the",
  "a",
  "an",
  "in",
  "on",
  "of",
  "show",
  "find",
  "locate",
  "chahiye",
  "please",
  "do",
  "we",
  "have",
  "ka",
  "ki",
  "ke",
  "bhai",
  "sir",
  "parts",
  "part",
]);

function compact(val: string): string {
  return val.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function searchStorekeeperMemory(
  query: string,
  items: StorekeeperItem[]
): { results: StorekeeperItem[]; intent: "low_stock" | "pending" | "search" } {
  const q = query.trim().toLowerCase();
  if (!q) return { results: items, intent: "search" };

  if (
    q.includes("low stock") ||
    q.includes("kam") ||
    q.includes("shortage") ||
    q.includes("empty") ||
    q.includes("khali") ||
    q.includes("out of stock")
  ) {
    const low = [...items]
      .filter((i) => i.qty <= 2)
      .sort((a, b) => a.qty - b.qty);
    return { results: low, intent: "low_stock" };
  }

  if (q.includes("pending") || q.includes("unverified") || q.includes("verify")) {
    return {
      results: items.filter((i) => i.status === "pending_verification"),
      intent: "pending",
    };
  }

  const rawTokens = q
    .replace(/[^a-z0-9\-x]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));

  const expandedTokens = new Set<string>(rawTokens);
  for (const tok of rawTokens) {
    for (const [k, vals] of Object.entries(SYNONYMS)) {
      if (tok === k || tok.includes(k)) {
        vals.forEach((v) => expandedTokens.add(v));
      }
    }
  }

  const qCompact = compact(q);
  const scored: { item: StorekeeperItem; score: number }[] = [];

  for (const item of items) {
    const hay = `${item.partName} ${item.partCode} ${item.brand} ${item.room} ${item.rack} ${item.shelf} ${item.bin} ${item.notes || ""}`.toLowerCase();
    const codeCompact = compact(item.partCode);
    let score = 0;

    if (qCompact && codeCompact && qCompact.includes(codeCompact)) {
      score += 120;
    }

    for (const tok of rawTokens) {
      const tokCompact = compact(tok);
      if (tokCompact.length >= 3 && codeCompact.includes(tokCompact)) {
        score += 90;
      } else if (hay.includes(tok)) {
        score += 35;
      }
    }

    for (const syn of expandedTokens) {
      if (hay.includes(syn)) {
        score += 15;
      }
    }

    if (score > 0) {
      if (item.qty > 0) score += 10;
      if (item.status === "verified") score += 5;
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return { results: scored.map((s) => s.item), intent: "search" };
}

export interface ParsedKnowledgeDraft {
  partName: string;
  partCode: string;
  brand: string;
  qty: number;
  room: string;
  rack: string;
  shelf: string;
  bin: string;
  notes: string;
}

export function parseWorkerKnowledge(rawText: string): ParsedKnowledgeDraft {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  const rackMatch = text.match(/\brack\s*[-#:]?\s*(\d{1,2}|[A-Za-z])\b/i);
  const shelfMatch = text.match(/\bshelf\s*[-#:]?\s*([A-Za-z0-9])\b/i);
  const binMatch = text.match(/\bbin\s*[-#:]?\s*(\d{1,2}|[A-Za-z0-9])\b/i);

  const rack = rackMatch ? normalizeRackLabel(rackMatch[1]) : "Rack 01";
  const shelf = shelfMatch ? normalizeShelfLabel(shelfMatch[1]) : "Shelf A";
  const bin = binMatch ? normalizeBinLabel(binMatch[1]) : "Bin 01";

  // Extract quantity: avoid catching rack/shelf/bin/part code numbers
  let stripped = text
    .replace(/\brack\s*[-#:]?\s*(\d{1,2}|[A-Za-z])\b/gi, " ")
    .replace(/\bshelf\s*[-#:]?\s*([A-Za-z0-9])\b/gi, " ")
    .replace(/\bbin\s*[-#:]?\s*(\d{1,2}|[A-Za-z0-9])\b/gi, " ");

  let qty = 1;
  const qtyMatch =
    stripped.match(/\b(\d{1,3})\s*(?:pcs|pieces|units?|nos|x|skf|fag|ntn|fenner|omron|smc|schneider|bearings?|belts?|sensors?|valves?|contactors?|seals?)?\b/i) ||
    stripped.match(/(?:qty|quantity|count)\s*[:\-]?\s*(\d{1,3})/i);
  if (qtyMatch) {
    const candidate = Number(qtyMatch[1]);
    if (candidate >= 0 && candidate <= 999) qty = candidate;
  }

  let brand = "Generic";
  const brands: [string, string][] = [
    ["skf", "SKF"],
    ["fag", "FAG"],
    ["ntn", "NTN"],
    ["nbc", "NBC"],
    ["fenner", "Fenner"],
    ["gates", "Gates"],
    ["omron", "Omron"],
    ["smc", "SMC"],
    ["schneider", "Schneider Electric"],
    ["siemens", "Siemens"],
    ["nok", "NOK"],
  ];
  for (const [k, v] of brands) {
    if (new RegExp(`\\b${k}\\b`, "i").test(lower)) {
      brand = v;
      break;
    }
  }

  let partName = "Industrial Spare Part";
  let partCode = "PART-01";
  let room = "Main Store";

  const bearingMatch = text.toUpperCase().match(/\b(6[023]\d{2})(?:\s*[-]?\s*(2RS|2RSR|ZZ|2Z|LLU))?\b/);
  const beltMatch = text.toUpperCase().match(/\b([AB])\s*[-]?\s*(\d{2,3})\b/);

  if (bearingMatch) {
    const base = bearingMatch[1];
    const suffix = bearingMatch[2] || "2RS";
    partCode = `${base}-${suffix === "2Z" ? "ZZ" : suffix}`;
    if (brand === "Generic") brand = "SKF";
    partName = `${brand} ${partCode} Bearing`;
  } else if (beltMatch && (lower.includes("belt") || lower.includes("patta") || lower.includes("fenner"))) {
    partCode = `${beltMatch[1]}-${beltMatch[2]}`;
    if (brand === "Generic") brand = "Fenner";
    partName = `${brand} ${partCode} Belt`;
  } else if (lower.includes("sensor") || lower.includes("prox") || lower.includes("e2e") || lower.includes("omron")) {
    partCode = "E2E-X5ME1";
    if (brand === "Generic") brand = "Omron";
    partName = `${brand} ${partCode} Sensor`;
    room = "Electrical Store";
  } else if (lower.includes("valve") || lower.includes("solenoid") || lower.includes("2w-160") || lower.includes("smc")) {
    partCode = "2W-160-15";
    if (brand === "Generic") brand = "SMC";
    partName = `${brand} Solenoid Valve ${partCode}`;
  } else if (lower.includes("contactor") || lower.includes("lc1d") || lower.includes("schneider")) {
    partCode = "LC1D18";
    if (brand === "Generic") brand = "Schneider Electric";
    partName = `${brand} ${partCode} Contactor`;
    room = "Electrical Store";
  } else if (lower.includes("seal") || lower.includes("tc-35")) {
    partCode = "TC-35-52-8";
    if (brand === "Generic") brand = "NOK";
    partName = `Oil Seal ${partCode}`;
  } else {
    const codeTok = text.toUpperCase().match(/\b[A-Z0-9]{2,}-[A-Z0-9-]{2,}\b/);
    if (codeTok) partCode = codeTok[0];
    partName = text.slice(0, 48) || "Store Spare Part";
  }

  if (lower.includes("electrical")) room = "Electrical Store";
  else if (lower.includes("main store")) room = "Main Store";

  return {
    partName,
    partCode,
    brand,
    qty,
    room,
    rack,
    shelf,
    bin,
    notes: text,
  };
}

export function findLocalVerifiedMatches(
  items: StorekeeperItem[],
  sos: SOSParseResponse
): StorekeeperItem[] {
  const verified = items.filter((i) => i.status === "verified" && i.qty > 0);
  if (verified.length === 0) return [];

  const reqCompact = compact(sos.part_code);
  const reqBase = reqCompact.match(/\d{4}/)?.[0] || "";
  const eqCompacts = (sos.equivalents || []).map((e) => compact(e));

  const exact: StorekeeperItem[] = [];
  const equiv: StorekeeperItem[] = [];

  for (const item of verified) {
    const itemCompact = compact(item.partCode);
    const fullCompact = compact(`${item.brand}${item.partCode}`);
    if (reqCompact && (itemCompact === reqCompact || fullCompact === reqCompact)) {
      exact.push(item);
      continue;
    }
    const isEq = eqCompacts.some(
      (eq) => eq && (eq === itemCompact || eq === fullCompact || eq.includes(itemCompact))
    );
    const itemBase = itemCompact.match(/\d{4}/)?.[0] || "";
    if (isEq || (reqBase && itemBase && reqBase === itemBase)) {
      equiv.push(item);
    }
  }

  return [...exact, ...equiv];
}
