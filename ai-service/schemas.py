from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class IngestedPartItem(BaseModel):
    raw_text: str = Field(..., description="Original messy text from register or CSV")
    part_name: str = Field(..., description="Standardized human-readable part name")
    part_code: str = Field(..., description="Normalized part/SKU code")
    brand: str = Field(default="Generic", description="Manufacturer or brand name")
    specs: str = Field(default="", description="Key dimensions, voltage, or material specs")
    qty: int = Field(default=1, ge=0, description="Available quantity")
    condition: str = Field(default="new", description="new | sealed | refurbished | used")
    confidence: float = Field(default=0.9, ge=0.0, le=1.0)


class IngestStockResponse(BaseModel):
    items: List[IngestedPartItem]
    source_type: str = Field(..., description="image | csv | excel")
    mode: str = Field(..., description="gemini | fallback")
    warnings: List[str] = Field(default_factory=list)


class ShelfDetectedPart(BaseModel):
    part_name: str
    part_code: str
    brand: str = "Generic"
    qty: int = Field(default=1, ge=0)
    pin_x: float = Field(default=50.0, ge=0.0, le=100.0)
    pin_y: float = Field(default=50.0, ge=0.0, le=100.0)
    confidence: float = Field(default=0.85, ge=0.0, le=1.0)
    notes: str = ""


class ScanShelfResponse(BaseModel):
    items: List[ShelfDetectedPart] = Field(default_factory=list)
    mode: str = Field(..., description="gemini | fallback")
    warnings: List[str] = Field(default_factory=list)


class FindPartInRackResponse(BaseModel):
    found: bool
    matched_part: str = ""
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    visible_label: str = ""
    location_description: str = ""
    bounding_box: Optional[List[int]] = None
    mode: str = Field(default="gemini", description="gemini | fallback")
    message: str = ""
    error: Optional[str] = None


class SOSParseResponse(BaseModel):
    part_name: str
    part_code: str
    brand: str
    specs: str
    technical_specs: Dict[str, str] = Field(default_factory=dict)
    compatibility_notes: str = ""
    risk_level: str = Field(default="drop-in_safe", description="drop-in_safe | check_tolerance | manual_verify")
    equivalents: List[str] = Field(default_factory=list)
    urgency: str = Field(default="high", description="critical | high | normal")
    confidence: float = Field(default=0.9, ge=0.0, le=1.0)
    mode: str = Field(..., description="gemini | fallback")
    raw_transcript: Optional[str] = None


class InventoryPoolItem(BaseModel):
    provider_id: str
    provider_name: str = "Verified MIDC Unit"
    provider_type: str = Field(default="factory", description="factory | dealer | repair")
    lat: float
    lng: float
    trust_score: float = Field(default=4.5, ge=0.0, le=5.0)
    part_name: str
    part_code: str
    brand: str = "Generic"
    qty: int = 1
    allow_borrow: bool = True
    price: float = 0.0


class MatchRequest(BaseModel):
    sos_specs: dict = Field(..., description="Parsed SOS object with part_code, part_name, equivalents")
    requester_id: Optional[str] = Field(default=None, description="Exclude inventory owned by this factory")
    requester_lat: float = Field(default=21.1167, description="Default: Hingna MIDC, Nagpur")
    requester_lng: float = Field(default=78.9833, description="Default: Hingna MIDC, Nagpur")
    radius_km: float = Field(default=10.0, gt=0)
    anonymize_factories: bool = Field(default=True, description="Mask factory names in Blind Private Index results")
    inventory_pool: List[InventoryPoolItem] = Field(default_factory=list)


class MatchResultItem(BaseModel):
    provider_id: str
    provider_label: str
    provider_type: str
    is_anonymized: bool = False
    part_name: str
    part_code: str
    brand: str
    match_type: str = Field(..., description="exact | equivalent | fuzzy")
    match_score: float = Field(..., ge=0.0, le=1.0)
    distance_km: float
    eta_mins: int
    mode: str = Field(..., description="borrow_replace | buy")
    price: float
    lat: float
    lng: float
    technical_specs: Dict[str, str] = Field(default_factory=dict)
    compatibility_notes: str = ""
    risk_level: str = "drop-in_safe"


class MatchResponse(BaseModel):
    matches: List[MatchResultItem]
    total_found: int
    needs_pull_broadcast: bool = False


class VerifyDispatchResponse(BaseModel):
    verified: bool
    confidence: float = Field(..., ge=0.0, le=1.0)
    detected_code: Optional[str] = None
    reason: str
    mode: str = Field(..., description="gemini | fallback")


class TopFailingPart(BaseModel):
    part_code: str
    part_name: str
    request_count: int
    cluster: str
    recommend_micro_hub: bool


class HeatmapResponse(BaseModel):
    top_failing_parts: List[TopFailingPart]
    hotspots: List[dict]
