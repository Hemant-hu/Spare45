import io
from typing import Optional, Tuple

from PIL import Image

from services.gemini_client import call_gemini_multimodal_with_status, is_gemini_enabled
from services.normalizer import normalize_part_text
from schemas import FindPartInRackResponse, ScanShelfResponse, ShelfDetectedPart

SHELF_VISION_PROMPT = """
You are an industrial factory storekeeper AI assistant inspecting a photograph of a spare-parts storage shelf, rack, or bin.
Identify ONLY spare parts you can genuinely see in this photograph (bearings, belts, sensors, valves, contactors, seals, boxes, labels).
Do NOT invent or guess parts that are not visibly present. If nothing is clearly identifiable, return {"items": []}.

For each clearly visible spare part or labeled box, return strict JSON:
{
  "items": [
    {
      "part_name": "standardized part name",
      "part_code": "visible or normalized part code (e.g. 6205-2RS, B-52, E2E-X5ME1, 2W-160-15, LC1D18)",
      "brand": "visible brand or Generic",
      "qty": 1,
      "pin_x": 50.0,
      "pin_y": 50.0,
      "confidence": 0.88,
      "notes": "short description of where on the shelf it appears"
    }
  ]
}
pin_x and pin_y are percentages (0 to 100) from top-left of the image pointing to that part/box.
"""


def _compress_image_bytes(raw_bytes: bytes, mime_type: str = "image/jpeg", max_dim: int = 1024, quality: int = 75) -> Tuple[bytes, str]:
    """Ensure uploaded image is resized to max 1024px JPEG quality 0.75 before Gemini inference."""
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            rgb = img.convert("RGB")
            rgb.thumbnail((max_dim, max_dim))
            out = io.BytesIO()
            rgb.save(out, format="JPEG", quality=quality, optimize=True)
            return out.getvalue(), "image/jpeg"
    except Exception:
        return raw_bytes, mime_type or "image/jpeg"


def scan_shelf_photo(file_bytes: bytes, mime_type: str = "image/jpeg") -> ScanShelfResponse:
    if not is_gemini_enabled():
        return ScanShelfResponse(
            items=[],
            mode="fallback",
            warnings=["Gemini Vision is not enabled. Enter part details manually and click the photo to pin its location."],
        )

    comp_bytes, comp_mime = _compress_image_bytes(file_bytes, mime_type)
    gemini_out, err_msg = call_gemini_multimodal_with_status(
        prompt=SHELF_VISION_PROMPT,
        file_bytes=comp_bytes,
        mime_type=comp_mime,
        timeout_sec=12,
    )

    if err_msg or not gemini_out or not isinstance(gemini_out, dict):
        return ScanShelfResponse(
            items=[],
            mode="fallback",
            warnings=[
                err_msg
                or "Gemini Vision could not parse this shelf photo. Please enter part details manually and pin the photo."
            ],
        )

    raw_items = gemini_out.get("items")
    if not isinstance(raw_items, list) or len(raw_items) == 0:
        return ScanShelfResponse(
            items=[],
            mode="gemini",
            warnings=["No spare parts were clearly identified in the photo. Enter details manually and tap the image to mark the spot."],
        )

    detected: list[ShelfDetectedPart] = []
    for entry in raw_items:
        if not isinstance(entry, dict):
            continue
        raw_name = str(entry.get("part_name") or "").strip()
        raw_code = str(entry.get("part_code") or "").strip()
        raw_brand = str(entry.get("brand") or "").strip()
        if not raw_name and not raw_code:
            continue

        p_name, p_code, p_brand, _, _ = normalize_part_text(f"{raw_name} {raw_code} {raw_brand}")
        try:
            qty = max(0, int(entry.get("qty", 1)))
        except (TypeError, ValueError):
            qty = 1
        try:
            pin_x = max(2.0, min(98.0, float(entry.get("pin_x", 50.0))))
            pin_y = max(2.0, min(98.0, float(entry.get("pin_y", 50.0))))
        except (TypeError, ValueError):
            pin_x, pin_y = 50.0, 50.0
        try:
            conf = max(0.1, min(1.0, float(entry.get("confidence", 0.85))))
        except (TypeError, ValueError):
            conf = 0.85

        detected.append(
            ShelfDetectedPart(
                part_name=raw_name or p_name,
                part_code=raw_code or p_code,
                brand=raw_brand or p_brand,
                qty=qty,
                pin_x=round(pin_x, 1),
                pin_y=round(pin_y, 1),
                confidence=round(conf, 2),
                notes=str(entry.get("notes") or "").strip(),
            )
        )

    return ScanShelfResponse(items=detected, mode="gemini", warnings=[])


RACK_FINDER_PROMPT = """
You are an industrial maintenance Vision AI helping a factory technician locate a missing spare part inside an unindexed storage rack photograph.
Requested spare part: "{part_query}"
{ref_note}

Inspect the storage rack photograph carefully. Determine whether the requested spare part (or a matching labeled box/component) is visibly present.
CRITICAL RULES:
- Never invent or hallucinate detections. Never invent unreadable text labels.
- If the part is NOT clearly visible or identifiable on this rack, return:
  {{"found": false, "matched_part": "", "confidence": 0.0, "visible_label": "", "location_description": "", "bounding_box": null}}
- If a possible match IS visible, return strict JSON:
  {{
    "found": true,
    "matched_part": "specific detected part name and code",
    "confidence": 0.89,
    "visible_label": "exact label/code text visibly readable, or 'Unlabeled visual match' if recognized by shape only",
    "location_description": "clear physical shelf position, e.g. 'Second shelf from top, right-hand side'",
    "bounding_box": [ymin, xmin, ymax, xmax]
  }}
where bounding_box coordinates [ymin, xmin, ymax, xmax] are integers normalized between 0 and 1000 relative to the storage rack photograph.
"""


def find_part_in_rack(
    part_query: str,
    rack_bytes: bytes,
    rack_mime: str = "image/jpeg",
    ref_bytes: Optional[bytes] = None,
    ref_mime: Optional[str] = None,
) -> FindPartInRackResponse:
    if not is_gemini_enabled():
        return FindPartInRackResponse(
            found=False,
            mode="fallback",
            message="Part not identified. Scan another rack.",
            error="GEMINI_API_KEY is missing or USE_MOCK_AI=true.",
        )

    clean_query = part_query.strip() or "spare part"
    ref_note = (
        "Image 1 is the storage rack photograph. Image 2 is a reference photo of the required spare part."
        if ref_bytes
        else "Only the storage rack photograph is provided."
    )
    prompt = RACK_FINDER_PROMPT.format(part_query=clean_query, ref_note=ref_note)

    comp_rack, comp_rack_mime = _compress_image_bytes(rack_bytes, rack_mime)
    extra = None
    if ref_bytes:
        comp_ref, comp_ref_mime = _compress_image_bytes(ref_bytes, ref_mime or "image/jpeg")
        extra = [(comp_ref, comp_ref_mime)]

    gemini_out, err_msg = call_gemini_multimodal_with_status(
        prompt=prompt,
        file_bytes=comp_rack,
        mime_type=comp_rack_mime,
        timeout_sec=12,
        extra_images=extra,
    )

    if err_msg or not gemini_out or not isinstance(gemini_out, dict):
        return FindPartInRackResponse(
            found=False,
            mode="fallback",
            message="Part not identified. Scan another rack.",
            error=err_msg or "Gemini Vision did not return a valid structured response.",
        )

    found = bool(gemini_out.get("found", False))
    raw_box = gemini_out.get("bounding_box")
    valid_box: Optional[list[int]] = None
    if isinstance(raw_box, list) and len(raw_box) == 4:
        try:
            ymin, xmin, ymax, xmax = [max(0, min(1000, int(round(float(v))))) for v in raw_box]
            if ymax > ymin and xmax > xmin:
                valid_box = [ymin, xmin, ymax, xmax]
        except (TypeError, ValueError):
            valid_box = None

    if not found or not valid_box:
        return FindPartInRackResponse(
            found=False,
            mode="gemini",
            message="Part not identified. Scan another rack.",
            error=None,
        )

    try:
        conf = max(0.0, min(1.0, float(gemini_out.get("confidence", 0.82))))
    except (TypeError, ValueError):
        conf = 0.82

    return FindPartInRackResponse(
        found=True,
        matched_part=str(gemini_out.get("matched_part") or clean_query).strip(),
        confidence=round(conf, 2),
        visible_label=str(gemini_out.get("visible_label") or "").strip(),
        location_description=str(
            gemini_out.get("location_description") or "Detected on storage rack"
        ).strip(),
        bounding_box=valid_box,
        mode="gemini",
        message="Possible Match Found",
        error=None,
    )
