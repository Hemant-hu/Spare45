export type PageId = "home" | "storekeeper" | "sos" | "dispatch" | "upload" | "provider" | "history" | "dashboard";
export type RoleMode = "requester" | "provider";
export type ClusterZone = "Hingna MIDC, Nagpur" | "MIHAN SEZ, Nagpur";

export interface AccountProfile {
  id: string;
  name: string;
  shortCode: string;
  cluster: ClusterZone;
  lat: number;
  lng: number;
}

export const ACCOUNTS: AccountProfile[] = [
  {
    id: "fac-hingna-04",
    name: "Hingna Packaging (Unit #04)",
    shortCode: "HN",
    cluster: "Hingna MIDC, Nagpur",
    lat: 21.1167,
    lng: 78.9833,
  },
  {
    id: "fac-mihan-02",
    name: "MIHAN Pharma (Unit #02)",
    shortCode: "MH",
    cluster: "MIHAN SEZ, Nagpur",
    lat: 21.058,
    lng: 79.048,
  },
  {
    id: "dlr-nagpur-01",
    name: "Nagpur Bearing House",
    shortCode: "NB",
    cluster: "Hingna MIDC, Nagpur",
    lat: 21.1325,
    lng: 79.002,
  },
];

export interface LiveOffer {
  provider_id: string;
  provider_label: string;
  cluster: string;
  mode: "borrow_replace" | "buy";
  price: number;
  part_code: string;
  brand: string;
  distance_km: number;
  eta_mins: number;
  order_id: string;
  rdc_number?: string | null;
  auto_replace_po?: string | null;
  gate_pass_otp: string;
  provider_lat?: number | null;
  provider_lng?: number | null;
  dispatch_photo_data?: string | null;
}

export interface BroadcastDealer {
  dealer_id: string;
  name: string;
  phone: string;
  distance_km: number;
  status: string;
  wa_link: string;
}

export interface BroadcastResponse {
  sos_id: string;
  pinged_count: number;
  whatsapp_message: string;
  dealers: BroadcastDealer[];
}

export interface InboxSosItem {
  id: string;
  requester_id?: string;
  requester_name?: string;
  part_name: string;
  part_code: string;
  brand: string;
  cluster: string;
  urgency: string;
  offers?: LiveOffer[];
}

export interface OfferNotification {
  id: string;
  sos_id: string;
  requester_lat?: number;
  requester_lng?: number;
  part_name: string;
  part_code: string;
  brand: string;
  specs: string;
  equivalents: string[];
  urgency: string;
  offer: LiveOffer;
}

export interface HistoryOrderItem {
  id: string;
  sos_id?: string | null;
  requester_id?: string;
  requester_name?: string;
  requester_lat?: number;
  requester_lng?: number;
  provider_id: string;
  provider_label: string;
  provider_lat?: number;
  provider_lng?: number;
  part_code: string;
  brand: string;
  mode: "borrow_replace" | "buy";
  price: number;
  distance_km: number;
  eta_mins: number;
  rdc_number: string;
  auto_replace_po?: string;
  gate_pass_otp: string;
  runner_name: string;
  dispatch_photo_data?: string | null;
  ai_verified?: boolean | null;
  ai_confidence?: number | null;
  ai_reason?: string | null;
  approved: boolean;
  gate_out_at?: string | null;
  gate_in_at?: string | null;
  delivered: boolean;
  createdAt?: string;
}

export interface HistorySosItem {
  id: string;
  cluster: string;
  part_name: string;
  part_code: string;
  brand: string;
  urgency: string;
  status: string;
  offers?: LiveOffer[];
  createdAt?: string;
}

export interface AccountHistoryResponse {
  account_id: string;
  requester_sos: HistorySosItem[];
  requester_orders: HistoryOrderItem[];
  provider_orders: HistoryOrderItem[];
}

export interface IngestedPartItem {
  raw_text: string;
  part_name: string;
  part_code: string;
  brand: string;
  specs: string;
  qty: number;
  condition: string;
  confidence: number;
  allow_borrow?: boolean;
  price?: number;
}

export interface IngestStockResponse {
  items: IngestedPartItem[];
  source_type: string;
  mode: string;
  warnings: string[];
}

export interface SOSParseResponse {
  part_name: string;
  part_code: string;
  brand: string;
  specs: string;
  technical_specs?: Record<string, string>;
  compatibility_notes?: string;
  risk_level?: string;
  equivalents: string[];
  urgency: string;
  confidence: number;
  mode: string;
  raw_transcript?: string | null;
}

export interface MatchResultItem {
  provider_id: string;
  provider_label: string;
  provider_type: string;
  is_anonymized?: boolean;
  part_name: string;
  part_code: string;
  brand: string;
  match_type: "exact" | "equivalent" | "fuzzy";
  match_score: number;
  distance_km: number;
  eta_mins: number;
  mode: "borrow_replace" | "buy";
  price: number;
  lat: number;
  lng: number;
  technical_specs?: Record<string, string>;
  compatibility_notes?: string;
  risk_level?: string;
}

export interface MatchResponse {
  matches: MatchResultItem[];
  total_found: number;
  needs_pull_broadcast: boolean;
}

export interface VerifyDispatchResponse {
  verified: boolean;
  confidence: number;
  detected_code?: string | null;
  reason: string;
  mode: string;
}

export interface TopFailingPart {
  part_code: string;
  part_name: string;
  request_count: number;
  cluster: string;
  recommend_micro_hub: boolean;
}

export interface HeatmapHotspot {
  cluster: string;
  lat: number;
  lng: number;
  intensity: number;
  active_units: number;
}

export interface HeatmapResponse {
  top_failing_parts: TopFailingPart[];
  hotspots: HeatmapHotspot[];
}

export interface DashboardStats {
  active_providers: number;
  total_inventory_units: number;
  indexed_skus?: number;
  successful_rescues: number;
  open_sos_count: number;
  avg_rescue_mins: number;
  downtime_saved_hrs: number;
  estimated_savings_lakhs: number;
}

export interface ActiveOrder {
  orderId: string;
  sosId?: string | null;
  requesterName?: string;
  requesterLat?: number;
  requesterLng?: number;
  match: MatchResultItem;
  sos: SOSParseResponse;
  stage: 1 | 2 | 3 | 4;
  dispatchPhotoData?: string | null;
  aiVerified: VerifyDispatchResponse | null;
  approved: boolean;
  rdcNumber: string;
  autoReplacePo: string;
  gatePassOtp: string;
  runnerName: string;
  etaRemaining: number;
  gateOutAt?: string | null;
  gateInAt?: string | null;
  delivered: boolean;
}

export interface SosDraft {
  tab: "photo" | "voice" | "text";
  textQuery: string;
  radiusKm: number;
  sosResult: SOSParseResponse | null;
  matches: MatchResultItem[];
  activeSosId: string | null;
  broadcastData: BroadcastResponse | null;
  expandedSpecId: string | null;
}

export interface UploadDraft {
  items: IngestedPartItem[];
  aiMode: string;
  warnings: string[];
  saved: boolean;
}

export interface ProviderAcceptedOrder {
  orderId: string;
  sosId: string;
  requesterName: string;
  partLabel: string;
  gatePassOtp: string;
}

export interface ProviderDraft {
  activeReqId: string | null;
  mode: "borrow_replace" | "buy";
  price: string;
  photoName: string;
  generatedOtp: string | null;
  acceptedOrder: ProviderAcceptedOrder | null;
}

export interface AccountSessionState {
  account_id: string;
  page: PageId;
  role: RoleMode;
  cluster?: ClusterZone | null;
  active_order_id: string | null;
  active_order_snapshot: ActiveOrder | null;
  live_order?: HistoryOrderItem | null;
  sos_draft: SosDraft | null;
  upload_draft: UploadDraft | null;
  provider_draft: ProviderDraft | null;
  dismissed_notification_ids: string[];
}

export type StorekeeperStatus = "verified" | "pending_verification" | "empty";

export interface StorekeeperItem {
  id: string;
  accountId: string;
  partName: string;
  partCode: string;
  brand: string;
  qty: number;
  room: string;
  rack: string;
  shelf: string;
  bin: string;
  photoDataUrl?: string | null;
  isDemoPhoto?: boolean;
  pinX?: number;
  pinY?: number;
  status: StorekeeperStatus;
  source: "shelf_scan" | "knowledge_capture" | "demo";
  isDemo?: boolean;
  notes?: string;
  lastVerifiedAt: string;
  updatedAt: string;
}

export interface ShelfDetectedPart {
  part_name: string;
  part_code: string;
  brand: string;
  qty: number;
  pin_x: number;
  pin_y: number;
  confidence: number;
  notes?: string;
}

export interface ScanShelfResponse {
  items: ShelfDetectedPart[];
  mode: string;
  warnings: string[];
}

export interface FindPartInRackResponse {
  found: boolean;
  matched_part: string;
  confidence: number;
  visible_label: string;
  location_description: string;
  bounding_box: [number, number, number, number] | null;
  mode: string;
  message: string;
  error?: string | null;
}
