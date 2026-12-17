import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, Tooltip } from "react-leaflet";
import type { MatchResultItem } from "../types";

interface NagpurMapProps {
  matches?: MatchResultItem[];
  title?: string;
  subtitle?: string;
  heightClass?: string;
  center?: [number, number];
}

const DEFAULT_CENTER: [number, number] = [21.1167, 78.9833]; // Hingna MIDC, Nagpur

const DEFAULT_PINS = [
  {
    id: "default-1",
    label: "Verified MIDC Unit #04 (1.4 km)",
    lat: 21.124,
    lng: 78.991,
    color: "#2563EB",
  },
  {
    id: "default-2",
    label: "Nagpur Bearing House (2.8 km)",
    lat: 21.1325,
    lng: 79.002,
    color: "#10B981",
  },
  {
    id: "default-3",
    label: "MIHAN SEZ Unit #02",
    lat: 21.058,
    lng: 79.048,
    color: "#2563EB",
  },
];

export function NagpurMap({
  matches = [],
  title = "Cluster activity map",
  subtitle = "Hingna MIDC & MIHAN, Nagpur · OpenStreetMap",
  heightClass = "h-64",
  center = DEFAULT_CENTER,
}: NagpurMapProps) {
  const pins =
    matches.length > 0
      ? matches.map((m) => ({
          id: m.provider_id,
          label: `${m.provider_label} (${m.distance_km} km · ~${m.eta_mins}m)`,
          lat: m.lat,
          lng: m.lng,
          color: m.mode === "borrow_replace" ? "#2563EB" : "#10B981",
        }))
      : DEFAULT_PINS;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-[#0F172A]">{title}</h3>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <span className="text-[11px] font-mono font-semibold text-[#2563EB] bg-blue-50 px-2.5 py-1 rounded-md border border-blue-100">
          LIVE OSM
        </span>
      </div>

      <div className={`relative ${heightClass} w-full z-0`}>
        <MapContainer
          center={center}
          zoom={12}
          scrollWheelZoom={false}
          className="w-full h-full z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Requester Factory Pin */}
          <CircleMarker
            center={center}
            radius={10}
            pathOptions={{ color: "#FFFFFF", weight: 2.5, fillColor: "#F97316", fillOpacity: 1 }}
          >
            <Tooltip permanent direction="top" offset={[0, -8]}>
              <span className="font-semibold text-[11px]">Your Factory (SOS)</span>
            </Tooltip>
            <Popup>Your Factory — Hingna MIDC, Nagpur</Popup>
          </CircleMarker>

          {/* Provider Pins & Dashed Route Lines */}
          {pins.map((pin) => (
            <div key={pin.id}>
              <Polyline
                positions={[center, [pin.lat, pin.lng]]}
                pathOptions={{ color: pin.color, weight: 2.5, dashArray: "6 6", opacity: 0.85 }}
              />
              <CircleMarker
                center={[pin.lat, pin.lng]}
                radius={8}
                pathOptions={{ color: "#FFFFFF", weight: 2, fillColor: pin.color, fillOpacity: 1 }}
              >
                <Popup>{pin.label}</Popup>
              </CircleMarker>
            </div>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
