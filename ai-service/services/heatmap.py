from collections import Counter
from typing import Dict, List, Optional

from db import list_open_sos
from schemas import HeatmapResponse, TopFailingPart

BASELINE_PARTS = [
    ("6205-2RS", "Deep Groove Ball Bearing", 13, "Hingna MIDC"),
    ("E2E-X5ME1", "24V Inductive Proximity Sensor", 9, "Hingna MIDC"),
    ("B-52", "Industrial V-Belt (B-Section)", 7, "Hingna MIDC"),
    ("LC1D18", "3-Pole Power Contactor (18A)", 5, "MIHAN"),
    ("2W-160-15", "1/2 inch Brass Solenoid Valve", 4, "MIHAN"),
]


def get_cluster_heatmap(live_sos_records: Optional[List[Dict]] = None) -> HeatmapResponse:
    live_counts: Counter = Counter()
    names_by_code: Dict[str, tuple[str, str]] = {}

    records = live_sos_records if live_sos_records is not None else []
    if not records:
        try:
            records = list_open_sos()
        except Exception:
            records = []

    for req in records:
        code = str(req.get("part_code", "")).strip().upper()
        if code:
            live_counts[code] += 1
            names_by_code[code] = (
                str(req.get("part_name", code)),
                "MIHAN" if "mihan" in str(req.get("cluster", "")).lower() else "Hingna MIDC",
            )

    seen_codes = set()
    top_parts: List[TopFailingPart] = []
    for code, name, base_cnt, cluster in BASELINE_PARTS:
        seen_codes.add(code)
        total = base_cnt + live_counts.get(code, 0)
        top_parts.append(
            TopFailingPart(
                part_code=code,
                part_name=name,
                request_count=total,
                cluster=cluster,
                recommend_micro_hub=(total >= 7),
            )
        )

    for code, cnt in live_counts.items():
        if code not in seen_codes:
            p_name, cluster = names_by_code[code]
            top_parts.append(
                TopFailingPart(
                    part_code=code,
                    part_name=p_name,
                    request_count=cnt,
                    cluster=cluster,
                    recommend_micro_hub=(cnt >= 5),
                )
            )

    top_parts.sort(key=lambda p: p.request_count, reverse=True)

    hotspots = [
        {"cluster": "Hingna MIDC Gate 1", "lat": 21.1167, "lng": 78.9833, "intensity": 0.92, "active_units": 12 + live_counts.get("6205-2RS", 0)},
        {"cluster": "Hingna MIDC Packaging Zone", "lat": 21.1240, "lng": 78.9910, "intensity": 0.78, "active_units": 6},
        {"cluster": "MIHAN SEZ Sector B", "lat": 21.0550, "lng": 79.0450, "intensity": 0.65, "active_units": 5},
    ]

    return HeatmapResponse(top_failing_parts=top_parts, hotspots=hotspots)
