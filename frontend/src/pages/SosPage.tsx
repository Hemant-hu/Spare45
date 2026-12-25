import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Keyboard,
  Loader2,
  Lock,
  MapPin,
  Mic,
  Package,
  Radio,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LossTicker } from "../components/LossTicker";
import { NagpurMap } from "../components/NagpurMap";
import { PhotoPinCanvas } from "../components/PhotoPinCanvas";
import {
  createSosInDb,
  fetchSampleFile,
  matchParts,
  parseSos,
  respondToSos,
  triggerPullBroadcast,
} from "../lib/api";
import { findLocalVerifiedMatches } from "../lib/storekeeperSearch";
import { collectStorekeeperUnit, loadStorekeeperItems } from "../lib/storekeeperStorage";
import type {
  AccountProfile,
  BroadcastResponse,
  ClusterZone,
  LiveOffer,
  MatchResultItem,
  OfferNotification,
  SOSParseResponse,
  SosDraft,
  StorekeeperItem,
} from "../types";

interface SosPageProps {
  cluster: ClusterZone;
  currentAccount: AccountProfile;
  initialSos?: SOSParseResponse | null;
  initialSosId?: string | null;
  initialMatches?: MatchResultItem[];
  draft?: SosDraft | null;
  onDraftChange?: (draft: SosDraft) => void;
  notifications?: OfferNotification[];
  onAcceptNotification?: (notif: OfferNotification) => void;
  onSelectMatch: (
    sos: SOSParseResponse,
    match: MatchResultItem,
    existingOffer?: LiveOffer,
    sosId?: string | null
  ) => void;
  onNotify?: (msg: string) => void;
}

export function SosPage({
  cluster,
  currentAccount,
  initialSos = null,
  initialSosId = null,
  initialMatches = [],
  draft = null,
  onDraftChange,
  notifications = [],
  onAcceptNotification,
  onSelectMatch,
  onNotify,
}: SosPageProps) {
  const [tab, setTab] = useState<"photo" | "voice" | "text">(draft?.tab || "text");
  const [textQuery, setTextQuery] = useState(
    draft?.textQuery ?? "Line stopped urgent need SKF 6205-2RS bearing"
  );
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [radiusKm, setRadiusKm] = useState(draft?.radiusKm ?? 10);
  const [loading, setLoading] = useState(false);
  const [sosResult, setSosResult] = useState<SOSParseResponse | null>(draft?.sosResult ?? initialSos);
  const [matches, setMatches] = useState<MatchResultItem[]>(
    draft?.matches?.length ? draft.matches : initialMatches
  );
  const [activeSosId, setActiveSosId] = useState<string | null>(draft?.activeSosId ?? initialSosId);
  const [expandedSpecId, setExpandedSpecId] = useState<string | null>(draft?.expandedSpecId ?? null);
  const [broadcastData, setBroadcastData] = useState<BroadcastResponse | null>(
    draft?.broadcastData ?? null
  );
  const [localStockMatch, setLocalStockMatch] = useState<StorekeeperItem | null>(null);
  const [localCollectedMsg, setLocalCollectedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialSos) setSosResult(initialSos);
    if (initialSosId) setActiveSosId(initialSosId);
    if (initialMatches.length > 0) setMatches(initialMatches);
  }, [initialSos, initialSosId, initialMatches]);

  useEffect(() => {
    onDraftChange?.({
      tab,
      textQuery,
      radiusKm,
      sosResult,
      matches,
      activeSosId,
      broadcastData,
      expandedSpecId,
    });
  }, [tab, textQuery, radiusKm, sosResult, matches, activeSosId, broadcastData, expandedSpecId]);
  const [recording, setRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<string>("");
  const [liveTranscript, setLiveTranscript] = useState<string>("");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<any>(null);
  const transcriptRef = useRef<string>("");
  const chunksRef = useRef<BlobPart[]>([]);

  const coords = { lat: currentAccount.lat, lng: currentAccount.lng };

  async function proceedExternalSos(parsed: SOSParseResponse) {
    setLocalStockMatch(null);
    const sosId = await createSosInDb(parsed, currentAccount);
    setActiveSosId(sosId);
    if (sosId) {
      onNotify?.(`SOS ${sosId} sent to all other factories (excluding ${currentAccount.name})!`);
    }
    const matchRes = await matchParts(parsed, coords, radiusKm, currentAccount.id);
    setMatches(matchRes.matches);
  }

  async function handleSearch(overrideText?: string, overrideAudio?: Blob | null, overrideImage?: File | null) {
    setLoading(true);
    setBroadcastData(null);
    setLocalStockMatch(null);
    setLocalCollectedMsg(null);
    try {
      const textToSend =
        overrideText ??
        (tab === "text" ? textQuery : tab === "voice" ? transcriptRef.current || undefined : undefined);
      const imgToSend = overrideImage ?? (tab === "photo" ? photoFile : null);
      const parsed = await parseSos({
        text: textToSend,
        image: imgToSend,
        audio: overrideAudio ?? (tab === "voice" ? audioBlob : null),
      });
      setSosResult(parsed);

      // Check current factory's verified local storekeeper inventory BEFORE external SOS
      const localItems = loadStorekeeperItems(currentAccount.id);
      const localMatches = findLocalVerifiedMatches(localItems, parsed);
      if (localMatches.length > 0) {
        setLocalStockMatch(localMatches[0]);
        setMatches([]);
        setActiveSosId(null);
        onNotify?.(
          `Found ${localMatches[0].partCode} inside ${currentAccount.name} — external broadcast paused.`
        );
        return;
      }

      await proceedExternalSos(parsed);
    } finally {
      setLoading(false);
    }
  }

  function handleCollectLocally() {
    if (!localStockMatch) return;
    const { updated } = collectStorekeeperUnit(currentAccount.id, localStockMatch.id);
    if (updated) {
      setLocalStockMatch(updated);
      setLocalCollectedMsg(
        `Collected 1 unit locally from ${updated.room} → ${updated.rack} → ${updated.shelf} → ${updated.bin}. ${updated.qty} unit(s) remaining.`
      );
      onNotify?.(`Collected 1 unit of ${updated.partCode} locally (${updated.qty} left)!`);
    }
  }

  async function handleSearchExternalAnyway() {
    if (!sosResult) return;
    setLoading(true);
    try {
      await proceedExternalSos(sosResult);
    } finally {
      setLoading(false);
    }
  }

  async function handleTryRealBearingPhoto() {
    try {
      const file = await fetchSampleFile("broken_bearing_demo.jpg", "image/jpeg");
      setTab("photo");
      setPhotoFile(file);
      setPhotoPreviewUrl(URL.createObjectURL(file));
      await handleSearch(undefined, null, file);
    } catch {
      onNotify?.("Could not load sample bearing photo—check backend connection.");
    }
  }

  async function handleToggleRecording() {
    if (recording && mediaRecorderRef.current) {
      recognitionRef.current?.stop?.();
      mediaRecorderRef.current.stop();
      setRecording(false);
      setVoiceStatus("Processing voice note...");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceStatus("Microphone not supported. Use Demo Voice Note below.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      transcriptRef.current = "";
      setLiveTranscript("");

      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.lang = "en-IN";
        rec.interimResults = true;
        rec.continuous = true;
        rec.onresult = (ev: any) => {
          let full = "";
          for (let i = 0; i < ev.results.length; i++) full += ev.results[i][0].transcript + " ";
          transcriptRef.current = full.trim();
          setLiveTranscript(transcriptRef.current);
        };
        rec.onerror = () => {};
        rec.start();
        recognitionRef.current = rec;
      }

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        setAudioBlob(blob);
        const spoken = transcriptRef.current;
        setVoiceStatus(spoken ? `Heard: "${spoken}"` : "Voice note recorded! Searching...");
        handleSearch(spoken || undefined, blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setVoiceStatus("Listening... Speak clearly, then tap mic again to stop");
    } catch {
      setVoiceStatus("Microphone access denied. Use Demo Voice Note below.");
    }
  }

  function handleVoiceDemo() {
    setVoiceStatus("Simulated Hindi voice note...");
    const demoVoice = "Line band hai, SKF 6205 bearing chahiye urgent Hingna MIDC";
    setTextQuery(demoVoice);
    handleSearch(demoVoice);
  }

  async function handleLiveBroadcast() {
    if (!activeSosId) return;
    const res = await triggerPullBroadcast(activeSosId);
    if (res) {
      setBroadcastData(res);
      onNotify?.(`Live Pull Broadcast sent to ${res.pinged_count} unindexed dealers!`);
    }
  }

  async function handleSimulateDealerReply() {
    if (!activeSosId || !sosResult) return;
    await respondToSos(
      activeSosId,
      { id: "dlr-unindexed-01", name: "Ambika Bearings & Mill Store (Hingna)", cluster: "Hingna MIDC, Nagpur" },
      { mode: "buy", price: 640, part_code: sosResult.part_code, brand: sosResult.brand }
    );
    onNotify?.("Dealer replied! Check Live Provider Replies or Bell notifications.");
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 lg:pb-12 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">
            Emergency Breakdown SOS · {currentAccount.name}
          </h1>
          <p className="text-sm text-slate-500">
            Snap a broken part, speak in Hindi/Marathi/English, or enter a part code.
          </p>
        </div>
      </div>

      {/* Real-Time Production Line-Down Loss Ticker */}
      {sosResult && <LossTicker rescued={false} ratePerMin={420} />}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 min-w-0 space-y-5 order-2 lg:order-1">
          {/* SOS Input Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1 rounded-xl">
              {[
                { id: "photo" as const, label: "Photo", icon: Camera },
                { id: "voice" as const, label: "Voice Note", icon: Mic },
                { id: "text" as const, label: "Text / Code", icon: Keyboard },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
                      tab === t.id ? "bg-white text-[#0F172A] shadow-sm" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {tab === "photo" && (
              <div className="space-y-3">
                <label className="block border-2 border-dashed border-slate-300 hover:border-[#F97316] rounded-xl p-5 text-center cursor-pointer transition bg-slate-50">
                  {photoPreviewUrl ? (
                    <img
                      src={photoPreviewUrl}
                      alt="Broken part preview"
                      className="w-44 h-28 object-cover rounded-lg mx-auto mb-2 border border-slate-200"
                    />
                  ) : (
                    <Camera className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  )}
                  <p className="text-sm font-semibold text-slate-700">
                    {photoFile ? photoFile.name : "Upload or capture photo of broken part / nameplate"}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">Sent directly to Gemini Vision</p>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setPhotoFile(f);
                      setPhotoPreviewUrl(f ? URL.createObjectURL(f) : null);
                    }}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleTryRealBearingPhoto}
                    className="text-xs px-3 py-1.5 rounded-lg bg-orange-50 border border-orange-200 hover:bg-orange-100 font-bold text-[#F97316]"
                  >
                    Try Real Broken Bearing Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSearch("Omron 24V Proximity Sensor E2E-X5ME1")}
                    className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-medium text-slate-700"
                  >
                    Demo: Sensor Nameplate
                  </button>
                </div>
              </div>
            )}

            {tab === "voice" && (
              <div className="border border-slate-200 rounded-xl p-6 text-center bg-slate-50 space-y-3">
                <button
                  type="button"
                  onClick={handleToggleRecording}
                  className={`w-16 h-16 rounded-full mx-auto flex items-center justify-center text-white shadow-md transition ${
                    recording ? "bg-red-500 animate-pulse" : "bg-[#F97316] hover:bg-orange-600"
                  }`}
                >
                  <Mic className="w-7 h-7" />
                </button>
                <p className="text-sm font-semibold text-slate-700">
                  {voiceStatus || "Tap mic to record (Hindi / Marathi / English)"}
                </p>
                {liveTranscript && (
                  <p className="text-xs italic text-[#2563EB] bg-blue-50 rounded-lg px-3 py-1.5">
                    &ldquo;{liveTranscript}&rdquo;
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleVoiceDemo}
                  className="text-xs px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 font-semibold text-slate-700"
                >
                  Demo: Hindi Voice Note
                </button>
              </div>
            )}

            {tab === "text" && (
              <div className="space-y-3">
                <textarea
                  rows={2}
                  value={textQuery}
                  onChange={(e) => setTextQuery(e.target.value)}
                  placeholder="e.g. SKF 6205 bearing urgent, 25x52x15mm, B-52 patta..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                />
                <div className="flex flex-wrap gap-2">
                  {["SKF 6205-2RS bearing", "25x52x15 bearing", "Fenner B-52 V-Belt", "Omron 24V proximity sensor"].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTextQuery(preset)}
                      className="text-xs px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <span>Radius:</span>
                <select
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white font-semibold"
                >
                  <option value={5}>5 km</option>
                  <option value={10}>10 km</option>
                  <option value={15}>15 km</option>
                </select>
              </div>

              <button
                onClick={() => handleSearch()}
                disabled={loading}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white font-semibold text-sm shadow-sm transition disabled:opacity-60"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                Find Spare Part Now
              </button>
            </div>
          </div>

          {/* AI Identification Banner */}
          {sosResult && (
            <div className="bg-blue-50/80 border border-blue-200 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB] uppercase">
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Identified ({Math.round(sosResult.confidence * 100)}% · {sosResult.mode})
                </span>
                <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[11px] font-bold uppercase">
                  {sosResult.urgency}
                </span>
              </div>
              <div className="text-base font-bold text-[#0F172A]">
                {sosResult.brand} {sosResult.part_code} — {sosResult.part_name}
              </div>
              {sosResult.raw_transcript && (
                <div className="text-xs italic text-slate-600">
                  Heard: &ldquo;{sosResult.raw_transcript}&rdquo;
                </div>
              )}
              <div className="text-xs text-slate-600">{sosResult.specs}</div>
              {sosResult.equivalents.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-semibold text-slate-500">Drop-In Equivalents:</span>
                  {sosResult.equivalents.map((eq) => (
                    <span
                      key={eq}
                      className="px-2 py-0.5 rounded-md bg-white border border-blue-200 font-mono text-[11px] font-semibold text-[#2563EB]"
                    >
                      {eq}
                    </span>
                  ))}
                </div>
              )}
              {activeSosId && (
                <div className="mt-2 pt-2 border-t border-blue-200/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Broadcasted {activeSosId} to every other factory (excluding {currentAccount.name})
                  </span>
                  <span className="font-mono text-[11px] text-blue-700 font-semibold">
                    {notifications.length > 0
                      ? `${notifications.length} factory response(s) received`
                      : "Waiting for factory acceptance..."}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Internal Factory Storekeeper Match (checked BEFORE external SOS) */}
          {localStockMatch && (
            <div className="bg-emerald-50 border-2 border-emerald-400 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-extrabold uppercase tracking-wide">
                  <CheckCircle2 className="w-4 h-4" />
                  Good news! This part is already inside your factory.
                </span>
                <span className="text-xs font-bold text-emerald-800">
                  External SOS not broadcasted
                </span>
              </div>

              <div className="grid sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-6 space-y-2">
                  <h3 className="text-lg font-extrabold text-[#0F172A]">
                    {localStockMatch.partName}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#2563EB]">
                    <MapPin className="w-4 h-4 text-[#F97316] shrink-0" />
                    {localStockMatch.room} → {localStockMatch.rack} → {localStockMatch.shelf} → {localStockMatch.bin}
                  </div>
                  <div className="text-sm font-extrabold text-emerald-800">
                    {localStockMatch.qty} {localStockMatch.qty === 1 ? "unit" : "units"} available inside store
                  </div>

                  {localCollectedMsg && (
                    <div className="text-xs font-bold text-emerald-900 bg-white border border-emerald-200 rounded-xl px-3 py-2">
                      {localCollectedMsg}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={localStockMatch.qty <= 0}
                      onClick={handleCollectLocally}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs sm:text-sm font-bold shadow-sm disabled:opacity-40 transition"
                    >
                      <Package className="w-4 h-4" />
                      Collect Locally
                    </button>

                    <button
                      type="button"
                      onClick={handleSearchExternalAnyway}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-[#0F172A] text-xs sm:text-sm font-semibold transition"
                    >
                      Search External Network Anyway
                    </button>
                  </div>
                </div>

                <div className="sm:col-span-6">
                  <PhotoPinCanvas
                    photoDataUrl={localStockMatch.photoDataUrl}
                    pinX={localStockMatch.pinX}
                    pinY={localStockMatch.pinY}
                    isDemoPhoto={localStockMatch.isDemoPhoto}
                    label={localStockMatch.partCode}
                    heightClass="h-44"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Live Replies from Other Accounts */}
          {notifications.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-sm font-bold text-emerald-700 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                Live Provider Replies ({notifications.length})
              </h2>
              {notifications.map((notif) => (
                <div
                  key={notif.id}
                  className="bg-emerald-50/70 rounded-2xl border-2 border-emerald-300 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-extrabold text-emerald-950">
                      {notif.offer.provider_label} confirmed: &ldquo;Yes, I have this!&rdquo;
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-800">
                      <span className="font-mono font-bold">
                        {notif.brand} {notif.part_code} ({notif.sos_id})
                      </span>
                      <span>
                        ·{" "}
                        {notif.offer.mode === "borrow_replace"
                          ? "Borrow & Auto-Replace"
                          : `Buy ₹${notif.offer.price}`}
                      </span>
                      <span>· ~{notif.offer.eta_mins} mins</span>
                    </div>
                  </div>
                  <button
                    onClick={() => onAcceptNotification?.(notif)}
                    className="px-4 py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs sm:text-sm font-bold whitespace-nowrap"
                  >
                    Accept &amp; Start Dispatch →
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Match Results */}
          {sosResult && !localStockMatch && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Nearby Matches ({matches.length}) {activeSosId ? `· ${activeSosId}` : ""}
                </h2>
                <span className="text-xs text-slate-500">Self-inventory excluded · Blind Index</span>
              </div>

              {matches.map((m) => {
                const isExpanded = expandedSpecId === m.provider_id;
                return (
                  <div
                    key={m.provider_id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3 hover:border-orange-300 transition"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {m.is_anonymized && <Lock className="w-3.5 h-3.5 text-[#2563EB]" />}
                          <span className="font-bold text-[#0F172A] text-sm">{m.provider_label}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            {Math.round(m.match_score * 100)}% {m.match_type === "exact" ? "Exact Match" : "Equivalent"}
                          </span>

                          {m.mode === "borrow_replace" ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#2563EB] font-semibold border border-blue-200">
                              Borrow &amp; Auto-Replace
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                              Buy Now · ₹{m.price}
                            </span>
                          )}

                          <span className="font-mono text-slate-600 font-semibold">
                            {m.brand} {m.part_code}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#F97316]">
                            <Clock className="w-3.5 h-3.5" /> ~{m.eta_mins} mins
                          </span>
                          <button
                            type="button"
                            onClick={() => setExpandedSpecId(isExpanded ? null : m.provider_id)}
                            className="inline-flex items-center gap-1 font-bold text-[#2563EB] hover:underline"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Spec Equivalence Proof
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      <button
                        onClick={() => onSelectMatch(sosResult, m, undefined, activeSosId)}
                        className="px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold whitespace-nowrap transition"
                      >
                        Request &amp; Verify
                      </button>
                    </div>

                    {/* Side-by-Side Technical Spec Equivalence Proof */}
                    {isExpanded && (
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#0F172A]">Engineering Tolerance Comparison</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              m.risk_level === "drop-in_safe"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {m.risk_level?.replace("_", " ") || "drop-in safe"}
                          </span>
                        </div>
                        <p className="text-slate-600">{m.compatibility_notes}</p>
                        {m.technical_specs && Object.keys(m.technical_specs).length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                            {Object.entries(m.technical_specs).map(([k, v]) => (
                              <div key={k} className="bg-white rounded-lg border border-slate-200 p-2">
                                <div className="text-[10px] uppercase text-slate-400 font-bold">
                                  {k.replace(/_/g, " ")}
                                </div>
                                <div className="font-mono font-semibold text-[#0F172A]">{v}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Real Live Pull Broadcast */}
              <div className="bg-slate-100 rounded-2xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
                    <p className="text-xs text-slate-600">
                      Need unindexed local shops? Broadcast an instant WhatsApp SOS to nearby Nagpur dealers.
                    </p>
                  </div>
                  <button
                    onClick={handleLiveBroadcast}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-[#0F172A] whitespace-nowrap"
                  >
                    <Radio className="w-3.5 h-3.5 text-[#F97316]" />
                    {broadcastData ? `Pinged ${broadcastData.pinged_count} Dealers ✓` : "Send Live Pull Broadcast"}
                  </button>
                </div>

                {broadcastData && (
                  <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5 text-xs">
                    <div className="font-bold text-[#0F172A]">WhatsApp Alert Sent to Unindexed Dealers:</div>
                    <div className="font-mono text-[11px] bg-slate-50 p-2 rounded border border-slate-200 text-slate-700">
                      {broadcastData.whatsapp_message}
                    </div>
                    <div className="space-y-1.5">
                      {broadcastData.dealers.map((d) => (
                        <div key={d.dealer_id} className="flex items-center justify-between gap-2">
                          <span className="text-slate-700 font-medium">
                            {d.name} ({d.distance_km} km)
                          </span>
                          <a
                            href={d.wa_link}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-700 font-bold hover:underline"
                          >
                            Open WhatsApp <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={handleSimulateDealerReply}
                      className="w-full py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold"
                    >
                      Simulate Instant Dealer Reply (₹640 · Ready Now)
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Interactive Nagpur Map */}
        <div className="lg:col-span-5 min-w-0 order-1 lg:order-2">
          <NagpurMap
            matches={matches}
            center={[currentAccount.lat, currentAccount.lng]}
            requesterLabel={currentAccount.name}
            title="Live Cluster Match Map"
            subtitle={`${cluster} · ${radiusKm} km search radius`}
            heightClass="h-56 lg:h-80"
          />
        </div>
      </div>
    </div>
  );
}
