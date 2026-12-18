import re
from typing import Dict, List, Tuple

# Known industrial spare-part catalog for fast normalization & cross-brand equivalence
KNOWN_PARTS: Dict[str, dict] = {
    "6205-2RS": {
        "part_name": "Deep Groove Ball Bearing",
        "brand": "SKF",
        "specs": "25x52x15mm, Double Rubber Sealed",
        "equivalents": ["FAG 6205-2RSR", "NTN 6205LLU", "NBC 6205-2RS", "NSK 6205DDU"],
    },
    "6205-ZZ": {
        "part_name": "Deep Groove Ball Bearing",
        "brand": "SKF",
        "specs": "25x52x15mm, Double Metal Shielded",
        "equivalents": ["FAG 6205-2Z", "NTN 6205ZZ", "NBC 6205-ZZ"],
    },
    "6206-2RS": {
        "part_name": "Deep Groove Ball Bearing",
        "brand": "SKF",
        "specs": "30x62x16mm, Double Rubber Sealed",
        "equivalents": ["FAG 6206-2RSR", "NTN 6206LLU", "NSK 6206DDU"],
    },
    "6305-2RS": {
        "part_name": "Deep Groove Ball Bearing",
        "brand": "SKF",
        "specs": "25x62x17mm, Heavy Duty Sealed",
        "equivalents": ["FAG 6305-2RSR", "NTN 6305LLU"],
    },
    "6204-2RS": {
        "part_name": "Deep Groove Ball Bearing",
        "brand": "SKF",
        "specs": "20x47x14mm, Double Rubber Sealed",
        "equivalents": ["FAG 6204-2RSR", "NTN 6204LLU", "NBC 6204-2RS"],
    },
    "B-52": {
        "part_name": "Industrial V-Belt",
        "brand": "Fenner",
        "specs": "B-Section, 52 inch pitch length, 17x11mm",
        "equivalents": ["Gates B52", "Pix B52", "ContiTech B52"],
    },
    "A-42": {
        "part_name": "Classical V-Belt",
        "brand": "Fenner",
        "specs": "A-Section, 42 inch, 13x8mm",
        "equivalents": ["Gates A42", "Pix A42"],
    },
    "E2E-X5ME1": {
        "part_name": "Inductive Proximity Sensor",
        "brand": "Omron",
        "specs": "M12, 24V DC, NPN NO, 5mm sensing",
        "equivalents": ["Autonics PR12-4DN", "Pepperl+Fuchs NBN4-12GM50-E2", "Sick IME12-04BPSZC0S"],
    },
    "2W-160-15": {
        "part_name": "2-Way Brass Solenoid Valve",
        "brand": "SMC",
        "specs": "1/2 inch BSP, 24V DC / 230V AC, Normally Closed",
        "equivalents": ["Festo VZWD-1/2", "Janatics S2011", "Airtac 2W160-15"],
    },
    "LC1D18": {
        "part_name": "3-Pole Power Contactor",
        "brand": "Schneider Electric",
        "specs": "18A AC-3, 230V AC Coil, 1NO+1NC",
        "equivalents": ["Siemens 3RT2025-1AP00", "L&T MNX-18", "ABB A16-30-10"],
    },
    "TC-35-52-8": {
        "part_name": "Double Lip Nitrile Oil Seal",
        "brand": "NOK",
        "specs": "35x52x8mm, NBR TC Type",
        "equivalents": ["SKF HMS5 35x52x8", "Freudenberg 35x52x8"],
    },
}

DIMENSION_TO_CODE: Dict[str, str] = {
    "25x52x15": "6205-2RS",
    "30x62x16": "6206-2RS",
    "25x62x17": "6305-2RS",
    "20x47x14": "6204-2RS",
    "35x52x8": "TC-35-52-8",
}

SHOP_FLOOR_SYNONYMS: Dict[str, str] = {
    "patta": "v-belt",
    "chharra": "bearing",
    "chhara": "bearing",
    "goli": "bearing",
    "baering": "bearing",
    "brg": "bearing",
    "solinoid": "solenoid",
    "contacter": "contactor",
    "prox": "proximity sensor",
}

BRAND_ALIASES = {
    "skf": "SKF",
    "fag": "FAG",
    "ntn": "NTN",
    "nbc": "NBC",
    "nsk": "NSK",
    "fenner": "Fenner",
    "gates": "Gates",
    "pix": "Pix",
    "omron": "Omron",
    "autonics": "Autonics",
    "siemens": "Siemens",
    "schneider": "Schneider Electric",
    "l&t": "L&T",
    "smc": "SMC",
    "festo": "Festo",
    "janatics": "Janatics",
}


def detect_brand(text: str, default: str = "Generic") -> str:
    lower = text.lower()
    for alias, canonical in BRAND_ALIASES.items():
        if re.search(rf"\b{re.escape(alias)}\b", lower):
            return canonical
    return default


def detect_condition(text: str) -> str:
    lower = text.lower()
    if any(w in lower for w in ["used", "old", "purana", "second"]):
        return "used"
    if any(w in lower for w in ["refurb", "repaired", "rewind"]):
        return "refurbished"
    if "seal" in lower and "packed" in lower:
        return "sealed"
    return "new"


def normalize_part_text(raw_text: str) -> Tuple[str, str, str, str, List[str]]:
    """
    Turns messy shop-floor text (e.g. 'brg 6205 rs skf', '25x52x15 bearing', 'patta b52')
    into (part_name, part_code, brand, specs, equivalents).
    """
    cleaned = raw_text.strip()
    lower_expanded = cleaned.lower()
    for slang, canonical in SHOP_FLOOR_SYNONYMS.items():
        lower_expanded = re.sub(rf"\b{re.escape(slang)}\b", canonical, lower_expanded)
    upper = lower_expanded.upper()

    # 0. Dimensional lookup (e.g., 25x52x15 or 25*52*15)
    dim_match = re.search(r"\b(\d{2})\s*[xX\*]\s*(\d{2})\s*[xX\*]\s*(\d{1,2})\b", cleaned)
    if dim_match:
        dim_key = f"{dim_match.group(1)}x{dim_match.group(2)}x{dim_match.group(3)}"
        if dim_key in DIMENSION_TO_CODE:
            code = DIMENSION_TO_CODE[dim_key]
            meta = KNOWN_PARTS[code]
            brand = detect_brand(cleaned, meta["brand"])
            return (meta["part_name"], code, brand, meta["specs"], meta["equivalents"])

    # 1. Bearing patterns (e.g. 6205, 6205-2RS, 6205 ZZ, 6205rs)
    brg_match = re.search(r"\b(6[023]\d{2})\s*[-]?\s*(2RS|2RSR|RS|ZZ|2Z|LLU)?\b", upper)
    if brg_match:
        base = brg_match.group(1)
        suffix = brg_match.group(2) or "2RS"
        if suffix == "RS":
            suffix = "2RS"
        elif suffix == "2Z":
            suffix = "ZZ"
        code = f"{base}-{suffix}"
        meta = KNOWN_PARTS.get(code) or KNOWN_PARTS.get(f"{base}-2RS", {})
        brand = detect_brand(cleaned, meta.get("brand", "SKF"))
        return (
            meta.get("part_name", "Deep Groove Ball Bearing"),
            code,
            brand,
            meta.get("specs", "Standard Metric Ball Bearing"),
            meta.get("equivalents", [f"FAG {code}", f"NTN {base}LLU"]),
        )

    # 2. V-Belt patterns (e.g. b52, B-52, a42)
    belt_match = re.search(r"\b([AB])\s*[-]?\s*(\d{2,3})\b", upper)
    if belt_match and ("belt" in cleaned.lower() or "fenner" in cleaned.lower() or belt_match.group(1) in ("A", "B")):
        code = f"{belt_match.group(1)}-{belt_match.group(2)}"
        meta = KNOWN_PARTS.get(code, {})
        brand = detect_brand(cleaned, meta.get("brand", "Fenner"))
        return (
            meta.get("part_name", "Industrial V-Belt"),
            code,
            brand,
            meta.get("specs", f"{belt_match.group(1)}-Section V-Belt"),
            meta.get("equivalents", [f"Gates {belt_match.group(1)}{belt_match.group(2)}", f"Pix {belt_match.group(1)}{belt_match.group(2)}"]),
        )

    # 3. Proximity sensor
    if "sensor" in lower_expanded or "proximity" in lower_expanded or "E2E" in upper or "PR12" in upper:
        meta = KNOWN_PARTS["E2E-X5ME1"]
        brand = detect_brand(cleaned, meta["brand"])
        return (meta["part_name"], "E2E-X5ME1", brand, meta["specs"], meta["equivalents"])

    # 4. Solenoid valve
    if "valve" in lower_expanded or "solenoid" in lower_expanded or "2W-160" in upper:
        meta = KNOWN_PARTS["2W-160-15"]
        brand = detect_brand(cleaned, meta["brand"])
        return (meta["part_name"], "2W-160-15", brand, meta["specs"], meta["equivalents"])

    # 5. Contactor
    if "contactor" in lower_expanded or "LC1D" in upper or "MNX" in upper:
        meta = KNOWN_PARTS["LC1D18"]
        brand = detect_brand(cleaned, meta["brand"])
        return (meta["part_name"], "LC1D18", brand, meta["specs"], meta["equivalents"])

    # 6. Oil Seal
    if "oil seal" in lower_expanded or "TC-35" in upper:
        meta = KNOWN_PARTS["TC-35-52-8"]
        brand = detect_brand(cleaned, meta["brand"])
        return (meta["part_name"], "TC-35-52-8", brand, meta["specs"], meta["equivalents"])

    # Generic fallback
    brand = detect_brand(cleaned, "Generic")
    tokens = re.findall(r"[A-Z0-9-]{3,}", upper)
    code = tokens[0] if tokens else "PART-GEN"
    return (cleaned[:60] or "Industrial Spare Part", code, brand, "Standard industrial spare part", [])
