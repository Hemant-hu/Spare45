import type { StorekeeperItem } from "../types";

const DEMO_SHELF_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 480" width="800" height="480">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1E293B"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
  </defs>
  <rect width="800" height="480" fill="url(#bg)"/>
  <!-- Structural Rack Uprights -->
  <rect x="44" y="54" width="16" height="390" rx="3" fill="#475569"/>
  <rect x="284" y="54" width="16" height="390" rx="3" fill="#475569"/>
  <rect x="524" y="54" width="16" height="390" rx="3" fill="#475569"/>
  <rect x="740" y="54" width="16" height="390" rx="3" fill="#475569"/>

  <!-- Shelf Beams: Shelf A, B, C -->
  <rect x="44" y="168" width="712" height="12" rx="2" fill="#F97316"/>
  <rect x="44" y="294" width="712" height="12" rx="2" fill="#F97316"/>
  <rect x="44" y="422" width="712" height="14" rx="2" fill="#64748B"/>

  <!-- Top Demo Banner -->
  <rect x="44" y="16" width="712" height="30" rx="6" fill="#0F172A" stroke="#334155"/>
  <text x="60" y="36" fill="#F8FAFC" font-family="monospace" font-size="13" font-weight="bold">DEMO ILLUSTRATION · MAIN &amp; ELECTRICAL STORE SHELF LAYOUT</text>
  <text x="588" y="36" fill="#F97316" font-family="monospace" font-size="12" font-weight="bold">VISUAL MEMORY PIN</text>

  <!-- Bay Labels -->
  <text x="155" y="74" fill="#94A3B8" font-family="monospace" font-size="12" font-weight="bold" text-anchor="middle">RACK 01 - 02</text>
  <text x="412" y="74" fill="#94A3B8" font-family="monospace" font-size="12" font-weight="bold" text-anchor="middle">RACK 03 (BEARINGS)</text>
  <text x="640" y="74" fill="#94A3B8" font-family="monospace" font-size="12" font-weight="bold" text-anchor="middle">RACK 04 - 05</text>

  <!-- Shelf A Items (Top Row) -->
  <!-- Bin: Fenner B-52 Belt (Rack 02 Shelf A) -->
  <rect x="80" y="92" width="180" height="72" rx="6" fill="#334155" stroke="#64748B"/>
  <ellipse cx="135" cy="128" rx="34" ry="20" fill="none" stroke="#CBD5E1" stroke-width="6"/>
  <ellipse cx="145" cy="128" rx="34" ry="20" fill="none" stroke="#94A3B8" stroke-width="4"/>
  <text x="186" y="124" fill="#F8FAFC" font-family="monospace" font-size="11" font-weight="bold">FENNER</text>
  <text x="186" y="140" fill="#38BDF8" font-family="monospace" font-size="11">B-52 x3</text>

  <!-- Rack 03 Shelf A Reserve -->
  <rect x="316" y="92" width="192" height="72" rx="6" fill="#1E293B" stroke="#334155"/>
  <text x="412" y="132" fill="#64748B" font-family="monospace" font-size="12" text-anchor="middle">SHELF A · SPARES</text>

  <!-- Bin: SMC Valve 2W-160-15 (Rack 04 Shelf A) -->
  <rect x="556" y="92" width="168" height="72" rx="6" fill="#334155" stroke="#64748B"/>
  <rect x="574" y="110" width="38" height="36" rx="4" fill="#D97706"/>
  <rect x="614" y="118" width="22" height="20" rx="2" fill="#94A3B8"/>
  <text x="646" y="124" fill="#F8FAFC" font-family="monospace" font-size="11" font-weight="bold">SMC</text>
  <text x="646" y="140" fill="#FBBF24" font-family="monospace" font-size="10">2W-160-15</text>

  <!-- Shelf B Items (Middle Row) -->
  <!-- Bin: Schneider LC1D18 (Rack 01 Shelf B) -->
  <rect x="80" y="198" width="180" height="92" rx="6" fill="#334155" stroke="#F59E0B" stroke-width="1.5"/>
  <rect x="98" y="216" width="44" height="54" rx="4" fill="#E2E8F0"/>
  <rect x="108" y="226" width="24" height="16" fill="#10B981"/>
  <text x="154" y="238" fill="#F8FAFC" font-family="monospace" font-size="11" font-weight="bold">SCHNEIDER</text>
  <text x="154" y="254" fill="#FCD34D" font-family="monospace" font-size="11">LC1D18 (2)</text>

  <!-- Bin: SKF 6205-2RS (Rack 03 Shelf B Bin 02) -->
  <rect x="316" y="198" width="192" height="92" rx="6" fill="#1D4ED8" fill-opacity="0.28" stroke="#60A5FA" stroke-width="1.5"/>
  <rect x="334" y="214" width="60" height="60" rx="6" fill="#0EA5E9"/>
  <circle cx="364" cy="244" r="18" fill="#E2E8F0" stroke="#0F172A" stroke-width="3"/>
  <circle cx="364" cy="244" r="7" fill="#0F172A"/>
  <text x="404" y="236" fill="#FFFFFF" font-family="monospace" font-size="12" font-weight="bold">SKF</text>
  <text x="404" y="252" fill="#93C5FD" font-family="monospace" font-size="11" font-weight="bold">6205-2RS</text>
  <text x="404" y="268" fill="#CBD5E1" font-family="monospace" font-size="10">BIN 02 · QTY 4</text>

  <!-- Rack 04/05 Shelf B -->
  <rect x="556" y="198" width="168" height="92" rx="6" fill="#1E293B" stroke="#334155"/>
  <text x="640" y="248" fill="#64748B" font-family="monospace" font-size="12" text-anchor="middle">SHELF B · SPARES</text>

  <!-- Shelf C Items (Bottom Row) -->
  <!-- Bin: Oil Seal TC-35-52-8 (Rack 01 Shelf C - Empty) -->
  <rect x="80" y="324" width="180" height="92" rx="6" fill="#450A0A" fill-opacity="0.55" stroke="#EF4444" stroke-width="1.5"/>
  <circle cx="122" cy="370" r="22" fill="none" stroke="#FCA5A5" stroke-width="4" stroke-dasharray="4 3"/>
  <text x="156" y="364" fill="#FECACA" font-family="monospace" font-size="11" font-weight="bold">OIL SEAL</text>
  <text x="156" y="382" fill="#F87171" font-family="monospace" font-size="10">TC-35-52-8 (0)</text>

  <!-- Bin: SKF 6206-2RS (Rack 03 Shelf C) -->
  <rect x="316" y="324" width="192" height="92" rx="6" fill="#334155" stroke="#64748B"/>
  <rect x="334" y="340" width="54" height="54" rx="6" fill="#0284C7"/>
  <circle cx="361" cy="367" r="16" fill="#E2E8F0" stroke="#0F172A" stroke-width="3"/>
  <text x="400" y="364" fill="#FFFFFF" font-family="monospace" font-size="12" font-weight="bold">SKF 6206</text>
  <text x="400" y="382" fill="#BAE6FD" font-family="monospace" font-size="10">SHELF C · QTY 1</text>

  <!-- Bin: Omron E2E-X5ME1 Sensor (Rack 05 Shelf C) -->
  <rect x="556" y="324" width="168" height="92" rx="6" fill="#334155" stroke="#64748B"/>
  <rect x="574" y="352" width="44" height="22" rx="3" fill="#CBD5E1"/>
  <rect x="618" y="356" width="10" height="14" rx="2" fill="#3B82F6"/>
  <text x="638" y="364" fill="#FFFFFF" font-family="monospace" font-size="11" font-weight="bold">OMRON</text>
  <text x="638" y="380" fill="#93C5FD" font-family="monospace" font-size="10">E2E-X5ME1</text>

  <!-- Watermark footer -->
  <text x="400" y="462" fill="#94A3B8" font-family="monospace" font-size="11" text-anchor="middle">DEMO SHELF ILLUSTRATION — CLICK LOCATE OR UPLOAD A REAL PHOTO TO REPLACE</text>
</svg>`;

export const DEMO_SHELF_DATA_URL = `data:image/svg+xml;utf8,${encodeURIComponent(DEMO_SHELF_SVG)}`;

export function createDemoStorekeeperItems(accountId: string): StorekeeperItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: `demo-${accountId}-6205-2rs`,
      accountId,
      partName: "SKF 6205-2RS Bearing",
      partCode: "6205-2RS",
      brand: "SKF",
      qty: 4,
      room: "Main Store",
      rack: "Rack 03",
      shelf: "Shelf B",
      bin: "Bin 02",
      photoDataUrl: DEMO_SHELF_DATA_URL,
      isDemoPhoto: true,
      pinX: 50.5,
      pinY: 50.8,
      status: "verified",
      source: "demo",
      isDemo: true,
      notes: "25x52x15mm sealed deep groove ball bearing",
      lastVerifiedAt: now,
      updatedAt: now,
    },
    {
      id: `demo-${accountId}-b52`,
      accountId,
      partName: "Fenner B-52 Belt",
      partCode: "B-52",
      brand: "Fenner",
      qty: 3,
      room: "Main Store",
      rack: "Rack 02",
      shelf: "Shelf A",
      bin: "Bin 01",
      photoDataUrl: DEMO_SHELF_DATA_URL,
      isDemoPhoto: true,
      pinX: 21.5,
      pinY: 26.5,
      status: "verified",
      source: "demo",
      isDemo: true,
      notes: "Industrial V-Belt B-Section 52 inch",
      lastVerifiedAt: now,
      updatedAt: now,
    },
    {
      id: `demo-${accountId}-e2e-x5me1`,
      accountId,
      partName: "Omron E2E-X5ME1 Sensor",
      partCode: "E2E-X5ME1",
      brand: "Omron",
      qty: 2,
      room: "Electrical Store",
      rack: "Rack 05",
      shelf: "Shelf C",
      bin: "Bin 04",
      photoDataUrl: DEMO_SHELF_DATA_URL,
      isDemoPhoto: true,
      pinX: 80.0,
      pinY: 77.0,
      status: "verified",
      source: "demo",
      isDemo: true,
      notes: "M12 24V DC NPN NO inductive proximity sensor",
      lastVerifiedAt: now,
      updatedAt: now,
    },
    {
      id: `demo-${accountId}-2w-160-15`,
      accountId,
      partName: "SMC Solenoid Valve 2W-160-15",
      partCode: "2W-160-15",
      brand: "SMC",
      qty: 5,
      room: "Main Store",
      rack: "Rack 04",
      shelf: "Shelf A",
      bin: "Bin 03",
      photoDataUrl: DEMO_SHELF_DATA_URL,
      isDemoPhoto: true,
      pinX: 80.0,
      pinY: 26.5,
      status: "verified",
      source: "demo",
      isDemo: true,
      notes: "1/2 inch BSP 2-way brass solenoid valve",
      lastVerifiedAt: now,
      updatedAt: now,
    },
    {
      id: `demo-${accountId}-lc1d18`,
      accountId,
      partName: "Schneider LC1D18 Contactor",
      partCode: "LC1D18",
      brand: "Schneider Electric",
      qty: 2,
      room: "Electrical Store",
      rack: "Rack 01",
      shelf: "Shelf B",
      bin: "Bin 02",
      photoDataUrl: DEMO_SHELF_DATA_URL,
      isDemoPhoto: true,
      pinX: 21.5,
      pinY: 50.8,
      status: "pending_verification",
      source: "demo",
      isDemo: true,
      notes: "3-pole 18A contactor — awaiting physical store count",
      lastVerifiedAt: now,
      updatedAt: now,
    },
    {
      id: `demo-${accountId}-tc-35-52-8`,
      accountId,
      partName: "Oil Seal TC-35-52-8",
      partCode: "TC-35-52-8",
      brand: "NOK",
      qty: 0,
      room: "Main Store",
      rack: "Rack 01",
      shelf: "Shelf C",
      bin: "Bin 01",
      photoDataUrl: DEMO_SHELF_DATA_URL,
      isDemoPhoto: true,
      pinX: 21.5,
      pinY: 77.0,
      status: "empty",
      source: "demo",
      isDemo: true,
      notes: "35x52x8mm double lip oil seal — empty bin",
      lastVerifiedAt: now,
      updatedAt: now,
    },
    {
      id: `demo-${accountId}-6206-2rs`,
      accountId,
      partName: "SKF 6206-2RS Bearing",
      partCode: "6206-2RS",
      brand: "SKF",
      qty: 1,
      room: "Main Store",
      rack: "Rack 03",
      shelf: "Shelf C",
      bin: "Bin 01",
      photoDataUrl: DEMO_SHELF_DATA_URL,
      isDemoPhoto: true,
      pinX: 50.5,
      pinY: 77.0,
      status: "verified",
      source: "demo",
      isDemo: true,
      notes: "30x62x16mm deep groove ball bearing (low stock)",
      lastVerifiedAt: now,
      updatedAt: now,
    },
  ];
}
