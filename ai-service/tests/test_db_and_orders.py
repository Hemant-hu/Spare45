from pathlib import Path
import sys

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import app  # noqa: E402

client = TestClient(app)


def test_save_inventory_and_live_match():
    res = client.post(
        "/api/inventory/save",
        json={
            "provider_id": "fac-hingna-04",
            "items": [
                {
                    "raw_text": "test contactor lc1d18",
                    "part_name": "3-Pole Power Contactor",
                    "part_code": "LC1D18",
                    "brand": "Schneider Electric",
                    "specs": "18A 230V",
                    "qty": 2,
                    "condition": "new",
                    "allow_borrow": True,
                    "price": 1200,
                }
            ],
        },
    )
    assert res.status_code == 200
    assert res.json()["saved"] == 1

    # Verify it is now searchable via /ai/match
    match_res = client.post(
        "/ai/match",
        json={
            "sos_specs": {"part_name": "3-Pole Power Contactor", "part_code": "LC1D18", "equivalents": []},
            "requester_lat": 21.1167,
            "requester_lng": 78.9833,
            "radius_km": 10.0,
        },
    )
    assert match_res.status_code == 200
    assert match_res.json()["total_found"] >= 1


def test_sos_order_and_stats_flow():
    sos_res = client.post(
        "/api/sos",
        json={
            "cluster": "Hingna MIDC",
            "input_text": "Urgent bearing 6205",
            "part_name": "Deep Groove Ball Bearing",
            "part_code": "6205-2RS",
            "brand": "SKF",
            "equivalents": ["FAG 6205-2RSR"],
            "urgency": "critical",
        },
    )
    assert sos_res.status_code == 200
    sos_id = sos_res.json()["sos_id"]

    inbox_res = client.get("/api/sos/inbox")
    assert inbox_res.status_code == 200
    assert any(r["id"] == sos_id for r in inbox_res.json()["requests"])

    ord_res = client.post(
        "/api/orders",
        json={
            "sos_id": sos_id,
            "provider_id": "fac-hingna-04",
            "provider_label": "Verified MIDC Unit #04 (Packaging)",
            "part_code": "6205-2RS",
            "brand": "SKF",
            "mode": "borrow_replace",
            "price": 620,
            "distance_km": 1.4,
            "eta_mins": 24,
        },
    )
    assert ord_res.status_code == 200
    order_id = ord_res.json()["id"]

    upd_res = client.patch(f"/api/orders/{order_id}", json={"approved": 1, "delivered": 1})
    assert upd_res.status_code == 200
    assert upd_res.json()["delivered"] == 1

    stats_res = client.get("/api/dashboard/stats")
    assert stats_res.status_code == 200
    assert stats_res.json()["successful_rescues"] >= 49


if __name__ == "__main__":
    test_save_inventory_and_live_match()
    test_sos_order_and_stats_flow()
    print("ALL DB & ORDER TESTS PASSED")