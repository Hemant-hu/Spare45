from collections import Counter
import math
import re
from typing import Dict, List, Tuple

import numpy as np

from db import fetch_inventory_pool
from schemas import InventoryPoolItem, MatchRequest, MatchResponse, MatchResultItem
from services.normalizer import KNOWN_PARTS, get_equivalence_proof, get_technical_specs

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


def _ngrams(text: str) -> List[str]:
    cleaned = re.sub(r"[^a-z0-9\s]", " ", text.lower())
    words = [w for w in cleaned.split() if len(w) >= 2]
    grams = list(words)
    compact = "".join(words)
    for n in (3, 4):
        for i in range(max(0, len(compact) - n + 1)):
            grams.append(compact[i : i + n])
    return grams


def _tfidf_cosine_scores(query_text: str, doc_texts: List[str]) -> List[float]:
    """Computes TF-IDF + char n-gram cosine similarity across the inventory pool."""
    if not doc_texts or not query_text.strip():
        return [0.0] * len(doc_texts)

    all_docs = [_ngrams(query_text)] + [_ngrams(d) for d in doc_texts]
    vocab: Dict[str, int] = {}
    df: Counter = Counter()
    for tokens in all_docs:
        for t in set(tokens):
            if t not in vocab:
                vocab[t] = len(vocab)
            df[t] += 1

    if not vocab:
        return [0.0] * len(doc_texts)

    n_docs = len(all_docs)
    idf = np.array([math.log((1 + n_docs) / (1 + df[t])) + 1.0 for t in vocab], dtype=np.float32)

    def to_vec(tokens: List[str]) -> np.ndarray:
        vec = np.zeros(len(vocab), dtype=np.float32)
        counts = Counter(tokens)
        for t, c in counts.items():
            vec[vocab[t]] = (1.0 + math.log(c)) * idf[vocab[t]]
        norm = float(np.linalg.norm(vec))
        return vec / norm if norm > 0 else vec

    q_vec = to_vec(all_docs[0])
    scores: List[float] = []
    for d_tokens in all_docs[1:]:
        d_vec = to_vec(d_tokens)
        scores.append(float(np.dot(q_vec, d_vec)))
    return scores


def _compute_spec_match(
    req_code: str,
    req_name: str,
    req_equivalents: List[str],
    item: InventoryPoolItem,
    semantic_sim: float = 0.0,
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

    # 3. Same base bearing number (e.g., 6205-2RS vs 6205-ZZ)
    base_req = re.findall(r"\d{4}", c_req)
    base_item = re.findall(r"\d{4}", c_item)
    if base_req and base_item and base_req[0] == base_item[0]:
        return "equivalent", 0.85

    # 4. Hybrid TF-IDF + char n-gram semantic similarity (catches typos & missing codes)
    if semantic_sim >= 0.28:
        return "fuzzy", round(min(0.89, 0.55 + semantic_sim * 0.45), 2)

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
    req_specs = str(sos.get("specs", "")).strip()
    req_equivs = [str(e) for e in sos.get("equivalents", [])]

    query_text = f"{req_name} {req_code} {req_specs} {' '.join(req_equivs)}"
    doc_texts = [f"{it.part_name} {it.part_code} {it.brand}" for it in pool]
    sem_scores = _tfidf_cosine_scores(query_text, doc_texts)

    results: List[Tuple[float, MatchResultItem]] = []

    for item, sem_sim in zip(pool, sem_scores):
        if item.qty <= 0:
            continue
        # Part 1 Fix: Never return inventory owned by the requesting factory
        if req.requester_id and item.provider_id == req.requester_id:
            continue
        dist_km = haversine_km(req.requester_lat, req.requester_lng, item.lat, item.lng)
        if dist_km > req.radius_km:
            continue

        match_type, spec_score = _compute_spec_match(req_code, req_name, req_equivs, item, sem_sim)
        if spec_score == 0.0:
            continue

        # Realistic cluster runner ETA: 12 min gate handover + ~3.5 min/km
        eta_mins = max(15, min(45, int(round(12 + dist_km * 3.5))))
        mode = "borrow_replace" if (item.provider_type == "factory" and item.allow_borrow) else "buy"

        # True Blind Private Index anonymization for peer factories until accepted
        is_anon = bool(req.anonymize_factories and item.provider_type == "factory")
        if is_anon:
            cluster_tag = "MIHAN" if "mihan" in item.provider_id.lower() or "mihan" in item.provider_name.lower() else "MIDC"
            ready_tag = "Borrow Ready" if mode == "borrow_replace" else "Verified Stock"
            display_label = f"Verified {cluster_tag} Factory · {dist_km} km · {ready_tag}"
        else:
            display_label = item.provider_name

        compat_notes, risk_level = get_equivalence_proof(req_code, item.part_code, item.brand, match_type)
        tech_specs = get_technical_specs(item.part_code, item.part_name)

        # Composite ranking: 65% spec match + 25% proximity + 10% trust
        proximity_score = max(0.0, 1.0 - (dist_km / max(req.radius_km, 1.0)))
        trust_norm = item.trust_score / 5.0
        rank_score = (0.65 * spec_score) + (0.25 * proximity_score) + (0.10 * trust_norm)

        results.append(
            (
                rank_score,
                MatchResultItem(
                    provider_id=item.provider_id,
                    provider_label=display_label,
                    provider_type=item.provider_type,
                    is_anonymized=is_anon,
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
                    technical_specs=tech_specs,
                    compatibility_notes=compat_notes,
                    risk_level=risk_level,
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
