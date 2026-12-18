from pathlib import Path
import sys

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import app  # noqa: E402

client = TestClient(app)


def test_match_cross_brand_default_nagpur_pool():
    payload = {
        "sos_specs": {
            "part_name": "Deep Groove Ball Bearing",
            "part_code": "6205-2RS",
            "equivalents": ["FAG 6205-2RSR", "NTN 6205LLU"],
        },
        "requester_lat": 21.1167,
        "requester_lng": 78.9833,
        "radius_km": 10.0,
    }
    res = client.post("/ai/match", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["total_found"] == 3
    assert data["needs_pull_broadcast"] is False
    # Exact match at closest factory should rank first with borrow_replace
    top = data["matches"][0]
    assert top["part_code"] == "6205-2RS"
    assert top["match_type"] == "exact"
    assert top["mode"] == "borrow_replace"
    assert top["eta_mins"] <= 45


def test_match_triggers_pull_broadcast_when_empty():
    payload = {
        "sos_specs": {
            "part_name": "Custom CNC Spindle Motor",
            "part_code": "XYZ-9999",
            "equivalents": [],
        },
        "requester_lat": 21.1167,
        "requester_lng": 78.9833,
        "radius_km": 5.0,
    }
    res = client.post("/ai/match", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["total_found"] == 0
    assert data["needs_pull_broadcast"] is True


def test_verify_dispatch_fallback():
    res = client.post(
        "/ai/verify-dispatch",
        data={"sos_part_code": "6205-2RS"},
        files={"dispatch_photo": ("part.jpg", b"fake-jpeg-bytes", "image/jpeg")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["verified"] is True
    assert data["detected_code"] == "6205-2RS"


def test_cluster_heatmap():
    res = client.get("/ai/cluster-heatmap")
    assert res.status_code == 200
    data = res.json()
    assert len(data["top_failing_parts"]) >= 3
    assert len(data["hotspots"]) >= 2


def test_dimension_and_slang_sos_parse():
    res1 = client.post("/ai/parse-sos", data={"text": "Need 25x52x15 bearing urgent"})
    assert res1.status_code == 200
    assert res1.json()["part_code"] == "6205-2RS"

    res2 = client.post("/ai/parse-sos", data={"text": "patta B52 chahiye"})
    assert res2.status_code == 200
    assert res2.json()["part_code"] == "B-52"


def test_tfidf_semantic_match_without_code():
    payload = {
        "sos_specs": {
            "part_name": "Inductive Proximity Sensor 24V",
            "part_code": "",
            "specs": "M12 NPN",
            "equivalents": [],
        },
        "requester_lat": 21.0550,
        "requester_lng": 79.0450,
        "radius_km": 10.0,
    }
    res = client.post("/ai/match", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["total_found"] >= 1
    assert data["matches"][0]["part_code"] == "E2E-X5ME1"


def test_self_match_exclusion_and_anonymization():
    payload = {
        "requester_id": "fac-hingna-04",
        "anonymize_factories": True,
        "sos_specs": {
            "part_name": "Deep Groove Ball Bearing",
            "part_code": "6205-2RS",
            "equivalents": ["FAG 6205-2RSR", "NTN 6205LLU"],
        },
        "requester_lat": 21.1167,
        "requester_lng": 78.9833,
        "radius_km": 10.0,
    }
    res = client.post("/ai/match", json=payload)
    assert res.status_code == 200
    matches = res.json()["matches"]
    assert all(m["provider_id"] != "fac-hingna-04" for m in matches)
    factory_matches = [m for m in matches if m["provider_type"] == "factory"]
    if factory_matches:
        assert factory_matches[0]["is_anonymized"] is True
        assert "Verified" in factory_matches[0]["provider_label"]
        assert factory_matches[0]["compatibility_notes"]


def test_wrong_part_dispatch_rejection():
    wrong_img = Path(__file__).resolve().parents[1] / "sample_data" / "wrong_part_demo.jpg"
    with wrong_img.open("rb") as f:
        res = client.post(
            "/ai/verify-dispatch",
            data={"sos_part_code": "6205-2RS"},
            files={"dispatch_photo": ("wrong_part_demo.jpg", f, "image/jpeg")},
        )
    assert res.status_code == 200
    data = res.json()
    assert data["verified"] is False
    assert "B-52" in (data.get("detected_code") or "") or "B-52" in data["reason"]


if __name__ == "__main__":
    test_match_cross_brand_default_nagpur_pool()
    test_match_triggers_pull_broadcast_when_empty()
    test_verify_dispatch_fallback()
    test_cluster_heatmap()
    test_dimension_and_slang_sos_parse()
    test_tfidf_semantic_match_without_code()
    test_self_match_exclusion_and_anonymization()
    test_wrong_part_dispatch_rejection()
    print("ALL 8 ENGINEER-2 TESTS PASSED")