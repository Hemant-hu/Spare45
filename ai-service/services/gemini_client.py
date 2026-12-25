import base64
import json
import os
from pathlib import Path
import re
import socket
import urllib.error
import urllib.request
from typing import Any, Dict, List, Optional, Tuple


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


def _format_http_error(code: int, raw_body: str) -> str:
    msg = ""
    try:
        parsed = json.loads(raw_body)
        msg = str(parsed.get("error", {}).get("message") or "").strip()
    except Exception:
        msg = raw_body.strip()[:200]

    if code == 429:
        return f"Gemini HTTP 429 (Quota/Rate Limit): {msg or 'Quota exceeded. Please wait and retry.'}"
    if code == 503:
        return f"Gemini HTTP 503 (Model Overloaded): {msg or 'Model temporarily unavailable due to high demand.'}"
    if code in (400, 401, 403):
        return f"Gemini HTTP {code} (API Key / Request Error): {msg or 'Check GEMINI_API_KEY or image payload.'}"
    if code == 404:
        return f"Gemini HTTP 404 (Invalid Model): {msg or 'Configured Gemini model not found.'}"
    return f"Gemini HTTP {code}: {msg or 'Unexpected API error.'}"


def call_gemini_multimodal_with_status(
    prompt: str,
    file_bytes: Optional[bytes] = None,
    mime_type: Optional[str] = None,
    timeout_sec: int = 12,
    extra_images: Optional[List[Tuple[bytes, str]]] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
    """
    Calls Gemini generateContent REST API and returns (parsed_json, error_message).
    """
    if not is_gemini_enabled():
        return None, "GEMINI_API_KEY is missing or USE_MOCK_AI=true."

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"

    parts: List[Dict[str, Any]] = [{"text": prompt}]
    if file_bytes and mime_type:
        b64 = base64.b64encode(file_bytes).decode("ascii")
        parts.append({"inline_data": {"mime_type": mime_type, "data": b64}})
    if extra_images:
        for ex_bytes, ex_mime in extra_images:
            if ex_bytes and ex_mime:
                parts.append(
                    {
                        "inline_data": {
                            "mime_type": ex_mime,
                            "data": base64.b64encode(ex_bytes).decode("ascii"),
                        }
                    }
                )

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
            return None, "Gemini returned no response candidates."
        text_out = candidates[0]["content"]["parts"][0].get("text", "")
        parsed = _extract_json_block(text_out)
        if parsed is None:
            return None, "Gemini returned invalid JSON output."
        return parsed, None
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="ignore")[:500]
        err_msg = _format_http_error(exc.code, err_body)
        print(f"[Gemini HTTP {exc.code}] {err_body}")
        return None, err_msg
    except (urllib.error.URLError, TimeoutError, socket.timeout) as exc:
        reason = getattr(exc, "reason", exc)
        is_timeout = isinstance(exc, (TimeoutError, socket.timeout)) or "timed out" in str(reason).lower()
        err_msg = (
            f"Gemini request timed out after {timeout_sec}s ({reason})."
            if is_timeout
            else f"Gemini network error: {reason}"
        )
        print(f"[Gemini Error] {err_msg}")
        return None, err_msg
    except (KeyError, IndexError, ValueError) as exc:
        err_msg = f"Gemini response parse error: {exc}"
        print(f"[Gemini Error] {err_msg}")
        return None, err_msg


def call_gemini_multimodal(
    prompt: str,
    file_bytes: Optional[bytes] = None,
    mime_type: Optional[str] = None,
    timeout_sec: int = 12,
    extra_images: Optional[List[Tuple[bytes, str]]] = None,
) -> Optional[Dict[str, Any]]:
    """
    Backward-compatible helper returning parsed JSON dict/list or None on error.
    """
    parsed, _ = call_gemini_multimodal_with_status(
        prompt=prompt,
        file_bytes=file_bytes,
        mime_type=mime_type,
        timeout_sec=timeout_sec,
        extra_images=extra_images,
    )
    return parsed
