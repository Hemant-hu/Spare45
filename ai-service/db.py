import json
import random
import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional

DB_PATH = Path(__file__).resolve().parent / "spare45.db"


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    conn = get_conn()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS providers (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            provider_type TEXT NOT NULL,
            cluster TEXT NOT NULL,
            lat REAL NOT NULL,
            lng REAL NOT NULL,
            trust_score REAL NOT NULL DEFAULT 4.7
        );

        CREATE TABLE IF NOT EXISTS inventory_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            provider_id TEXT NOT NULL,
            raw_text TEXT NOT NULL,
            part_name TEXT NOT NULL,
            part_code TEXT NOT NULL,
            brand TEXT NOT NULL,
            specs TEXT NOT NULL DEFAULT '',
            qty INTEGER NOT NULL DEFAULT 1,
            condition TEXT NOT NULL DEFAULT 'new',
            allow_borrow INTEGER NOT NULL DEFAULT 1,
            price REAL NOT NULL DEFAULT 600.0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (provider_id) REFERENCES providers(id)
        );

        CREATE TABLE IF NOT EXISTS sos_requests (
            id TEXT PRIMARY KEY,
            cluster TEXT NOT NULL,
            input_text TEXT NOT NULL,
            part_name TEXT NOT NULL,
            part_code TEXT NOT NULL,
            brand TEXT NOT NULL,
            specs TEXT NOT NULL DEFAULT '',
            equivalents_json TEXT NOT NULL DEFAULT '[]',
            urgency TEXT NOT NULL DEFAULT 'high',
            status TEXT NOT NULL DEFAULT 'open',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS dispatch_orders (
            id TEXT PRIMARY KEY,
            sos_id TEXT,
            provider_id TEXT NOT NULL,
            provider_label TEXT NOT NULL,
            part_code TEXT NOT NULL,
            brand TEXT NOT NULL,
            mode TEXT NOT NULL,
            price REAL NOT NULL DEFAULT 0,
            distance_km REAL NOT NULL DEFAULT 1.5,
            eta_mins INTEGER NOT NULL DEFAULT 28,
            rdc_number TEXT NOT NULL,
            gate_pass_otp TEXT NOT NULL,
            runner_name TEXT NOT NULL DEFAULT 'Ramesh K.',
            ai_verified INTEGER,
            ai_confidence REAL,
            ai_reason TEXT,
            approved INTEGER NOT NULL DEFAULT 0,
            delivered INTEGER NOT NULL DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """
    )

    # Seed providers & initial inventory only if empty
    count = cur.execute("SELECT COUNT(*) FROM providers").fetchone()[0]
    if count == 0:
        seed_providers = [
            ("fac-hingna-04", "Verified MIDC Unit #04 (Packaging)", "factory", "Hingna MIDC", 21.1240, 78.9910, 4.9),
            ("dlr-nagpur-01", "Nagpur Bearing House, Hingna Road", "dealer", "Hingna MIDC", 21.1325, 79.0020, 4.8),
            ("fac-hingna-09", "Verified MIDC Unit #09 (Auto Ancillary)", "factory", "Hingna MIDC", 21.1110, 78.9760, 4.7),
            ("dlr-hingna-02", "Vidarbha Industrial Spares", "dealer", "Hingna MIDC", 21.1195, 78.9965, 4.6),
            ("fac-mihan-02", "Verified MIHAN Unit #02 (Pharma)", "factory", "MIHAN", 21.0580, 79.0480, 4.9),
            ("rep-hingna-03", "MIDC Pneumatics & Controls", "repair", "Hingna MIDC", 21.1210, 78.9890, 4.5),
        ]
        cur.executemany(
            "INSERT INTO providers (id, name, provider_type, cluster, lat, lng, trust_score) VALUES (?, ?, ?, ?, ?, ?, ?)",
            seed_providers,
        )

        seed_inventory = [
            ("fac-hingna-04", "skf 6205-2rs sealed", "Deep Groove Ball Bearing", "6205-2RS", "SKF", "25x52x15mm, Double Rubber Sealed", 4, "new", 1, 620.0),
            ("dlr-nagpur-01", "fag 6205-2rsr", "Deep Groove Ball Bearing", "6205-2RSR", "FAG", "25x52x15mm, Double Lip Seal", 12, "new", 0, 650.0),
            ("fac-hingna-09", "ntn 6205llu", "Deep Groove Ball Bearing", "6205LLU", "NTN", "25x52x15mm, Contact Seal", 2, "new", 1, 610.0),
            ("dlr-hingna-02", "fenner v belt b52", "Industrial V-Belt", "B-52", "Fenner", "B-Section, 52 inch", 10, "new", 0, 480.0),
            ("fac-mihan-02", "omron e2e-x5me1 24v", "Inductive Proximity Sensor", "E2E-X5ME1", "Omron", "M12, 24V DC, NPN NO", 3, "new", 1, 1450.0),
            ("rep-hingna-03", "smc 2w-160-15 valve", "2-Way Brass Solenoid Valve", "2W-160-15", "SMC", "1/2 inch BSP, 24V DC", 2, "new", 0, 1850.0),
        ]
        cur.executemany(
            """
            INSERT INTO inventory_items
            (provider_id, raw_text, part_name, part_code, brand, specs, qty, condition, allow_borrow, price)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            seed_inventory,
        )

        cur.execute(
            """
            INSERT INTO sos_requests (id, cluster, input_text, part_name, part_code, brand, specs, equivalents_json, urgency, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "SOS-101",
                "Hingna MIDC",
                "Line stopped urgent need SKF 6205-2RS bearing",
                "Deep Groove Ball Bearing",
                "6205-2RS",
                "SKF",
                "25x52x15mm, Double Rubber Sealed",
                json.dumps(["FAG 6205-2RSR", "NTN 6205LLU"]),
                "critical",
                "open",
            ),
        )

    conn.commit()
    conn.close()


def fetch_inventory_pool() -> List[Dict[str, Any]]:
    conn = get_conn()
    rows = conn.execute(
        """
        SELECT
            i.provider_id,
            p.name AS provider_name,
            p.provider_type,
            p.lat,
            p.lng,
            p.trust_score,
            i.part_name,
            i.part_code,
            i.brand,
            i.qty,
            i.allow_borrow,
            i.price
        FROM inventory_items i
        JOIN providers p ON p.id = i.provider_id
        WHERE i.qty > 0
        """
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def save_inventory_items(provider_id: str, items: List[Dict[str, Any]]) -> int:
    conn = get_conn()
    cur = conn.cursor()
    # Ensure provider exists
    exists = cur.execute("SELECT 1 FROM providers WHERE id = ?", (provider_id,)).fetchone()
    if not exists:
        cur.execute(
            "INSERT INTO providers (id, name, provider_type, cluster, lat, lng, trust_score) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (provider_id, "Verified MIDC Unit #04 (Packaging)", "factory", "Hingna MIDC", 21.1240, 78.9910, 4.9),
        )

    inserted = 0
    for it in items:
        cur.execute(
            """
            INSERT INTO inventory_items
            (provider_id, raw_text, part_name, part_code, brand, specs, qty, condition, allow_borrow, price)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                provider_id,
                str(it.get("raw_text", "")),
                str(it.get("part_name", "Spare Part")),
                str(it.get("part_code", "GEN-01")),
                str(it.get("brand", "Generic")),
                str(it.get("specs", "")),
                int(it.get("qty", 1)),
                str(it.get("condition", "new")),
                1 if it.get("allow_borrow", True) else 0,
                float(it.get("price", 600.0)),
            ),
        )
        inserted += 1

    conn.commit()
    conn.close()
    return inserted


def create_sos_record(data: Dict[str, Any]) -> str:
    sos_id = f"SOS-{random.randint(200, 999)}"
    conn = get_conn()
    conn.execute(
        """
        INSERT INTO sos_requests (id, cluster, input_text, part_name, part_code, brand, specs, equivalents_json, urgency, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')
        """,
        (
            sos_id,
            str(data.get("cluster", "Hingna MIDC")),
            str(data.get("input_text", "")),
            str(data.get("part_name", "")),
            str(data.get("part_code", "")),
            str(data.get("brand", "Generic")),
            str(data.get("specs", "")),
            json.dumps(data.get("equivalents", [])),
            str(data.get("urgency", "high")),
        ),
    )
    conn.commit()
    conn.close()
    return sos_id


def list_open_sos() -> List[Dict[str, Any]]:
    conn = get_conn()
    rows = conn.execute(
        "SELECT * FROM sos_requests ORDER BY created_at DESC LIMIT 20"
    ).fetchall()
    conn.close()
    out = []
    for r in rows:
        d = dict(r)
        d["equivalents"] = json.loads(d.pop("equivalents_json", "[]"))
        out.append(d)
    return out


def create_order_record(data: Dict[str, Any]) -> Dict[str, Any]:
    order_id = f"ORD-{random.randint(105, 999)}"
    rdc_number = f"RDC-2026-{random.randint(100, 999)}"
    otp = str(random.randint(1000, 9999))
    conn = get_conn()
    conn.execute(
        """
        INSERT INTO dispatch_orders
        (id, sos_id, provider_id, provider_label, part_code, brand, mode, price, distance_km, eta_mins, rdc_number, gate_pass_otp, runner_name)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            order_id,
            data.get("sos_id"),
            str(data["provider_id"]),
            str(data["provider_label"]),
            str(data["part_code"]),
            str(data.get("brand", "SKF")),
            str(data.get("mode", "borrow_replace")),
            float(data.get("price", 620.0)),
            float(data.get("distance_km", 1.4)),
            int(data.get("eta_mins", 24)),
            rdc_number,
            otp,
            "Ramesh K.",
        ),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM dispatch_orders WHERE id = ?", (order_id,)).fetchone()
    conn.close()
    return dict(row)


def update_order_record(order_id: str, patch: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    conn = get_conn()
    row = conn.execute("SELECT * FROM dispatch_orders WHERE id = ?", (order_id,)).fetchone()
    if not row:
        conn.close()
        return None

    allowed = {"ai_verified", "ai_confidence", "ai_reason", "approved", "delivered", "eta_mins"}
    updates = {k: v for k, v in patch.items() if k in allowed}
    if updates:
        set_clause = ", ".join(f"{k} = ?" for k in updates.keys())
        values = list(updates.values()) + [order_id]
        conn.execute(f"UPDATE dispatch_orders SET {set_clause} WHERE id = ?", values)
        conn.commit()

    updated = conn.execute("SELECT * FROM dispatch_orders WHERE id = ?", (order_id,)).fetchone()
    conn.close()
    return dict(updated)


def get_dashboard_stats() -> Dict[str, Any]:
    conn = get_conn()
    providers_count = conn.execute("SELECT COUNT(*) FROM providers").fetchone()[0]
    inventory_count = conn.execute("SELECT COALESCE(SUM(qty), 0) FROM inventory_items").fetchone()[0]
    delivered_count = conn.execute("SELECT COUNT(*) FROM dispatch_orders WHERE delivered = 1").fetchone()[0]
    open_sos_count = conn.execute("SELECT COUNT(*) FROM sos_requests WHERE status = 'open'").fetchone()[0]
    conn.close()

    total_rescues = 48 + delivered_count
    downtime_saved_hrs = 142 + delivered_count * 35
    savings_lakhs = round(14.2 + delivered_count * 0.85, 1)

    return {
        "active_providers": providers_count,
        "total_inventory_units": inventory_count,
        "successful_rescues": total_rescues,
        "open_sos_count": open_sos_count,
        "avg_rescue_mins": 38,
        "downtime_saved_hrs": downtime_saved_hrs,
        "estimated_savings_lakhs": savings_lakhs,
    }
