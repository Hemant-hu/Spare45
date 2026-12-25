import { Camera, MapPin } from "lucide-react";
import type { MouseEvent } from "react";

interface PhotoPinCanvasProps {
  photoDataUrl?: string | null;
  pinX?: number;
  pinY?: number;
  boundingBox?: [number, number, number, number] | null;
  boxLabel?: string;
  isDemoPhoto?: boolean;
  editable?: boolean;
  label?: string;
  onPlacePin?: (x: number, y: number) => void;
  heightClass?: string;
}

export function PhotoPinCanvas({
  photoDataUrl,
  pinX,
  pinY,
  boundingBox = null,
  boxLabel,
  isDemoPhoto = false,
  editable = false,
  label,
  onPlacePin,
  heightClass = "h-56",
}: PhotoPinCanvasProps) {
  function handleClick(e: MouseEvent<HTMLDivElement>) {
    if (!editable || !onPlacePin) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(2, Math.min(98, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(2, Math.min(98, ((e.clientY - rect.top) / rect.height) * 100));
    onPlacePin(Number(x.toFixed(1)), Number(y.toFixed(1)));
  }

  if (!photoDataUrl) {
    return (
      <div
        className={`${heightClass} w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-center p-4`}
      >
        <Camera className="w-7 h-7 text-slate-400 mb-1.5" />
        <p className="text-xs font-semibold text-slate-600">No shelf photograph attached yet</p>
        <p className="text-[11px] text-slate-400 mt-0.5">
          Upload a shelf photo to attach a visual location pin.
        </p>
      </div>
    );
  }

  const hasPin = typeof pinX === "number" && typeof pinY === "number";
  const boxCenterX = boundingBox ? (boundingBox[1] + boundingBox[3]) / 20 : undefined;
  const boxCenterY = boundingBox ? (boundingBox[0] + boundingBox[2]) / 20 : undefined;

  return (
    <div className="space-y-1.5">
      <div className="w-full rounded-xl border border-slate-200 bg-slate-900 flex items-center justify-center overflow-hidden p-1">
        {/* Tight image-hugging wrapper so percentage boxes/pins align accurately with zero letterbox drift */}
        <div
          onClick={handleClick}
          className={`relative inline-block max-w-full select-none ${
            editable ? "cursor-crosshair ring-2 ring-orange-300 rounded-lg" : ""
          }`}
        >
          <img
            src={photoDataUrl}
            alt={label || "Shelf memory location"}
            className={`max-w-full w-auto max-h-72 block mx-auto rounded-lg`}
            draggable={false}
          />

          {isDemoPhoto && (
            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/85 border border-slate-600 text-[10px] font-mono font-bold text-amber-300 uppercase">
              Demo Illustration
            </span>
          )}

          {editable && (
            <span className="absolute bottom-2 left-2 px-2.5 py-1 rounded-md bg-slate-900/85 text-white text-[11px] font-semibold">
              Click anywhere on photo to pin part location
            </span>
          )}

          {/* Bright GREEN AI bounding box ([ymin, xmin, ymax, xmax] normalized 0-1000) */}
          {boundingBox && (
            <div
              style={{
                top: `${boundingBox[0] / 10}%`,
                left: `${boundingBox[1] / 10}%`,
                height: `${Math.max(4, (boundingBox[2] - boundingBox[0]) / 10)}%`,
                width: `${Math.max(4, (boundingBox[3] - boundingBox[1]) / 10)}%`,
              }}
              className="absolute border-4 border-[#10B981] bg-[#10B981]/20 rounded-md shadow-[0_0_18px_rgba(16,185,129,0.75)] pointer-events-none"
            >
              {boxLabel && (
                <span className="absolute -top-6 left-0 whitespace-nowrap px-2 py-0.5 rounded bg-[#10B981] text-white font-mono text-[10px] font-extrabold shadow">
                  {boxLabel}
                </span>
              )}
            </div>
          )}

          {/* Pulsing Marker at pin or center of bounding box */}
          {(hasPin || (boxCenterX !== undefined && boxCenterY !== undefined)) && (
            <div
              style={{
                left: `${hasPin ? pinX : boxCenterX}%`,
                top: `${hasPin ? pinY : boxCenterY}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            >
              <span
                className={`absolute -inset-3 rounded-full animate-ping ${
                  boundingBox ? "bg-[#10B981]/60" : "bg-[#F97316]/45"
                }`}
              />
              <span
                className={`relative flex items-center justify-center w-7 h-7 rounded-full text-white border-2 border-white shadow-lg ${
                  boundingBox ? "bg-[#10B981]" : "bg-[#F97316]"
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
              </span>
              {label && !boundingBox && (
                <span className="absolute left-1/2 -translate-x-1/2 top-8 whitespace-nowrap px-2 py-0.5 rounded bg-[#0F172A]/95 text-white font-mono text-[10px] font-bold shadow">
                  {label}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {hasPin && (
        <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono px-0.5">
          <span>
            Pin: X {pinX}% · Y {pinY}%
          </span>
          {editable && <span className="text-[#F97316] font-semibold">Pin saved — click to adjust</span>}
        </div>
      )}
    </div>
  );
}
