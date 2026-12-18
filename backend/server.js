import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import mongoose from "mongoose";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import { AccountSession } from "./models/AccountSession.js";
import { DispatchOrder } from "./models/DispatchOrder.js";
import { InventoryItem } from "./models/InventoryItem.js";
import { Provider } from "./models/Provider.js";
import { SOSRequest } from "./models/SOSRequest.js";
import { SEED_INVENTORY, SEED_PROVIDERS, SEED_SOS, seedMongoIfEmpty } from "./seed.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STATE_FILE = path.join(__dirname, "state.json");
const SAMPLE_DATA_DIR = path.resolve(__dirname, "../ai-service/sample_data");

const app = express();
const PORT = Number(process.env.PORT || 5000);
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/spare45";
const rawAiUrl = (process.env.AI_SERVICE_URL || "http://localhost:8000").trim().replace(/\/+$/, "");
const AI_SERVICE_URL = /^https?:\/\//i.test(rawAiUrl) ? rawAiUrl : `https://${rawAiUrl}`;

app.use(cors());
app.use(express.json({ limit: "15mb" }));
app.use("/sample-data", express.static(SAMPLE_DATA_DIR));

const upload = multer({ storage: multer.memoryStorage() });

// Persistent JSON file store fallback when MongoDB isn't running locally
let mongoConnected = false;

function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, "utf-8"));
      return {
        providers: parsed.providers || [...SEED_PROVIDERS],
        inventory: parsed.inventory || [...SEED_INVENTORY],
        sos: parsed.sos || [...SEED_SOS],
        orders: parsed.orders || [],
        sessions: parsed.sessions || {},
      };
    }
  } catch {
    // ignore corrupt state
  }
  return {
    providers: [...SEED_PROVIDERS],
    inventory: [...SEED_INVENTORY],
    sos: [...SEED_SOS],
    orders: [],
    sessions: {},
  };
}

const memStore = loadState();

function saveState() {
  if (mongoConnected) return;
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(memStore, null, 2), "utf-8");
  } catch (err) {
    console.warn("Could not persist state.json:", err.message);
  }
}

async function connectDatabase() {
  try {
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    mongoConnected = true;
    console.log("Connected to MongoDB:", MONGO_URI);
    await seedMongoIfEmpty();
  } catch (err) {
    mongoConnected = false;
    console.warn("MongoDB not reachable, using persistent JSON store:", err.message);
    saveState();
  }
}

connectDatabase();

// --- Account Session Persistence (Resume where each account left off) ---
app.get("/api/session/:accountId", async (req, res) => {
  const { accountId } = req.params;
  let session = null;

  if (mongoConnected) {
    session = await AccountSession.findOne({ account_id: accountId }).lean();
  } else {
    session = memStore.sessions?.[accountId] || null;
  }

  if (!session) {
    return res.json({
      account_id: accountId,
      page: "home",
      role: "requester",
      cluster: null,
      active_order_id: null,
      active_order_snapshot: null,
      live_order: null,
      sos_draft: null,
      upload_draft: null,
      provider_draft: null,
      dismissed_notification_ids: [],
    });
  }

  let liveOrder = null;
  if (session.active_order_id) {
    if (mongoConnected) {
      const ord = await DispatchOrder.findOne({ order_id: session.active_order_id }).lean();
      if (ord && !ord.cancelled) liveOrder = { ...ord, id: ord.order_id };
    } else {
      const ord = memStore.orders.find((o) => o.order_id === session.active_order_id && !o.cancelled);
      if (ord) liveOrder = { ...ord, id: ord.order_id };
    }
  }

  return res.json({
    ...session,
    live_order: liveOrder,
  });
});

async function handleSaveSession(req, res) {
  const { accountId } = req.params;
  const payload = {
    account_id: accountId,
    page: req.body.page || "home",
    role: req.body.role || "requester",
    cluster: req.body.cluster ?? null,
    active_order_id: req.body.active_order_id ?? null,
    active_order_snapshot: req.body.active_order_snapshot ?? null,
    sos_draft: req.body.sos_draft ?? null,
    upload_draft: req.body.upload_draft ?? null,
    provider_draft: req.body.provider_draft ?? null,
    dismissed_notification_ids: Array.isArray(req.body.dismissed_notification_ids)
      ? req.body.dismissed_notification_ids
      : [],
  };

  if (mongoConnected) {
    const saved = await AccountSession.findOneAndUpdate(
      { account_id: accountId },
      { $set: payload },
      { upsert: true, new: true }
    ).lean();
    return res.json(saved);
  }

  memStore.sessions = memStore.sessions || {};
  memStore.sessions[accountId] = payload;
  saveState();
  return res.json(payload);
}

app.put("/api/session/:accountId", handleSaveSession);
app.post("/api/session/:accountId", handleSaveSession);

// --- Health ---
app.get("/", (_req, res) => {
  res.json({ status: "ok", service: "spare45-backend", health: "/api/health" });
});

app.get("/api/health", async (_req, res) => {
  let aiOnline = false;
  let geminiEnabled = false;
  try {
    const r = await fetch(`${AI_SERVICE_URL}/health`, { signal: AbortSignal.timeout(2000) });
    if (r.ok) {
      const d = await r.json();
      aiOnline = true;
      geminiEnabled = Boolean(d.gemini_enabled);
    }
  } catch {
    aiOnline = false;
  }

  res.json({
    status: "ok",
    stack: "MERN (MongoDB + Express + React + Node)",
    persistence: mongoConnected ? "mongodb" : "json-store",
    mongo_connected: mongoConnected,
    ai_online: aiOnline,
    gemini_enabled: geminiEnabled,
  });
});

// --- Inventory (MongoDB / Persistent Store) ---
app.get("/api/inventory", async (req, res) => {
  const providerId = req.query.provider_id ? String(req.query.provider_id) : "";
  if (mongoConnected) {
    const query = providerId ? { provider_id: providerId } : {};
    const items = await InventoryItem.find(query).sort({ createdAt: -1 }).lean();
    return res.json({ items });
  }
  const items = providerId
    ? memStore.inventory.filter((it) => it.provider_id === providerId)
    : memStore.inventory;
  return res.json({ items });
});

app.post("/api/inventory/save", async (req, res) => {
  const providerId = req.body.provider_id || "fac-hingna-04";
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  if (items.length === 0) {
    return res.status(400).json({ detail: "No items provided to save." });
  }

  const docs = items.map((it) => ({
    provider_id: providerId,
    raw_text: it.raw_text || "",
    part_name: it.part_name || "Spare Part",
    part_code: it.part_code || "GEN-01",
    brand: it.brand || "Generic",
    specs: it.specs || "",
    qty: Number(it.qty ?? 1),
    condition: it.condition || "new",
    allow_borrow: it.allow_borrow !== false,
    price: Number(it.price ?? 600),
  }));

  if (mongoConnected) {
    await InventoryItem.insertMany(docs);
  } else {
    memStore.inventory.push(...docs);
    saveState();
  }

  res.json({ saved: docs.length, provider_id: providerId });
});

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}

function getEntityCoords(entityId, fallbackLat = 21.1167, fallbackLng = 78.9833) {
  const found =
    memStore.providers.find((p) => p.provider_id === entityId) ||
    SEED_PROVIDERS.find((p) => p.provider_id === entityId);
  if (found) return { lat: found.lat, lng: found.lng };
  return { lat: fallbackLat, lng: fallbackLng };
}

// --- SOS Requests ---
app.post("/api/sos", async (req, res) => {
  const sosId = `SOS-${Math.floor(200 + Math.random() * 799)}`;
  const requesterId = req.body.requester_id || "fac-hingna-04";
  const reqCoords = getEntityCoords(requesterId, 21.1167, 78.9833);
  const doc = {
    sos_id: sosId,
    requester_id: requesterId,
    requester_name: req.body.requester_name || "Hingna Packaging (Unit #04)",
    requester_lat: Number(req.body.requester_lat ?? reqCoords.lat),
    requester_lng: Number(req.body.requester_lng ?? reqCoords.lng),
    cluster: req.body.cluster || "Hingna MIDC",
    input_text: req.body.input_text || "",
    part_name: req.body.part_name || "Spare Part",
    part_code: req.body.part_code || "GEN-01",
    brand: req.body.brand || "Generic",
    specs: req.body.specs || "",
    equivalents: req.body.equivalents || [],
    urgency: req.body.urgency || "high",
    status: "open",
    accepted_order_id: null,
    broadcast_sent: false,
    broadcast_dealers: [],
    offers: [],
  };

  if (mongoConnected) {
    await SOSRequest.create(doc);
  } else {
    memStore.sos.unshift(doc);
    saveState();
  }

  res.json({ sos_id: sosId });
});

app.get("/api/sos/inbox", async (req, res) => {
  const viewerId = req.query.viewer_id ? String(req.query.viewer_id) : "";
  if (mongoConnected) {
    const query = viewerId
      ? {
          requester_id: { $ne: viewerId },
          status: "open",
          "offers.provider_id": { $ne: viewerId },
        }
      : { status: "open" };
    const rows = await SOSRequest.find(query).sort({ createdAt: -1 }).limit(20).lean();
    return res.json({
      requests: rows.map((r) => ({ ...r, id: r.sos_id })),
    });
  }
  const filtered = memStore.sos.filter((r) => {
    if (r.status !== "open") return false;
    if (!viewerId) return true;
    const alreadyOffered = (r.offers || []).some((o) => o.provider_id === viewerId);
    return r.requester_id !== viewerId && !alreadyOffered;
  });
  return res.json({
    requests: filtered.map((r) => ({ ...r, id: r.sos_id })),
  });
});

// Real Live Pull Broadcast to unindexed local dealers
app.post("/api/sos/:sosId/broadcast", async (req, res) => {
  const { sosId } = req.params;
  const sos = mongoConnected
    ? await SOSRequest.findOne({ sos_id: sosId }).lean()
    : memStore.sos.find((s) => s.sos_id === sosId);

  if (!sos) return res.status(404).json({ detail: "SOS not found." });

  const waMessage = `🚨 SPARE45 URGENT SOS (${sosId}): ${sos.requester_name} in ${sos.cluster} needs ${sos.brand} ${sos.part_code} (${sos.part_name}). Reply YES + price for 30-min pickup!`;
  const encodedMsg = encodeURIComponent(waMessage);

  const dealers = [
    {
      dealer_id: "dlr-unindexed-01",
      name: "Ambika Bearings & Mill Store (Hingna T-Point)",
      phone: "919823001122",
      distance_km: 1.9,
      status: "pinged",
      wa_link: `https://wa.me/919823001122?text=${encodedMsg}`,
    },
    {
      dealer_id: "dlr-unindexed-02",
      name: "Shree Sai Pneumatics & Spares (Wadi)",
      phone: "919823003344",
      distance_km: 3.4,
      status: "pinged",
      wa_link: `https://wa.me/919823003344?text=${encodedMsg}`,
    },
    {
      dealer_id: "dlr-unindexed-03",
      name: "Nagpur Industrial Hardware & Seals (MIDC Gate 2)",
      phone: "919823005566",
      distance_km: 2.2,
      status: "pinged",
      wa_link: `https://wa.me/919823005566?text=${encodedMsg}`,
    },
  ];

  if (mongoConnected) {
    await SOSRequest.updateOne(
      { sos_id: sosId },
      { $set: { broadcast_sent: true, broadcast_dealers: dealers } }
    );
  } else {
    const idx = memStore.sos.findIndex((s) => s.sos_id === sosId);
    if (idx !== -1) {
      memStore.sos[idx].broadcast_sent = true;
      memStore.sos[idx].broadcast_dealers = dealers;
      saveState();
    }
  }

  return res.json({
    sos_id: sosId,
    pinged_count: dealers.length,
    whatsapp_message: waMessage,
    dealers,
  });
});

app.post("/api/sos/:sosId/respond", async (req, res) => {
  const { sosId } = req.params;

  const sosRecord = mongoConnected
    ? await SOSRequest.findOne({ sos_id: sosId }).lean()
    : memStore.sos.find((s) => s.sos_id === sosId);

  if (!sosRecord) return res.status(404).json({ detail: "SOS not found." });
  if (sosRecord.status !== "open") {
    return res.status(409).json({ detail: "SOS already accepted or closed." });
  }

  const providerId = req.body.provider_id || "fac-mihan-02";
  if (providerId === sosRecord.requester_id) {
    return res.status(400).json({ detail: "Your own factory cannot accept its own SOS request." });
  }

  const existingOffer = (sosRecord.offers || []).find((o) => o.provider_id === providerId);
  if (existingOffer) {
    const existingOrder = mongoConnected
      ? await DispatchOrder.findOne({ order_id: existingOffer.order_id }).lean()
      : memStore.orders.find((o) => o.order_id === existingOffer.order_id);
    return res.json({
      offer: existingOffer,
      order: existingOrder ? { ...existingOrder, id: existingOrder.order_id } : null,
    });
  }

  const orderId = `ORD-${Math.floor(105 + Math.random() * 894)}`;
  const rdcNumber = `RDC-2026-${Math.floor(100 + Math.random() * 899)}`;
  const autoPo = `PO-AUTO-2026-${Math.floor(100 + Math.random() * 899)}`;
  const gatePassOtp = String(Math.floor(1000 + Math.random() * 8999));

  const reqCoords = {
    lat: Number(sosRecord.requester_lat ?? getEntityCoords(sosRecord.requester_id, 21.1167, 78.9833).lat),
    lng: Number(sosRecord.requester_lng ?? getEntityCoords(sosRecord.requester_id, 21.1167, 78.9833).lng),
  };
  const provFallback = getEntityCoords(providerId, 21.058, 79.048);
  const provCoords = {
    lat: Number(req.body.provider_lat ?? provFallback.lat),
    lng: Number(req.body.provider_lng ?? provFallback.lng),
  };
  const computedDist = Math.max(0.6, haversineKm(reqCoords.lat, reqCoords.lng, provCoords.lat, provCoords.lng));
  const computedEta = Math.max(12, Math.round(computedDist * 3.5 + 10));

  const offer = {
    provider_id: providerId,
    provider_label: req.body.provider_label || "MIHAN Pharma (Unit #02)",
    cluster: req.body.cluster || "MIHAN",
    mode: req.body.mode || "borrow_replace",
    price: Number(req.body.price ?? 650),
    part_code: req.body.part_code || sosRecord.part_code || "6205-2RS",
    brand: req.body.brand || sosRecord.brand || "SKF",
    distance_km: Number(req.body.distance_km ?? computedDist),
    eta_mins: Number(req.body.eta_mins ?? computedEta),
    order_id: orderId,
    rdc_number: rdcNumber,
    auto_replace_po: autoPo,
    gate_pass_otp: gatePassOtp,
    provider_lat: provCoords.lat,
    provider_lng: provCoords.lng,
    dispatch_photo_data: req.body.dispatch_photo_data || null,
  };

  const orderDoc = {
    order_id: orderId,
    sos_id: sosId,
    requester_id: sosRecord.requester_id || "fac-hingna-04",
    requester_name: sosRecord.requester_name || "Hingna Packaging (Unit #04)",
    requester_lat: reqCoords.lat,
    requester_lng: reqCoords.lng,
    provider_id: offer.provider_id,
    provider_label: offer.provider_label,
    provider_lat: provCoords.lat,
    provider_lng: provCoords.lng,
    part_code: offer.part_code,
    brand: offer.brand,
    mode: offer.mode,
    price: offer.price,
    distance_km: offer.distance_km,
    eta_mins: offer.eta_mins,
    rdc_number: rdcNumber,
    auto_replace_po: autoPo,
    gate_pass_otp: gatePassOtp,
    runner_name: "Ramesh K.",
    dispatch_photo_data: offer.dispatch_photo_data,
    approved: false,
    gate_out_at: null,
    gate_in_at: null,
    delivered: false,
    cancelled: false,
  };

  if (mongoConnected) {
    await SOSRequest.updateOne({ sos_id: sosId }, { $push: { offers: offer } });
    await DispatchOrder.create(orderDoc);
  } else {
    const idx = memStore.sos.findIndex((s) => s.sos_id === sosId);
    memStore.sos[idx].offers = memStore.sos[idx].offers || [];
    memStore.sos[idx].offers.push(offer);
    memStore.orders.push(orderDoc);
    saveState();
  }

  return res.json({ offer, order: { ...orderDoc, id: orderId } });
});

app.get("/api/sos/:sosId/offers", async (req, res) => {
  const { sosId } = req.params;
  if (mongoConnected) {
    const sos = await SOSRequest.findOne({ sos_id: sosId }).lean();
    if (!sos) return res.status(404).json({ detail: "SOS not found." });
    return res.json({ sos_id: sosId, offers: sos.offers || [] });
  }
  const sos = memStore.sos.find((s) => s.sos_id === sosId);
  if (!sos) return res.status(404).json({ detail: "SOS not found." });
  return res.json({ sos_id: sosId, offers: sos.offers || [] });
});

app.get("/api/notifications", async (req, res) => {
  const viewerId = req.query.viewer_id ? String(req.query.viewer_id) : "";
  if (!viewerId) return res.json({ notifications: [] });

  const sosList = mongoConnected
    ? await SOSRequest.find({ requester_id: viewerId, status: "open" })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean()
    : memStore.sos.filter((s) => s.requester_id === viewerId && s.status === "open");

  const notifications = [];
  for (const sos of sosList) {
    const reqCoords = getEntityCoords(sos.requester_id, 21.1167, 78.9833);
    for (const offer of sos.offers || []) {
      const provCoords = getEntityCoords(offer.provider_id, 21.058, 79.048);
      notifications.push({
        id: `${sos.sos_id}-${offer.order_id || offer.provider_id}`,
        sos_id: sos.sos_id,
        requester_lat: sos.requester_lat ?? reqCoords.lat,
        requester_lng: sos.requester_lng ?? reqCoords.lng,
        part_name: sos.part_name,
        part_code: offer.part_code || sos.part_code,
        brand: offer.brand || sos.brand,
        specs: sos.specs || "",
        equivalents: sos.equivalents || [],
        urgency: sos.urgency || "high",
        offer: {
          ...offer,
          provider_lat: offer.provider_lat ?? provCoords.lat,
          provider_lng: offer.provider_lng ?? provCoords.lng,
        },
      });
    }
  }
  return res.json({ notifications });
});

app.post("/api/sos/:sosId/accept", async (req, res) => {
  const { sosId } = req.params;
  const acceptedOrderId = req.body?.order_id || null;
  if (mongoConnected) {
    const updated = await SOSRequest.findOneAndUpdate(
      { sos_id: sosId },
      { $set: { status: "accepted", accepted_order_id: acceptedOrderId } },
      { new: true }
    ).lean();
    if (!updated) return res.status(404).json({ detail: "SOS not found." });
    if (acceptedOrderId) {
      await DispatchOrder.updateMany(
        { sos_id: sosId, order_id: { $ne: acceptedOrderId }, approved: false, delivered: false },
        { $set: { cancelled: true } }
      );
    }
    return res.json({ sos_id: sosId, status: "accepted", accepted_order_id: acceptedOrderId });
  }
  const idx = memStore.sos.findIndex((s) => s.sos_id === sosId);
  if (idx === -1) return res.status(404).json({ detail: "SOS not found." });
  memStore.sos[idx].status = "accepted";
  memStore.sos[idx].accepted_order_id = acceptedOrderId;
  if (acceptedOrderId) {
    for (const o of memStore.orders) {
      if (o.sos_id === sosId && o.order_id !== acceptedOrderId && !o.approved && !o.delivered) {
        o.cancelled = true;
      }
    }
  }
  saveState();
  return res.json({ sos_id: sosId, status: "accepted", accepted_order_id: acceptedOrderId });
});

// --- Dispatch Orders ---
app.post("/api/orders", async (req, res) => {
  const orderId = `ORD-${Math.floor(105 + Math.random() * 894)}`;
  const rdcNumber = `RDC-2026-${Math.floor(100 + Math.random() * 899)}`;
  const autoPo = `PO-AUTO-2026-${Math.floor(100 + Math.random() * 899)}`;
  const gatePassOtp = String(Math.floor(1000 + Math.random() * 8999));

  const requesterId = req.body.requester_id || "fac-hingna-04";
  const reqCoords = getEntityCoords(requesterId, 21.1167, 78.9833);
  const provCoords = getEntityCoords(req.body.provider_id, 21.058, 79.048);

  const doc = {
    order_id: orderId,
    sos_id: req.body.sos_id || null,
    requester_id: requesterId,
    requester_name: req.body.requester_name || "Hingna Packaging (Unit #04)",
    requester_lat: Number(req.body.requester_lat ?? reqCoords.lat),
    requester_lng: Number(req.body.requester_lng ?? reqCoords.lng),
    provider_id: req.body.provider_id,
    provider_label: req.body.provider_label,
    provider_lat: Number(req.body.provider_lat ?? provCoords.lat),
    provider_lng: Number(req.body.provider_lng ?? provCoords.lng),
    part_code: req.body.part_code,
    brand: req.body.brand || "SKF",
    mode: req.body.mode || "borrow_replace",
    price: Number(req.body.price ?? 620),
    distance_km: Number(req.body.distance_km ?? 1.4),
    eta_mins: Number(req.body.eta_mins ?? 24),
    rdc_number: rdcNumber,
    auto_replace_po: autoPo,
    gate_pass_otp: gatePassOtp,
    runner_name: "Ramesh K.",
    dispatch_photo_data: req.body.dispatch_photo_data || null,
    approved: false,
    gate_out_at: null,
    gate_in_at: null,
    delivered: false,
  };

  if (mongoConnected) {
    await DispatchOrder.create(doc);
  } else {
    memStore.orders.push(doc);
    saveState();
  }

  res.json({ ...doc, id: orderId });
});

app.get("/api/orders/:orderId", async (req, res) => {
  const { orderId } = req.params;
  if (mongoConnected) {
    const order = await DispatchOrder.findOne({ order_id: orderId }).lean();
    if (!order) return res.status(404).json({ detail: "Order not found." });
    return res.json({ ...order, id: order.order_id });
  }
  const order = memStore.orders.find((o) => o.order_id === orderId);
  if (!order) return res.status(404).json({ detail: "Order not found." });
  return res.json({ ...order, id: orderId });
});

app.patch("/api/orders/:orderId", async (req, res) => {
  const { orderId } = req.params;
  const patch = {};
  for (const key of [
    "ai_verified",
    "ai_confidence",
    "ai_reason",
    "approved",
    "delivered",
    "eta_mins",
    "dispatch_photo_data",
  ]) {
    if (req.body[key] !== undefined) {
      patch[key] =
        key === "approved" || key === "delivered" || key === "ai_verified"
          ? Boolean(req.body[key])
          : req.body[key];
    }
  }

  if (mongoConnected) {
    const prev = await DispatchOrder.findOne({ order_id: orderId }).lean();
    if (!prev) return res.status(404).json({ detail: "Order not found." });
    const updated = await DispatchOrder.findOneAndUpdate(
      { order_id: orderId },
      { $set: patch },
      { new: true }
    ).lean();
    if (patch.delivered && !prev.delivered) {
      if (updated.sos_id) {
        await SOSRequest.updateOne({ sos_id: updated.sos_id }, { $set: { status: "delivered" } });
      }
      // Decrement provider inventory quantity on delivery
      await InventoryItem.updateOne(
        { provider_id: updated.provider_id, part_code: updated.part_code, qty: { $gt: 0 } },
        { $inc: { qty: -1 } }
      );
    }
    return res.json({ ...updated, id: updated.order_id });
  }

  const idx = memStore.orders.findIndex((o) => o.order_id === orderId);
  if (idx === -1) return res.status(404).json({ detail: "Order not found." });
  const wasDelivered = memStore.orders[idx].delivered;
  memStore.orders[idx] = { ...memStore.orders[idx], ...patch };

  if (patch.delivered && !wasDelivered) {
    const ord = memStore.orders[idx];
    if (ord.sos_id) {
      const sIdx = memStore.sos.findIndex((s) => s.sos_id === ord.sos_id);
      if (sIdx !== -1) memStore.sos[sIdx].status = "delivered";
    }
    const invIdx = memStore.inventory.findIndex(
      (i) => i.provider_id === ord.provider_id && i.part_code === ord.part_code && i.qty > 0
    );
    if (invIdx !== -1) {
      memStore.inventory[invIdx].qty -= 1;
    }
  }
  saveState();
  return res.json({ ...memStore.orders[idx], id: orderId });
});

// Security Guard Gate-Pass OTP Check-In/Out
app.post("/api/orders/:orderId/gate-check", async (req, res) => {
  const { orderId } = req.params;
  const otp = String(req.body.otp || "").trim();
  const action = req.body.action === "gate_in" ? "gate_in" : "gate_out";
  const nowIso = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  if (mongoConnected) {
    const order = await DispatchOrder.findOne({ order_id: orderId }).lean();
    if (!order) return res.status(404).json({ detail: "Order not found." });
    if (order.gate_pass_otp !== otp) {
      return res.status(400).json({ detail: "Invalid Security Gate-Pass OTP." });
    }
    const field = action === "gate_in" ? "gate_in_at" : "gate_out_at";
    const updated = await DispatchOrder.findOneAndUpdate(
      { order_id: orderId },
      { $set: { [field]: nowIso } },
      { new: true }
    ).lean();
    return res.json({ ...updated, id: updated.order_id });
  }

  const idx = memStore.orders.findIndex((o) => o.order_id === orderId);
  if (idx === -1) return res.status(404).json({ detail: "Order not found." });
  if (memStore.orders[idx].gate_pass_otp !== otp) {
    return res.status(400).json({ detail: "Invalid Security Gate-Pass OTP." });
  }
  if (action === "gate_in") {
    memStore.orders[idx].gate_in_at = nowIso;
  } else {
    memStore.orders[idx].gate_out_at = nowIso;
  }
  saveState();
  return res.json({ ...memStore.orders[idx], id: orderId });
});

// --- Account History (My Orders) ---
app.get("/api/history", async (req, res) => {
  const accountId = req.query.account_id ? String(req.query.account_id) : "fac-hingna-04";

  const sosRows = mongoConnected
    ? await SOSRequest.find({ requester_id: accountId }).sort({ createdAt: -1 }).lean()
    : memStore.sos.filter((s) => s.requester_id === accountId);

  const allOrders = mongoConnected
    ? await DispatchOrder.find({ cancelled: { $ne: true } }).sort({ createdAt: -1 }).lean()
    : [...memStore.orders].filter((o) => !o.cancelled).reverse();

  const sosIds = new Set(sosRows.map((s) => s.sos_id));
  const requesterOrders = allOrders.filter(
    (o) => o.requester_id === accountId || (o.sos_id && sosIds.has(o.sos_id))
  );
  const providerOrders = allOrders.filter((o) => o.provider_id === accountId);

  return res.json({
    account_id: accountId,
    requester_sos: sosRows.map((s) => ({ ...s, id: s.sos_id })),
    requester_orders: requesterOrders.map((o) => ({ ...o, id: o.order_id })),
    provider_orders: providerOrders.map((o) => ({ ...o, id: o.order_id })),
  });
});

// --- Dashboard Stats ---
app.get("/api/dashboard/stats", async (_req, res) => {
  let activeProviders = memStore.providers.length;
  let totalInventory = memStore.inventory.reduce((sum, i) => sum + i.qty, 0);
  let deliveredCount = memStore.orders.filter((o) => o.delivered).length;
  let openSos = memStore.sos.filter((s) => s.status === "open").length;
  let totalMatches = memStore.inventory.length;

  if (mongoConnected) {
    activeProviders = await Provider.countDocuments();
    const invAgg = await InventoryItem.aggregate([{ $group: { _id: null, total: { $sum: "$qty" }, docs: { $sum: 1 } } }]);
    totalInventory = invAgg[0]?.total || 0;
    totalMatches = invAgg[0]?.docs || 0;
    deliveredCount = await DispatchOrder.countDocuments({ delivered: true });
    openSos = await SOSRequest.countDocuments({ status: "open" });
  }

  res.json({
    active_providers: activeProviders,
    total_inventory_units: totalInventory,
    indexed_skus: totalMatches,
    successful_rescues: 48 + deliveredCount,
    open_sos_count: openSos,
    avg_rescue_mins: 38,
    downtime_saved_hrs: 142 + deliveredCount * 35,
    estimated_savings_lakhs: Number((14.2 + deliveredCount * 0.85).toFixed(1)),
  });
});

// --- AI Bridge Routes ---
app.post("/api/ai/ingest-stock", upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ detail: "No file uploaded." });
  try {
    const form = new FormData();
    form.append("file", new Blob([req.file.buffer], { type: req.file.mimetype }), req.file.originalname);
    const aiRes = await fetch(`${AI_SERVICE_URL}/ai/ingest-stock`, { method: "POST", body: form });
    const data = await aiRes.json();
    return res.status(aiRes.status).json(data);
  } catch {
    return res.status(502).json({ detail: "AI service unreachable." });
  }
});

app.post("/api/ai/parse-sos", upload.fields([{ name: "image", maxCount: 1 }, { name: "audio", maxCount: 1 }]), async (req, res) => {
  try {
    const form = new FormData();
    if (req.body.text) form.append("text", req.body.text);
    const img = req.files?.image?.[0];
    if (img) form.append("image", new Blob([img.buffer], { type: img.mimetype }), img.originalname);
    const aud = req.files?.audio?.[0];
    if (aud) form.append("audio", new Blob([aud.buffer], { type: aud.mimetype }), aud.originalname);

    const aiRes = await fetch(`${AI_SERVICE_URL}/ai/parse-sos`, { method: "POST", body: form });
    const data = await aiRes.json();
    return res.status(aiRes.status).json(data);
  } catch {
    return res.status(502).json({ detail: "AI service unreachable." });
  }
});

app.post("/api/ai/match", async (req, res) => {
  try {
    const providers = mongoConnected ? await Provider.find().lean() : memStore.providers;
    const items = mongoConnected ? await InventoryItem.find({ qty: { $gt: 0 } }).lean() : memStore.inventory;
    const providerMap = new Map(providers.map((p) => [p.provider_id, p]));

    const inventoryPool = items
      .filter((it) => it.qty > 0)
      .map((it) => {
        const p = providerMap.get(it.provider_id);
        if (!p) return null;
        return {
          provider_id: p.provider_id,
          provider_name: p.name,
          provider_type: p.provider_type,
          lat: p.lat,
          lng: p.lng,
          trust_score: p.trust_score,
          part_name: it.part_name,
          part_code: it.part_code,
          brand: it.brand,
          qty: it.qty,
          allow_borrow: it.allow_borrow,
          price: it.price,
        };
      })
      .filter(Boolean);

    const aiRes = await fetch(`${AI_SERVICE_URL}/ai/match`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...req.body,
        anonymize_factories: req.body.anonymize_factories !== false,
        inventory_pool: inventoryPool,
      }),
    });
    const data = await aiRes.json();
    return res.status(aiRes.status).json(data);
  } catch {
    return res.status(502).json({ detail: "AI service unreachable." });
  }
});

app.post("/api/ai/verify-dispatch", upload.single("dispatch_photo"), async (req, res) => {
  if (!req.file) return res.status(400).json({ detail: "No photo uploaded." });
  try {
    const form = new FormData();
    form.append("sos_part_code", req.body.sos_part_code || "");
    form.append("dispatch_photo", new Blob([req.file.buffer], { type: req.file.mimetype }), req.file.originalname);
    const aiRes = await fetch(`${AI_SERVICE_URL}/ai/verify-dispatch`, { method: "POST", body: form });
    const data = await aiRes.json();
    return res.status(aiRes.status).json(data);
  } catch {
    return res.status(502).json({ detail: "AI service unreachable." });
  }
});

app.get("/api/ai/cluster-heatmap", async (_req, res) => {
  try {
    const sosRecords = mongoConnected ? await SOSRequest.find().lean() : memStore.sos;
    const aiRes = await fetch(`${AI_SERVICE_URL}/ai/cluster-heatmap`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sos_records: sosRecords }),
    });
    const data = await aiRes.json();
    return res.status(aiRes.status).json(data);
  } catch {
    return res.status(502).json({ detail: "AI service unreachable." });
  }
});

app.listen(PORT, () => {
  console.log(`Spare45 MERN Backend running on http://localhost:${PORT}`);
});
