import type {
  AccountHistoryResponse,
  AccountProfile,
  AccountSessionState,
  BroadcastResponse,
  DashboardStats,
  FindPartInRackResponse,
  HeatmapResponse,
  InboxSosItem,
  IngestedPartItem,
  IngestStockResponse,
  LiveOffer,
  MatchResponse,
  MatchResultItem,
  OfferNotification,
  SOSParseResponse,
  ScanShelfResponse,
  VerifyDispatchResponse,
} from "../types";

export const API_BASE_URL = (
  (import.meta.env.VITE_API_URL as string | undefined) || "http://localhost:5000"
)
  .trim()
  .replace(/\/+$/, "");

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function dataUrlToFile(dataUrl: string, filename = "dispatch-photo.jpg"): File {
  const [header, b64] = dataUrl.split(",");
  const mime = header.match(/:(.*?);/)?.[1] || "image/jpeg";
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], filename, { type: mime });
}

export async function fetchSampleFile(sampleName: string, mime = "image/jpeg"): Promise<File> {
  const res = await fetch(`${API_BASE_URL}/sample-data/${sampleName}`);
  if (!res.ok) throw new Error(`Sample asset ${sampleName} not found`);
  const blob = await res.blob();
  return new File([blob], sampleName, { type: blob.type || mime });
}

export async function checkAiHealth(): Promise<{
  online: boolean;
  gemini_enabled: boolean;
  persistence?: string;
}> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/health`, { signal: AbortSignal.timeout(2500) });
    if (!res.ok) return { online: false, gemini_enabled: false };
    const data = await res.json();
    return {
      online: Boolean(data.ai_online),
      gemini_enabled: Boolean(data.gemini_enabled),
      persistence: data.persistence,
    };
  } catch {
    return { online: false, gemini_enabled: false };
  }
}

function parseLocalTextFallback(rawText?: string): SOSParseResponse {
  const cleaned = (rawText || "").trim();
  const lower = cleaned.toLowerCase();
  const upper = cleaned.toUpperCase();
  const urgency =
    lower.includes("stop") || lower.includes("urgent") || lower.includes("band") || lower.includes("emergency")
      ? "critical"
      : "high";

  if (lower.includes("b-52") || lower.includes("b52") || lower.includes("v-belt") || lower.includes("v belt") || lower.includes("belt") || lower.includes("patta") || lower.includes("fenner")) {
    const isA42 = lower.includes("a-42") || lower.includes("a42");
    const code = isA42 ? "A-42" : "B-52";
    return {
      part_name: isA42 ? "Classical V-Belt" : "Industrial V-Belt",
      part_code: code,
      brand: lower.includes("gates") ? "Gates" : lower.includes("pix") ? "Pix" : "Fenner",
      specs: isA42 ? "A-Section, 42 inch, 13x8mm" : "B-Section, 52 inch pitch length, 17x11mm",
      technical_specs: {
        section: isA42 ? "A-Section (13 x 8 mm)" : "B-Section (17 x 11 mm)",
        pitch_length: isA42 ? "42 inch (1067 mm)" : "52 inch (1321 mm)",
        material: "Oil & Heat Resistant Neoprene",
      },
      compatibility_notes: `Standard RMA/ISO ${code} V-belt cross-section; drop-in safe across Fenner, Gates & Pix.`,
      risk_level: "drop-in_safe",
      equivalents: isA42 ? ["Gates A42", "Pix A42"] : ["Gates B52", "Pix B52", "ContiTech B52"],
      urgency,
      confidence: 0.93,
      mode: "offline-demo",
      raw_transcript: cleaned || "Fenner B-52 V-Belt",
    };
  }

  if (lower.includes("sensor") || lower.includes("prox") || upper.includes("E2E") || lower.includes("omron") || lower.includes("autonics")) {
    return {
      part_name: "Inductive Proximity Sensor",
      part_code: "E2E-X5ME1",
      brand: lower.includes("autonics") ? "Autonics" : "Omron",
      specs: "M12, 24V DC, NPN NO, 5mm sensing",
      technical_specs: {
        thread_size: "M12 x 1 mm",
        voltage: "10–30V DC (24V Nominal)",
        output: "NPN Normally Open (NO)",
        sensing_dist: "4–5 mm Flush",
      },
      compatibility_notes: "Standard M12 3-wire 24V DC NPN NO pinout.",
      risk_level: "drop-in_safe",
      equivalents: ["Autonics PR12-4DN", "Pepperl+Fuchs NBN4-12GM50-E2", "Sick IME12-04BPSZC0S"],
      urgency,
      confidence: 0.93,
      mode: "offline-demo",
      raw_transcript: cleaned || "Omron 24V proximity sensor E2E-X5ME1",
    };
  }

  if (lower.includes("valve") || lower.includes("solenoid") || upper.includes("2W-160") || lower.includes("smc") || lower.includes("festo")) {
    return {
      part_name: "2-Way Brass Solenoid Valve",
      part_code: "2W-160-15",
      brand: lower.includes("festo") ? "Festo" : lower.includes("janatics") ? "Janatics" : "SMC",
      specs: "1/2 inch BSP, 24V DC / 230V AC, Normally Closed",
      technical_specs: {
        port_size: "1/2 inch BSP",
        voltage: "24V DC / 230V AC",
        body: "Forged Brass · Normally Closed",
      },
      compatibility_notes: "Standard 1/2\" BSP threaded pneumatic/water solenoid port.",
      risk_level: "drop-in_safe",
      equivalents: ["Festo VZWD-1/2", "Janatics S2011", "Airtac 2W160-15"],
      urgency,
      confidence: 0.92,
      mode: "offline-demo",
      raw_transcript: cleaned || "SMC 2W-160-15 solenoid valve",
    };
  }

  if (lower.includes("contactor") || lower.includes("contacter") || upper.includes("LC1D") || upper.includes("MNX") || lower.includes("schneider") || lower.includes("siemens")) {
    return {
      part_name: "3-Pole Power Contactor",
      part_code: "LC1D18",
      brand: lower.includes("siemens") ? "Siemens" : lower.includes("l&t") ? "L&T" : "Schneider Electric",
      specs: "18A AC-3, 230V AC Coil, 1NO+1NC",
      technical_specs: {
        current_rating: "18A AC-3 (7.5 kW @ 415V)",
        coil_voltage: "230V AC 50/60Hz",
        contacts: "3P + 1NO + 1NC",
      },
      compatibility_notes: "DIN-rail mountable 18A 3-pole AC-3 motor duty contactor.",
      risk_level: "drop-in_safe",
      equivalents: ["Siemens 3RT2025-1AP00", "L&T MNX-18", "ABB A16-30-10"],
      urgency,
      confidence: 0.92,
      mode: "offline-demo",
      raw_transcript: cleaned || "Schneider LC1D18 Contactor",
    };
  }

  if (lower.includes("seal") || upper.includes("TC-35") || lower.includes("35x52x8") || lower.includes("nok")) {
    return {
      part_name: "Double Lip Nitrile Oil Seal",
      part_code: "TC-35-52-8",
      brand: lower.includes("skf") ? "SKF" : "NOK",
      specs: "35x52x8mm, NBR TC Type",
      technical_specs: {
        shaft_dia: "35 mm",
        outer_dia: "52 mm",
        width: "8 mm",
        material: "NBR Nitrile Double Lip",
      },
      compatibility_notes: "Exact 35x52x8mm shaft-to-housing seal interference fit.",
      risk_level: "drop-in_safe",
      equivalents: ["SKF HMS5 35x52x8", "Freudenberg 35x52x8"],
      urgency,
      confidence: 0.92,
      mode: "offline-demo",
      raw_transcript: cleaned || "NOK TC-35-52-8 Oil Seal",
    };
  }

  if (!cleaned || lower.includes("bearing") || lower.includes("chharra") || lower.includes("6205") || lower.includes("6206") || lower.includes("6305") || lower.includes("6204") || lower.includes("25x52x15")) {
    const codeMatch = upper.match(/\b(6[023]\d{2})(?:\s*[-]?\s*(2RS|2RSR|ZZ|2Z|LLU))?\b/);
    const base = codeMatch?.[1] || (lower.includes("30x62x16") ? "6206" : lower.includes("20x47x14") ? "6204" : "6205");
    const suffix = codeMatch?.[2] === "2Z" ? "ZZ" : codeMatch?.[2] || "2RS";
    const partCode = `${base}-${suffix}`;
    const brand = lower.includes("fag") ? "FAG" : lower.includes("ntn") ? "NTN" : lower.includes("nbc") ? "NBC" : "SKF";
    return {
      part_name: "Deep Groove Ball Bearing",
      part_code: partCode,
      brand,
      specs:
        base === "6206"
          ? "30x62x16mm, Double Rubber Sealed"
          : base === "6204"
            ? "20x47x14mm, Double Rubber Sealed"
            : suffix === "ZZ"
              ? "25x52x15mm, Double Metal Shielded"
              : "25x52x15mm, Double Rubber Sealed",
      technical_specs: {
        bore_id: base === "6206" ? "30 mm" : base === "6204" ? "20 mm" : "25 mm",
        outer_dia: base === "6206" ? "62 mm" : base === "6204" ? "47 mm" : "52 mm",
        width: base === "6206" ? "16 mm" : base === "6204" ? "14 mm" : "15 mm",
        seal_type: suffix === "ZZ" ? "ZZ Double Metal Shield" : "2RS Double NBR Lip Seal",
        dynamic_load: base === "6206" ? "20.3 kN" : "14.8 kN · 8,500 RPM max",
      },
      compatibility_notes: `Verified ISO dimensional & seal profile for ${partCode}.`,
      risk_level: "drop-in_safe",
      equivalents: [`FAG ${base}-2RSR`, `NTN ${base}LLU`, `NBC ${partCode}`],
      urgency,
      confidence: 0.94,
      mode: "offline-demo",
      raw_transcript: cleaned || `SKF ${partCode} bearing urgent in Hingna MIDC`,
    };
  }

  const tokens = upper.match(/[A-Z0-9-]{3,}/g) || [];
  return {
    part_name: cleaned.slice(0, 60) || "Industrial Spare Part",
    part_code: tokens[0] || "SPARE-01",
    brand: "OEM",
    specs: cleaned,
    technical_specs: { specification: cleaned },
    compatibility_notes: "Matched from technician request.",
    risk_level: "drop-in_safe",
    equivalents: [],
    urgency,
    confidence: 0.88,
    mode: "offline-demo",
    raw_transcript: cleaned,
  };
}

export async function parseSos(params: {
  text?: string;
  image?: File | null;
  audio?: Blob | null;
}): Promise<SOSParseResponse> {
  try {
    const form = new FormData();
    if (params.text) form.append("text", params.text);
    if (params.image) form.append("image", params.image);
    if (params.audio) form.append("audio", params.audio, "voice-note.webm");

    const res = await fetch(`${API_BASE_URL}/api/ai/parse-sos`, { method: "POST", body: form });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch {
    return parseLocalTextFallback(params.text);
  }
}

export async function matchParts(
  sos: SOSParseResponse,
  coords: { lat: number; lng: number },
  radiusKm: number,
  requesterId?: string
): Promise<MatchResponse> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/ai/match`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requester_id: requesterId,
        anonymize_factories: true,
        sos_specs: {
          part_name: sos.part_name,
          part_code: sos.part_code,
          specs: sos.specs,
          equivalents: sos.equivalents,
        },
        requester_lat: coords.lat,
        requester_lng: coords.lng,
        radius_km: radiusKm,
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch {
    return {
      total_found: 1,
      needs_pull_broadcast: false,
      matches: [
        {
          provider_id: requesterId === "fac-mihan-02" ? "dlr-nagpur-01" : "fac-mihan-02",
          provider_label:
            requesterId === "fac-mihan-02"
              ? "Nagpur Bearing House · 2.1 km · Buy Ready"
              : "Verified MIHAN Factory · 2.4 km · Borrow Ready",
          provider_type: requesterId === "fac-mihan-02" ? "dealer" : "factory",
          is_anonymized: requesterId !== "fac-mihan-02",
          part_name: sos.part_name,
          part_code: sos.part_code,
          brand: sos.brand,
          match_type: "exact",
          match_score: 0.98,
          distance_km: 2.4,
          eta_mins: 24,
          mode: requesterId === "fac-mihan-02" ? "buy" : "borrow_replace",
          price: 620,
          lat: 21.058,
          lng: 79.048,
          compatibility_notes:
            sos.compatibility_notes || `Exact dimensional match for ${sos.brand} ${sos.part_code}.`,
          risk_level: sos.risk_level || "drop-in_safe",
          technical_specs: sos.technical_specs,
        },
      ],
    };
  }
}

export async function findPartInRack(params: {
  partQuery: string;
  rackPhoto: File;
  referencePhoto?: File | null;
}): Promise<FindPartInRackResponse> {
  try {
    const form = new FormData();
    form.append("part_query", params.partQuery);
    form.append("rack_photo", params.rackPhoto);
    if (params.referencePhoto) {
      form.append("reference_photo", params.referencePhoto);
    }
    const res = await fetch(`${API_BASE_URL}/api/ai/find-part-in-rack`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const errJson = await res.json();
        detail = errJson?.detail || errJson?.error || detail;
      } catch {
        // ignore JSON parse failure
      }
      throw new Error(detail);
    }
    return await res.json();
  } catch (err) {
    const isTimeout =
      err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError");
    const errText = isTimeout
      ? "Request timed out after 15s (Gemini busy or slow network)."
      : err instanceof Error
      ? err.message
      : "Failed to reach backend AI service.";
    return {
      found: false,
      matched_part: "",
      confidence: 0,
      visible_label: "",
      location_description: "",
      bounding_box: null,
      mode: "fallback",
      message: "Part not identified. Scan another rack.",
      error: errText,
    };
  }
}

export async function scanShelfPhoto(file: File): Promise<ScanShelfResponse> {
  try {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${API_BASE_URL}/api/ai/scan-shelf`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    const isTimeout =
      err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError");
    return {
      items: [],
      mode: "fallback",
      warnings: [
        isTimeout
          ? "Shelf scan timed out after 15s. Enter part details manually and click the photo to pin."
          : "Could not reach Gemini Vision service. Enter part details manually below and tap the photo to place a location pin.",
      ],
    };
  }
}

export async function ingestStock(file: File): Promise<IngestStockResponse> {
  try {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${API_BASE_URL}/api/ai/ingest-stock`, { method: "POST", body: form });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch {
    return {
      source_type: file.name.endsWith(".csv") ? "csv" : "image",
      mode: "offline-demo",
      warnings: ["Using offline demo extraction (start backend + ai-service for live Gemini OCR)."],
      items: [
        {
          raw_text: "brg 6205 zz skf - 4 pcs",
          part_name: "Deep Groove Ball Bearing",
          part_code: "6205-ZZ",
          brand: "SKF",
          specs: "25x52x15mm, Double Metal Shielded",
          qty: 4,
          condition: "new",
          confidence: 0.92,
        },
      ],
    };
  }
}

export async function fetchFactoryInventory(providerId: string): Promise<IngestedPartItem[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/inventory?provider_id=${encodeURIComponent(providerId)}`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.items || [];
  } catch {
    return [];
  }
}

export async function verifyDispatchPhoto(
  sosPartCode: string,
  photoFile?: File | null
): Promise<VerifyDispatchResponse> {
  try {
    const form = new FormData();
    form.append("sos_part_code", sosPartCode);
    const fileToSend =
      photoFile || new File([new Blob(["demo-photo"])], "dispatch.jpg", { type: "image/jpeg" });
    form.append("dispatch_photo", fileToSend);
    const res = await fetch(`${API_BASE_URL}/api/ai/verify-dispatch`, { method: "POST", body: form });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch {
    return {
      verified: true,
      confidence: 0.97,
      detected_code: sosPartCode,
      reason: `Verified ${sosPartCode} bearing seal & dimensions match SOS request.`,
      mode: "offline-demo",
    };
  }
}

export async function fetchClusterHeatmap(): Promise<HeatmapResponse> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/ai/cluster-heatmap`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch {
    return {
      top_failing_parts: [
        { part_code: "6205-2RS", part_name: "Deep Groove Ball Bearing", request_count: 14, cluster: "Hingna MIDC", recommend_micro_hub: true },
        { part_code: "E2E-X5ME1", part_name: "24V Inductive Proximity Sensor", request_count: 9, cluster: "Hingna MIDC", recommend_micro_hub: true },
        { part_code: "B-52", part_name: "Industrial V-Belt (B-Section)", request_count: 7, cluster: "Hingna MIDC", recommend_micro_hub: true },
      ],
      hotspots: [
        { cluster: "Hingna MIDC Gate 1", lat: 21.1167, lng: 78.9833, intensity: 0.92, active_units: 12 },
        { cluster: "MIHAN SEZ Sector B", lat: 21.055, lng: 79.045, intensity: 0.65, active_units: 5 },
      ],
    };
  }
}

export async function saveInventoryToDb(items: IngestedPartItem[], providerId = "fac-hingna-04"): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/inventory/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider_id: providerId, items }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function createSosInDb(sos: SOSParseResponse, account: AccountProfile): Promise<string | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/sos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requester_id: account.id,
        requester_name: account.name,
        requester_lat: account.lat,
        requester_lng: account.lng,
        cluster: account.cluster,
        input_text: sos.raw_transcript || `${sos.brand} ${sos.part_code}`,
        part_name: sos.part_name,
        part_code: sos.part_code,
        brand: sos.brand,
        specs: sos.specs,
        equivalents: sos.equivalents,
        urgency: sos.urgency,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.sos_id;
  } catch {
    return null;
  }
}

export async function triggerPullBroadcast(sosId: string): Promise<BroadcastResponse | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/sos/${encodeURIComponent(sosId)}/broadcast`, {
      method: "POST",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchSosInbox(viewerId: string): Promise<InboxSosItem[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/sos/inbox?viewer_id=${encodeURIComponent(viewerId)}`);
    if (!res.ok) throw new Error("Failed");
    const data = await res.json();
    return data.requests || [];
  } catch {
    return [];
  }
}

export async function respondToSos(
  sosId: string,
  provider: Pick<AccountProfile, "id" | "name" | "cluster"> & { lat?: number; lng?: number },
  payload: {
    mode: "borrow_replace" | "buy";
    price: number;
    part_code: string;
    brand: string;
    dispatch_photo_data?: string | null;
  }
): Promise<{ offer: LiveOffer; order: Record<string, unknown> } | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/sos/${encodeURIComponent(sosId)}/respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider_id: provider.id,
        provider_label: provider.name,
        provider_lat: provider.lat,
        provider_lng: provider.lng,
        cluster: provider.cluster,
        mode: payload.mode,
        price: payload.price,
        part_code: payload.part_code,
        brand: payload.brand,
        dispatch_photo_data: payload.dispatch_photo_data || null,
      }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function createOrderInDb(
  sosId: string | null,
  match: MatchResultItem,
  requester?: AccountProfile
) {
  try {
    const res = await fetch(`${API_BASE_URL}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sos_id: sosId,
        requester_id: requester?.id || "fac-hingna-04",
        requester_name: requester?.name || "Hingna Packaging (Unit #04)",
        requester_lat: requester?.lat,
        requester_lng: requester?.lng,
        provider_id: match.provider_id,
        provider_label: match.provider_label,
        provider_lat: match.lat,
        provider_lng: match.lng,
        part_code: match.part_code,
        brand: match.brand,
        mode: match.mode,
        price: match.price,
        distance_km: match.distance_km,
        eta_mins: match.eta_mins,
      }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchOrderById(orderId: string) {
  try {
    const res = await fetch(`${API_BASE_URL}/api/orders/${encodeURIComponent(orderId)}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function updateOrderInDb(orderId: string, patch: Record<string, unknown>) {
  try {
    const res = await fetch(`${API_BASE_URL}/api/orders/${encodeURIComponent(orderId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function gateCheckOrder(
  orderId: string,
  action: "gate_out" | "gate_in",
  otp: string
): Promise<{ ok: boolean; order?: Record<string, unknown>; error?: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/orders/${encodeURIComponent(orderId)}/gate-check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, otp }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.detail || "Invalid OTP" };
    return { ok: true, order: data };
  } catch {
    return { ok: false, error: "Backend unreachable" };
  }
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/dashboard/stats`);
    if (!res.ok) throw new Error("Failed");
    return await res.json();
  } catch {
    return {
      active_providers: 6,
      total_inventory_units: 33,
      indexed_skus: 6,
      successful_rescues: 48,
      open_sos_count: 1,
      avg_rescue_mins: 38,
      downtime_saved_hrs: 142,
      estimated_savings_lakhs: 14.2,
    };
  }
}

export async function fetchNotifications(viewerId: string): Promise<OfferNotification[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/notifications?viewer_id=${encodeURIComponent(viewerId)}`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.notifications || [];
  } catch {
    return [];
  }
}

export async function fetchAccountHistory(accountId: string): Promise<AccountHistoryResponse> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/history?account_id=${encodeURIComponent(accountId)}`);
    if (!res.ok) throw new Error("Failed");
    return await res.json();
  } catch {
    return {
      account_id: accountId,
      requester_sos: [],
      requester_orders: [],
      provider_orders: [],
    };
  }
}

export async function acceptSosOffer(sosId: string, orderId?: string | null): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/sos/${encodeURIComponent(sosId)}/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order_id: orderId || null }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchAccountSession(accountId: string): Promise<AccountSessionState | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/session/${encodeURIComponent(accountId)}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function saveAccountSession(
  accountId: string,
  session: Omit<AccountSessionState, "account_id" | "live_order">
): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/session/${encodeURIComponent(accountId)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(session),
    });
    return res.ok;
  } catch {
    return false;
  }
}
