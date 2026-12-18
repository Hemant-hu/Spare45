from collections import Counter

from db import list_open_sos
from schemas import HeatmapResponse, TopFailingPart

BASELINE_PARTS = [
    ("6205-2RS", "Deep Groove Ball Bearing", 13, "Hingna MIDC"),
    ("E2E-X5ME1", "24V Inductive Proximity Sensor", 9, "Hingna MIDC"),
    ("B-52", "Industrial V-Belt (B-Section)", 7, "Hingna MIDC"),
    ("LC1D18", "3-Pole Power Contactor (18A)", 5, "MIHAN"),
    ("2W-160-15", "1/2 inch Brass Solenoid Valve", 4, "MIHAN"),
]


def get_cluster_heatmap() -> HeatmapResponse:
    live_counts: Counter = Counter()
    try:
        for req in list_open_sos():
            code = str(req.get("part_code", "")).strip().upper()
            if code:
                live_counts[code] += 1
    except Exception:
        pass

    top_parts = []
    for code, name, base_cnt, cluster in BASELINE_PARTS:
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

    top_parts.sort(key=lambda p: p.request_count, reverse=True)

    hotspots = [
        {"cluster": "Hingna MIDC Gate 1", "lat": 21.1167, "lng": 78.9833, "intensity": 0.92, "active_units": 12},
        {"cluster": "Hingna MIDC Packaging Zone", "lat": 21.1240, "lng": 78.9910, "intensity": 0.78, "active_units": 6},
        {"cluster": "MIHAN SEZ Sector B", "lat": 21.0550, "lng": 79.0450, "intensity": 0.65, "active_units": 5},
    ]

    return HeatmapResponse(top_failing_parts=top_parts, hotspots=hotspots)
