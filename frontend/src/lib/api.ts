import type {
  AccountHistoryResponse,
  AccountProfile,
  HeatmapResponse,
  InboxSosItem,
  IngestedPartItem,
  IngestStockResponse,
  LiveOffer,
  MatchResponse,
  MatchResultItem,
  OfferNotification,
  SOSParseResponse,
  VerifyDispatchResponse,
} from "../types";

const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) || "http://localhost:5000";

export async function checkAiHealth(): Promise<{ online: boolean; gemini_enabled: boolean }> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/health`, { signal: AbortSignal.timeout(2500) });
    if (!res.ok) return { online: false, gemini_enabled: false };
    const data = await res.json();
    return { online: true, gemini_enabled: Boolean(data.gemini_enabled) };
  } catch {
    return { online: false, gemini_enabled: false };
  }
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
    return {
      part_name: "Deep Groove Ball Bearing",
      part_code: "6205-2RS",
      brand: "SKF",
      specs: "25x52x15mm, Double Rubber Sealed",
      equivalents: ["FAG 6205-2RSR", "NTN 6205LLU", "NBC 6205-2RS"],
      urgency: "critical",
      confidence: 0.94,
      mode: "offline-demo",
      raw_transcript: params.text || "SKF 6205-2RS bearing urgent in Hingna MIDC",
    };
  }
}

export async function matchParts(
  sos: SOSParseResponse,
  coords: { lat: number; lng: number },
  radiusKm: number
): Promise<MatchResponse> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/ai/match`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sos_specs: {
          part_name: sos.part_name,
          part_code: sos.part_code,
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
      total_found: 2,
      needs_pull_broadcast: false,
      matches: [
        {
          provider_id: "fac-hingna-04",
          provider_label: "Verified MIDC Unit #04 (Packaging)",
          provider_type: "factory",
          part_name: "Deep Groove Ball Bearing",
          part_code: "6205-2RS",
          brand: "SKF",
          match_type: "exact",
          match_score: 0.98,
          distance_km: 1.4,
          eta_mins: 24,
          mode: "borrow_replace",
          price: 620,
          lat: 21.124,
          lng: 78.991,
        },
        {
          provider_id: "dlr-nagpur-01",
          provider_label: "Nagpur Bearing House, Hingna Road",
          provider_type: "dealer",
          part_name: "Deep Groove Ball Bearing",
          part_code: "6205-2RSR",
          brand: "FAG",
          match_type: "equivalent",
          match_score: 0.94,
          distance_km: 2.8,
          eta_mins: 32,
          mode: "buy",
          price: 650,
          lat: 21.1325,
          lng: 79.002,
        },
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
      warnings: ["Using offline demo extraction (start ai-service on port 8000 for live parsing)."],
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
        {
          raw_text: "v belt b52 fenner x6",
          part_name: "Industrial V-Belt",
          part_code: "B-52",
          brand: "Fenner",
          specs: "B-Section, 52 inch",
          qty: 6,
          condition: "new",
          confidence: 0.91,
        },
      ],
    };
  }
}

export async function verifyDispatchPhoto(
  sosPartCode: string,
  photoFile?: File | null
): Promise<VerifyDispatchResponse> {
  try {
    const form = new FormData();
    form.append("sos_part_code", sosPartCode);
    const fileToSend = photoFile || new File([new Blob(["demo-photo"])], "dispatch.jpg", { type: "image/jpeg" });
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
        { part_code: "LC1D18", part_name: "3-Pole Power Contactor (18A)", request_count: 5, cluster: "MIHAN", recommend_micro_hub: false },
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

export async function createSosInDb(
  sos: SOSParseResponse,
  account: AccountProfile
): Promise<string | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/sos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requester_id: account.id,
        requester_name: account.name,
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
  provider: AccountProfile,
  payload: {
    mode: "borrow_replace" | "buy";
    price: number;
    part_code: string;
    brand: string;
  }
): Promise<{ offer: LiveOffer; order: Record<string, unknown> } | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/sos/${encodeURIComponent(sosId)}/respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider_id: provider.id,
        provider_label: provider.name,
        cluster: provider.cluster,
        mode: payload.mode,
        price: payload.price,
        part_code: payload.part_code,
        brand: payload.brand,
        distance_km: 2.4,
        eta_mins: 26,
      }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchSosOffers(sosId: string): Promise<LiveOffer[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/sos/${encodeURIComponent(sosId)}/offers`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.offers || [];
  } catch {
    return [];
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

export async function acceptSosOffer(sosId: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/sos/${encodeURIComponent(sosId)}/accept`, {
      method: "POST",
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function createOrderInDb(sosId: string | null, match: MatchResultItem) {
  try {
    const res = await fetch(`${API_BASE_URL}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sos_id: sosId,
        provider_id: match.provider_id,
        provider_label: match.provider_label,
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

export async function updateOrderInDb(orderId: string, patch: Record<string, unknown>) {
  try {
    const res = await fetch(`${API_BASE_URL}/api/orders/${orderId}`, {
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

export async function fetchDashboardStats() {
  try {
    const res = await fetch(`${API_BASE_URL}/api/dashboard/stats`);
    if (!res.ok) throw new Error("Failed");
    return await res.json();
  } catch {
    return {
      active_providers: 6,
      total_inventory_units: 33,
      successful_rescues: 48,
      open_sos_count: 1,
      avg_rescue_mins: 38,
      downtime_saved_hrs: 142,
      estimated_savings_lakhs: 14.2,
    };
  }
}
