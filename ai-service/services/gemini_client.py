import base64
import json
import os
from pathlib import Path
import re
import urllib.error
import urllib.request
from typing import Any, Dict, Optional


def _load_local_env() -> None:
    env_path = Path(__file__).resolve().parents[1] / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


_load_local_env()


def is_gemini_enabled() -> bool:
    use_mock = os.getenv("USE_MOCK_AI", "false").strip().lower() == "true"
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    return (not use_mock) and bool(api_key)


def _extract_json_block(text: str) -> Optional[Any]:
    text = text.strip()
    # Strip markdown code fences if present
    fenced = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    if fenced:
        text = fenced.group(1).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return None


def call_gemini_multimodal(
    prompt: str,
    file_bytes: Optional[bytes] = None,
    mime_type: Optional[str] = None,
    timeout_sec: int = 25,
) -> Optional[Dict[str, Any]]:
    """
    Calls Gemini generateContent REST API with optional image/audio inlineData.
    Returns parsed JSON dict/list, or None if disabled/failed (triggers safe fallback).
    """
    if not is_gemini_enabled():
        return None

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"

    parts = [{"text": prompt}]
    if file_bytes and mime_type:
        b64 = base64.b64encode(file_bytes).decode("ascii")
        parts.append({"inline_data": {"mime_type": mime_type, "data": b64}})

    payload = {
        "contents": [{"parts": parts}],
        "generationConfig": {
            "temperature": 0.1,
            "response_mime_type": "application/json",
        },
    }

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        candidates = body.get("candidates", [])
        if not candidates:
            return None
        text_out = candidates[0]["content"]["parts"][0].get("text", "")
        return _extract_json_block(text_out)
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="ignore")[:300]
        print(f"[Gemini HTTP {exc.code}] {err_body}")
        return None
    except (urllib.error.URLError, KeyError, IndexError, TimeoutError) as exc:
        print(f"[Gemini Error] {exc}")
        return None
