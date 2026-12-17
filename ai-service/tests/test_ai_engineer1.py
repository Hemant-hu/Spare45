from pathlib import Path
import sys

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import app  # noqa: E402

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_ingest_messy_csv():
    csv_path = Path(__file__).resolve().parents[1] / "sample_data" / "messy_stock.csv"
    with csv_path.open("rb") as f:
        res = client.post("/ai/ingest-stock", files={"file": ("messy_stock.csv", f, "text/csv")})
    assert res.status_code == 200
    data = res.json()
    assert data["source_type"] == "csv"
    assert len(data["items"]) == 5
    assert data["items"][0]["part_code"] == "6205-2RS"
    assert data["items"][0]["qty"] == 5
    assert data["items"][1]["part_code"] == "B-52"
    assert data["items"][3]["condition"] == "used"


def test_ingest_register_image_fallback():
    res = client.post(
        "/ai/ingest-stock",
        files={"file": ("register.jpg", b"fake-jpeg-bytes", "image/jpeg")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["source_type"] == "image"
    assert len(data["items"]) >= 3


def test_parse_sos_text():
    res = client.post("/ai/parse-sos", data={"text": "Line stopped urgent need skf 6205 rs bearing"})
    assert res.status_code == 200
    data = res.json()
    assert data["part_code"] == "6205-2RS"
    assert data["brand"] == "SKF"
    assert data["urgency"] == "critical"
    assert "FAG 6205-2RSR" in data["equivalents"]


def test_parse_sos_image_fallback():
    res = client.post(
        "/ai/parse-sos",
        files={"image": ("broken_part.jpg", b"fake-img-bytes", "image/jpeg")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["part_code"] == "6205-2RS"


def test_parse_sos_requires_input():
    res = client.post("/ai/parse-sos")
    assert res.status_code == 400


if __name__ == "__main__":
    test_health()
    test_ingest_messy_csv()
    test_ingest_register_image_fallback()
    test_parse_sos_text()
    test_parse_sos_image_fallback()
    test_parse_sos_requires_input()
    print("ALL 6 TESTS PASSED")
