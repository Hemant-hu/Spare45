from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from schemas import (
    HeatmapResponse,
    IngestStockResponse,
    MatchRequest,
    MatchResponse,
    SOSParseResponse,
    VerifyDispatchResponse,
)
from services.gemini_client import is_gemini_enabled
from services.heatmap import get_cluster_heatmap
from services.ingest_stock import ingest_stock_file
from services.matcher import match_inventory
from services.parse_sos import parse_sos_request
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
    )


@app.get("/ai/cluster-heatmap", response_model=HeatmapResponse)
def cluster_heatmap():
    return get_cluster_heatmap()
