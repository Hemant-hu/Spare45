import type {
  AccountHistoryResponse,
  AccountProfile,
  AccountSessionState,
  BroadcastResponse,
  DashboardStats,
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

export const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) || "http://localhost:5000";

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
      technical_specs: {
        bore_id: "25 mm",
        outer_dia: "52 mm",
        width: "15 mm",
        seal_type: "2RS Double NBR Lip Seal",
        dynamic_load: "14.8 kN · 8,500 RPM max",
      },
      compatibility_notes: "Verified ISO 15 25x52x15mm double-sealed bearing profile.",
      risk_level: "drop-in_safe",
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
      total_found: 2,
      needs_pull_broadcast: false,
      matches: [
        {
          provider_id: "fac-mihan-02",
          provider_label: "Verified MIHAN Factory · 2.4 km · Borrow Ready",
          provider_type: "factory",
          is_anonymized: true,
          part_name: "Deep Groove Ball Bearing",
          part_code: "6205-2RS",
          brand: "SKF",
          match_type: "exact",
          match_score: 0.98,
          distance_km: 2.4,
          eta_mins: 24,
          mode: "borrow_replace",
          price: 620,
          lat: 21.058,
          lng: 79.048,
          compatibility_notes: "Exact ISO dimensional & seal match. 100% drop-in replacement.",
          risk_level: "drop-in_safe",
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
