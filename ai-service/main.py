from typing import Any, Dict, List, Optional

from fastapi import Body, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from db import (
    create_order_record,
    create_sos_record,
    get_dashboard_stats,
    init_db,
    list_open_sos,
    save_inventory_items,
    update_order_record,
)

from schemas import (
    FindPartInRackResponse,
    HeatmapResponse,
    IngestStockResponse,
    MatchRequest,
    MatchResponse,
    SOSParseResponse,
    ScanShelfResponse,
    VerifyDispatchResponse,
)
from services.gemini_client import is_gemini_enabled
from services.heatmap import get_cluster_heatmap
from services.ingest_stock import ingest_stock_file
from services.matcher import match_inventory
from services.parse_sos import parse_sos_request
from services.scan_shelf import find_part_in_rack, scan_shelf_photo
from services.verify_dispatch import verify_dispatch_photo

app = FastAPI(
    title="Spare45 AI Service",
    description="Vision, Voice, Messy Stock Ingestion, Cross-Brand Matching & Verification endpoints for Spare45",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

init_db()


@app.get("/")
def root_check():
    return {"status": "ok", "service": "spare45-ai-service", "health": "/health"}


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "spare45-ai-service",
        "gemini_enabled": is_gemini_enabled(),
    }


@app.post("/ai/ingest-stock", response_model=IngestStockResponse)
async def ingest_stock(file: UploadFile = File(...)):
    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    return ingest_stock_file(
        filename=file.filename or "upload.jpg",
        content_type=file.content_type or "application/octet-stream",
        file_bytes=file_bytes,
    )


@app.post("/ai/scan-shelf", response_model=ScanShelfResponse)
async def scan_shelf(file: UploadFile = File(...)):
    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded shelf photo is empty.")
    return scan_shelf_photo(
        file_bytes=file_bytes,
        mime_type=file.content_type or "image/jpeg",
    )


@app.post("/ai/find-part-in-rack", response_model=FindPartInRackResponse)
async def ai_find_part_in_rack(
    part_query: str = Form(default=""),
    rack_photo: UploadFile = File(...),
    reference_photo: Optional[UploadFile] = File(default=None),
):
    rack_bytes = await rack_photo.read()
    if not rack_bytes:
        raise HTTPException(status_code=400, detail="Uploaded rack photo is empty.")
    ref_bytes = await reference_photo.read() if reference_photo else None
    return find_part_in_rack(
        part_query=part_query,
        rack_bytes=rack_bytes,
        rack_mime=rack_photo.content_type or "image/jpeg",
        ref_bytes=ref_bytes,
        ref_mime=reference_photo.content_type if reference_photo else None,
    )


@app.post("/ai/parse-sos", response_model=SOSParseResponse)
async def parse_sos(
    text: Optional[str] = Form(default=None),
    image: Optional[UploadFile] = File(default=None),
    audio: Optional[UploadFile] = File(default=None),
):
    if not text and not image and not audio:
        raise HTTPException(status_code=400, detail="Provide at least one of: text, image, or audio.")

    img_bytes = await image.read() if image else None
    aud_bytes = await audio.read() if audio else None

    return parse_sos_request(
        text=text,
        image_bytes=img_bytes,
        image_mime=image.content_type if image else None,
        audio_bytes=aud_bytes,
        audio_mime=audio.content_type if audio else None,
    )


@app.post("/ai/match", response_model=MatchResponse)
async def match_parts(req: MatchRequest):
    return match_inventory(req)


@app.post("/ai/verify-dispatch", response_model=VerifyDispatchResponse)
async def verify_dispatch(
    sos_part_code: str = Form(...),
    dispatch_photo: UploadFile = File(...),
):
    photo_bytes = await dispatch_photo.read()
    if not photo_bytes:
        raise HTTPException(status_code=400, detail="Uploaded dispatch photo is empty.")
    return verify_dispatch_photo(
        sos_part_code=sos_part_code,
        photo_bytes=photo_bytes,
        mime_type=dispatch_photo.content_type or "image/jpeg",
        filename=dispatch_photo.filename or "",
    )


@app.get("/ai/cluster-heatmap", response_model=HeatmapResponse)
def cluster_heatmap():
    return get_cluster_heatmap()


@app.post("/ai/cluster-heatmap", response_model=HeatmapResponse)
def cluster_heatmap_live(payload: Dict[str, Any] = Body(default={})):
    sos_records = payload.get("sos_records") if isinstance(payload, dict) else None
    return get_cluster_heatmap(sos_records)


# --- Persistent Database Endpoints ---

@app.post("/api/inventory/save")
def api_save_inventory(payload: Dict[str, Any] = Body(...)):
    provider_id = str(payload.get("provider_id", "fac-hingna-04"))
    items: List[Dict[str, Any]] = payload.get("items", [])
    if not items:
        raise HTTPException(status_code=400, detail="No items provided to save.")
    count = save_inventory_items(provider_id, items)
    return {"saved": count, "provider_id": provider_id}


@app.post("/api/sos")
def api_create_sos(payload: Dict[str, Any] = Body(...)):
    sos_id = create_sos_record(payload)
    return {"sos_id": sos_id}


@app.get("/api/sos/inbox")
def api_sos_inbox():
    return {"requests": list_open_sos()}


@app.post("/api/orders")
def api_create_order(payload: Dict[str, Any] = Body(...)):
    return create_order_record(payload)


@app.patch("/api/orders/{order_id}")
def api_update_order(order_id: str, payload: Dict[str, Any] = Body(...)):
    updated = update_order_record(order_id, payload)
    if not updated:
        raise HTTPException(status_code=404, detail="Order not found.")
    return updated


@app.get("/api/dashboard/stats")
def api_dashboard_stats():
    return get_dashboard_stats()
