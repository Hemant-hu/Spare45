export type PageId = "home" | "sos" | "dispatch" | "upload" | "provider" | "dashboard";
export type RoleMode = "requester" | "provider";
export type ClusterZone = "Hingna MIDC, Nagpur" | "MIHAN SEZ, Nagpur";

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

export interface ActiveOrder {
  orderId: string;
  match: MatchResultItem;
  sos: SOSParseResponse;
  stage: 1 | 2 | 3 | 4;
  aiVerified: VerifyDispatchResponse | null;
  approved: boolean;
  rdcNumber: string;
  gatePassOtp: string;
  runnerName: string;
  etaRemaining: number;
  delivered: boolean;
}
