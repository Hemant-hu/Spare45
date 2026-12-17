from schemas import HeatmapResponse, TopFailingPart


def get_cluster_heatmap() -> HeatmapResponse:
    top_parts = [
        TopFailingPart(
            part_code="6205-2RS",
            part_name="Deep Groove Ball Bearing",
            request_count=14,
            cluster="Hingna MIDC",
            recommend_micro_hub=True,
        ),
        TopFailingPart(
            part_code="E2E-X5ME1",
            part_name="24V Inductive Proximity Sensor",
            request_count=9,
            cluster="Hingna MIDC",
            recommend_micro_hub=True,
        ),
        TopFailingPart(
            part_code="B-52",
            part_name="Industrial V-Belt (B-Section)",
            request_count=7,
            cluster="Hingna MIDC",
            recommend_micro_hub=True,
        ),
        TopFailingPart(
            part_code="LC1D18",
            part_name="3-Pole Power Contactor (18A)",
            request_count=5,
            cluster="MIHAN",
            recommend_micro_hub=False,
        ),
        TopFailingPart(
            part_code="2W-160-15",
            part_name="1/2 inch Brass Solenoid Valve",
            request_count=4,
            cluster="MIHAN",
            recommend_micro_hub=False,
        ),
    ]

    hotspots = [
        {"cluster": "Hingna MIDC Gate 1", "lat": 21.1167, "lng": 78.9833, "intensity": 0.92, "active_units": 12},
        {"cluster": "Hingna MIDC Packaging Zone", "lat": 21.1240, "lng": 78.9910, "intensity": 0.78, "active_units": 6},
        {"cluster": "MIHAN SEZ Sector B", "lat": 21.0550, "lng": 79.0450, "intensity": 0.65, "active_units": 5},
    ]

    return HeatmapResponse(top_failing_parts=top_parts, hotspots=hotspots)
