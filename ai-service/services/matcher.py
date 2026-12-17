import math
import re
from typing import List, Tuple

from db import fetch_inventory_pool
from schemas import InventoryPoolItem, MatchRequest, MatchResponse, MatchResultItem
from services.normalizer import KNOWN_PARTS

# Pre-seeded Nagpur (Hingna MIDC & MIHAN) pool used when inventory_pool is omitted
DEFAULT_NAGPUR_POOL: List[InventoryPoolItem] = [
    InventoryPoolItem(
        provider_id="fac-hingna-04",
        provider_name="Verified MIDC Unit #04 (Packaging)",
        provider_type="factory",
        lat=21.1240,
        lng=78.9910,
        trust_score=4.9,
        part_name="Deep Groove Ball Bearing",
        part_code="6205-2RS",
        brand="SKF",
        qty=4,
        allow_borrow=True,
        price=620.0,
    ),
    InventoryPoolItem(
        provider_id="dlr-nagpur-01",
        provider_name="Nagpur Bearing House, Hingna Road",
        provider_type="dealer",
        lat=21.1325,
        lng=79.0020,
        trust_score=4.8,
        part_name="Deep Groove Ball Bearing",
        part_code="6205-2RSR",
        brand="FAG",
        qty=12,
        allow_borrow=False,
        price=650.0,
    ),
    InventoryPoolItem(
        provider_id="fac-hingna-09",
        provider_name="Verified MIDC Unit #09 (Auto Ancillary)",
        provider_type="factory",
        lat=21.1110,
        lng=78.9760,
        trust_score=4.7,
        part_name="Deep Groove Ball Bearing",
        part_code="6205LLU",
        brand="NTN",
        qty=2,
        allow_borrow=True,
        price=610.0,
    ),
    InventoryPoolItem(
        provider_id="dlr-hingna-02",
        provider_name="Vidarbha Industrial Spares",
        provider_type="dealer",
        lat=21.1195,
        lng=78.9965,
        trust_score=4.6,
        part_name="Industrial V-Belt",
        part_code="B-52",
        brand="Fenner",
        qty=10,
        allow_borrow=False,
        price=480.0,
    ),
    InventoryPoolItem(
        provider_id="fac-mihan-02",
        provider_name="Verified MIHAN Unit #02 (Pharma)",
        provider_type="factory",
        lat=21.0580,
        lng=79.0480,
        trust_score=4.9,
        part_name="Inductive Proximity Sensor",
        part_code="E2E-X5ME1",
        brand="Omron",
        qty=3,
        allow_borrow=True,
        price=1450.0,
    ),
    InventoryPoolItem(
        provider_id="rep-hingna-03",
        provider_name="MIDC Pneumatics & Controls",
        provider_type="repair",
        lat=21.1210,
        lng=78.9890,
        trust_score=4.5,
        part_name="2-Way Brass Solenoid Valve",
        part_code="2W-160-15",
        brand="SMC",
        qty=2,
        allow_borrow=False,
        price=1850.0,
    ),
]


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lng / 2) ** 2
    )
    return round(2 * r * math.asin(math.sqrt(a)), 2)


def _clean_code(code: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", code.upper())


def _compute_spec_match(
    req_code: str,
    req_name: str,
    req_equivalents: List[str],
    item: InventoryPoolItem,
) -> Tuple[str, float]:
    c_req = _clean_code(req_code)
    c_item = _clean_code(item.part_code)
    c_full_item = _clean_code(f"{item.brand}{item.part_code}")

    # 1. Exact code match
    if c_req and (c_req == c_item or c_req == c_full_item):
        return "exact", 0.98

    # 2. Cross-brand equivalent match (from SOS equivalents or catalog)
    equiv_pool = list(req_equivalents)
    if req_code.upper() in KNOWN_PARTS:
        equiv_pool.extend(KNOWN_PARTS[req_code.upper()].get("equivalents", []))

    for eq in equiv_pool:
        c_eq = _clean_code(eq)
        if c_eq and (c_eq in c_full_item or c_item in c_eq or c_eq == c_item):
            return "equivalent", 0.94

    # 3. Same base bearing number (e.g., 6205-2RS vs 6205-ZZ) or token overlap
    base_req = re.findall(r"\d{4}", c_req)
    base_item = re.findall(r"\d{4}", c_item)
    if base_req and base_item and base_req[0] == base_item[0]:
        return "equivalent", 0.85

    req_tokens = set(re.findall(r"[a-z0-9]+", req_name.lower()))
    item_tokens = set(re.findall(r"[a-z0-9]+", item.part_name.lower()))
    if req_tokens and item_tokens:
        overlap = len(req_tokens & item_tokens) / max(len(req_tokens), 1)
        if overlap >= 0.5:
            return "fuzzy", round(0.65 + 0.2 * overlap, 2)

    return "none", 0.0


def match_inventory(req: MatchRequest) -> MatchResponse:
    if req.inventory_pool:
        pool = req.inventory_pool
    else:
        db_rows = fetch_inventory_pool()
        pool = [InventoryPoolItem(**r) for r in db_rows] if db_rows else DEFAULT_NAGPUR_POOL
    sos = req.sos_specs or {}
    req_code = str(sos.get("part_code", "")).strip()
    req_name = str(sos.get("part_name", "")).strip()
    req_equivs = [str(e) for e in sos.get("equivalents", [])]

    results: List[Tuple[float, MatchResultItem]] = []

    for item in pool:
        if item.qty <= 0:
            continue
        dist_km = haversine_km(req.requester_lat, req.requester_lng, item.lat, item.lng)
        if dist_km > req.radius_km:
            continue

        match_type, spec_score = _compute_spec_match(req_code, req_name, req_equivs, item)
        if spec_score == 0.0:
            continue

        # Realistic cluster runner ETA: 12 min gate handover + ~3.5 min/km
        eta_mins = max(15, min(45, int(round(12 + dist_km * 3.5))))
        mode = "borrow_replace" if (item.provider_type == "factory" and item.allow_borrow) else "buy"

        # Composite ranking: 65% spec match + 25% proximity + 10% trust
        proximity_score = max(0.0, 1.0 - (dist_km / max(req.radius_km, 1.0)))
        trust_norm = item.trust_score / 5.0
        rank_score = (0.65 * spec_score) + (0.25 * proximity_score) + (0.10 * trust_norm)

        results.append(
            (
                rank_score,
                MatchResultItem(
                    provider_id=item.provider_id,
                    provider_label=item.provider_name,
                    provider_type=item.provider_type,
                    part_name=item.part_name,
                    part_code=item.part_code,
                    brand=item.brand,
                    match_type=match_type,
                    match_score=spec_score,
                    distance_km=dist_km,
                    eta_mins=eta_mins,
                    mode=mode,
                    price=item.price,
                    lat=item.lat,
                    lng=item.lng,
                ),
            )
        )

    results.sort(key=lambda pair: pair[0], reverse=True)
    matched_items = [pair[1] for pair in results]

    return MatchResponse(
        matches=matched_items,
        total_found=len(matched_items),
        needs_pull_broadcast=(len(matched_items) == 0),
    )
