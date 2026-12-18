import { useEffect, useState } from "react";
import { Circle, CircleMarker, MapContainer, Polyline, Popup, TileLayer, Tooltip, useMap } from "react-leaflet";
import type { HeatmapHotspot, MatchResultItem } from "../types";

interface NagpurMapProps {
  matches?: MatchResultItem[];
  hotspots?: HeatmapHotspot[];
  title?: string;
  subtitle?: string;
  heightClass?: string;
  center?: [number, number];
  requesterLabel?: string;
  activeRoute?: {
    from: [number, number];
    to: [number, number];
    fromLabel: string;
    toLabel: string;
    runnerActive: boolean;
    delivered: boolean;
    etaMins: number;
  };
}

const DEFAULT_CENTER: [number, number] = [21.1167, 78.9833];

function MapRecenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom(), { animate: true });
  }, [center[0], center[1], map]);
  return null;
}

const DEFAULT_PINS = [
  { id: "default-1", label: "Verified MIDC Unit #04", lat: 21.124, lng: 78.991, color: "#2563EB" },
  { id: "default-2", label: "Nagpur Bearing House", lat: 21.1325, lng: 79.002, color: "#10B981" },
  { id: "default-3", label: "MIHAN SEZ Unit #02", lat: 21.058, lng: 79.048, color: "#2563EB" },
];

export function NagpurMap({
  matches = [],
  hotspots = [],
  title = "Cluster activity map",
  subtitle = "Hingna MIDC & MIHAN, Nagpur · OpenStreetMap",
  heightClass = "h-64",
  center = DEFAULT_CENTER,
  requesterLabel = "Your Factory (SOS)",
  activeRoute,
}: NagpurMapProps) {
  const [progress, setProgress] = useState(0.25);

  useEffect(() => {
    if (!activeRoute?.runnerActive || activeRoute.delivered) {
      if (activeRoute?.delivered) setProgress(1);
      return;
    }
    const timer = setInterval(() => {
      setProgress((p) => (p >= 0.95 ? 0.15 : +(p + 0.05).toFixed(2)));
    }, 900);
    return () => clearInterval(timer);
  }, [activeRoute?.runnerActive, activeRoute?.delivered]);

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

  const runnerPos: [number, number] | null = activeRoute
    ? [
        activeRoute.from[0] + (activeRoute.to[0] - activeRoute.from[0]) * progress,
        activeRoute.from[1] + (activeRoute.to[1] - activeRoute.from[1]) * progress,
      ]
    : null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-[#0F172A]">{title}</h3>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <span className="text-[11px] font-mono font-semibold text-[#2563EB] bg-blue-50 px-2.5 py-1 rounded-md border border-blue-100">
          {activeRoute?.runnerActive && !activeRoute.delivered
            ? `RUNNER LIVE · ${activeRoute.etaMins}m`
            : "LIVE OSM"}
        </span>
      </div>

      <div className={`relative ${heightClass} w-full z-0`}>
        <MapContainer
          center={center}
          zoom={12}
          scrollWheelZoom={true}
          touchZoom={true}
          doubleClickZoom={true}
          className="w-full h-full z-0"
        >
          <MapRecenter center={center} />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Dashboard Demand Hotspots */}
          {hotspots.map((hs) => (
            <Circle
              key={hs.cluster}
              center={[hs.lat, hs.lng]}
              radius={750 * hs.intensity}
              pathOptions={{ color: "#F97316", fillColor: "#F97316", fillOpacity: 0.22, weight: 1.5 }}
            >
              <Popup>
                <strong>{hs.cluster}</strong> · {hs.active_units} active units ·{" "}
                {Math.round(hs.intensity * 100)}% demand
              </Popup>
            </Circle>
          ))}

          {/* Active Runner Route Telemetry */}
          {activeRoute ? (
            <>
              <Polyline
                positions={[activeRoute.from, activeRoute.to]}
                pathOptions={{ color: "#2563EB", weight: 3.5, dashArray: "7 6" }}
              />
              <CircleMarker
                center={activeRoute.from}
                radius={8}
                pathOptions={{ color: "#FFF", weight: 2, fillColor: "#2563EB", fillOpacity: 1 }}
              >
                <Tooltip permanent direction="top" offset={[0, -6]}>
                  <span className="text-[10px] font-bold">Pickup: {activeRoute.fromLabel}</span>
                </Tooltip>
              </CircleMarker>
              <CircleMarker
                center={activeRoute.to}
                radius={9}
                pathOptions={{ color: "#FFF", weight: 2, fillColor: "#10B981", fillOpacity: 1 }}
              >
                <Tooltip permanent direction="bottom" offset={[0, 6]}>
                  <span className="text-[10px] font-bold">Drop: {activeRoute.toLabel}</span>
                </Tooltip>
              </CircleMarker>
              {runnerPos && (
                <CircleMarker
                  center={runnerPos}
                  radius={9}
                  pathOptions={{ color: "#FFF", weight: 2.5, fillColor: "#F97316", fillOpacity: 1 }}
                >
                  <Tooltip permanent direction="right" offset={[6, 0]}>
                    <span className="text-[10px] font-extrabold text-[#F97316]">
                      {activeRoute.delivered ? "Delivered ✓" : "Runner Live"}
                    </span>
                  </Tooltip>
                </CircleMarker>
              )}
            </>
          ) : (
            <>
              {/* Requester Factory Pin */}
              <CircleMarker
                center={center}
                radius={10}
                pathOptions={{ color: "#FFFFFF", weight: 2.5, fillColor: "#F97316", fillOpacity: 1 }}
              >
                <Tooltip permanent direction="top" offset={[0, -8]}>
                  <span className="font-semibold text-[11px]">{requesterLabel}</span>
                </Tooltip>
                <Popup>{requesterLabel}</Popup>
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
            </>
          )}
        </MapContainer>
      </div>
    </div>
  );
}
