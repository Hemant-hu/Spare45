import io
import re
from typing import List, Tuple

import pandas as pd

from schemas import IngestStockResponse, IngestedPartItem
from services.gemini_client import call_gemini_multimodal
from services.normalizer import detect_condition, normalize_part_text

REGISTER_VISION_PROMPT = """
You are an industrial spare-parts inventory parser for Indian factories.
Read this handwritten store register or printed stock sheet photo.
Extract every spare part row into strict JSON with this exact schema:
{
  "items": [
    {
      "raw_text": "exact text read from line",
      "part_name": "standardized part name",
      "part_code": "normalized model/SKU code (e.g. 6205-2RS, B-52)",
      "brand": "manufacturer or Generic",
      "specs": "dimensions, voltage, or material",
      "qty": 1,
      "condition": "new",
      "confidence": 0.92
    }
  ]
}
"""

DEMO_HANDWRITTEN_FALLBACK = [
    ("brg 6205 zz skf - 4 pcs", 4),
    ("v belt b52 fenner x6", 6),
    ("omron 24v proximity sensor e2e - 2", 2),
    ("smc solenoid valve 1/2 inch - 1 pc", 1),
]


def _extract_qty(row_values: List[str], default: int = 1) -> int:
    for val in row_values:
        s = str(val).strip()
        if re.fullmatch(r"\d+", s):
            num = int(s)
            if 0 <= num <= 10000:
                return num
    joined = " ".join(str(v) for v in row_values)
    m = re.search(r"(?:qty|nos|pcs|x)\s*[:\-]?\s*(\d+)", joined, re.IGNORECASE)
    return int(m.group(1)) if m else default


def _parse_spreadsheet(file_bytes: bytes, ext: str) -> Tuple[List[IngestedPartItem], List[str]]:
    warnings: List[str] = []
    try:
        if ext == ".csv":
            df = pd.read_csv(io.BytesIO(file_bytes), dtype=str, keep_default_na=False)
        else:
            df = pd.read_excel(io.BytesIO(file_bytes), dtype=str, keep_default_na=False)
    except Exception as exc:
        return [], [f"Could not parse spreadsheet cleanly: {exc}"]

    if df.empty:
        return [], ["Uploaded spreadsheet has no rows."]

    items: List[IngestedPartItem] = []
    qty_cols = [c for c in df.columns if any(k in str(c).lower() for k in ["qty", "quantity", "count", "stock", "nos", "pcs"])]

    for _, row in df.iterrows():
        cells = [str(v).strip() for v in row.tolist() if str(v).strip()]
        if not cells:
            continue
        raw_text = " | ".join(cells)
        qty = 1
        if qty_cols and str(row[qty_cols[0]]).strip().isdigit():
            qty = int(str(row[qty_cols[0]]).strip())
        else:
            qty = _extract_qty(cells, default=1)

        part_name, part_code, brand, specs, _ = normalize_part_text(raw_text)
        condition = detect_condition(raw_text)

        items.append(
            IngestedPartItem(
                raw_text=raw_text,
                part_name=part_name,
                part_code=part_code,
                brand=brand,
                specs=specs,
                qty=qty,
                condition=condition,
                confidence=0.91,
            )
        )

    return items, warnings


def _parse_register_image(file_bytes: bytes, mime_type: str) -> Tuple[List[IngestedPartItem], str, List[str]]:
    warnings: List[str] = []
    gemini_out = call_gemini_multimodal(
        prompt=REGISTER_VISION_PROMPT,
        file_bytes=file_bytes,
        mime_type=mime_type,
    )

    if gemini_out and isinstance(gemini_out, dict) and gemini_out.get("items"):
        parsed_items: List[IngestedPartItem] = []
        for entry in gemini_out["items"]:
            raw = str(entry.get("raw_text", "")).strip() or str(entry.get("part_name", "Unknown"))
            p_name, p_code, p_brand, p_specs, _ = normalize_part_text(
                f"{entry.get('part_name', '')} {entry.get('part_code', '')} {entry.get('brand', '')}"
            )
            parsed_items.append(
                IngestedPartItem(
                    raw_text=raw,
                    part_name=entry.get("part_name") or p_name,
                    part_code=entry.get("part_code") or p_code,
                    brand=entry.get("brand") or p_brand,
                    specs=entry.get("specs") or p_specs,
                    qty=max(0, int(entry.get("qty", 1))),
                    condition=str(entry.get("condition", "new")).lower(),
                    confidence=float(entry.get("confidence", 0.9)),
                )
            )
        return parsed_items, "gemini", warnings

    # Safe deterministic fallback for offline/demo reliability
    warnings.append("Running in offline fallback mode (set GEMINI_API_KEY for live handwriting OCR).")
    fallback_items: List[IngestedPartItem] = []
    for raw_line, qty in DEMO_HANDWRITTEN_FALLBACK:
        p_name, p_code, p_brand, p_specs, _ = normalize_part_text(raw_line)
        fallback_items.append(
            IngestedPartItem(
                raw_text=raw_line,
                part_name=p_name,
                part_code=p_code,
                brand=p_brand,
                specs=p_specs,
                qty=qty,
                condition="new",
                confidence=0.88,
            )
        )
    return fallback_items, "fallback", warnings


def ingest_stock_file(filename: str, content_type: str, file_bytes: bytes) -> IngestStockResponse:
    lower_name = (filename or "").lower()
    if lower_name.endswith(".csv"):
        items, warnings = _parse_spreadsheet(file_bytes, ".csv")
        return IngestStockResponse(items=items, source_type="csv", mode="fallback", warnings=warnings)

    if lower_name.endswith((".xlsx", ".xls")):
        items, warnings = _parse_spreadsheet(file_bytes, ".xlsx")
        return IngestStockResponse(items=items, source_type="excel", mode="fallback", warnings=warnings)

    mime = content_type or "image/jpeg"
    items, mode, warnings = _parse_register_image(file_bytes, mime)
    return IngestStockResponse(items=items, source_type="image", mode=mode, warnings=warnings)
