import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import { DispatchOrder } from "./models/DispatchOrder.js";
import { InventoryItem } from "./models/InventoryItem.js";
import { Provider } from "./models/Provider.js";
import { SOSRequest } from "./models/SOSRequest.js";
import { SEED_INVENTORY, SEED_PROVIDERS, SEED_SOS, seedMongoIfEmpty } from "./seed.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 5000);
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/spare45";
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || "http://localhost:8000";

app.use(cors());
app.use(express.json({ limit: "10mb" }));

const upload = multer({ storage: multer.memoryStorage() });

// In-memory fallback when MongoDB isn't running locally
let mongoConnected = false;
const memStore = {
  providers: [...SEED_PROVIDERS],
  inventory: [...SEED_INVENTORY],
  sos: [...SEED_SOS],
  orders: [],
};

async function connectDatabase() {
  try {
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 3000 });
    mongoConnected = true;
    console.log("Connected to MongoDB:", MONGO_URI);
    await seedMongoIfEmpty();
  } catch (err) {
    mongoConnected = false;
    console.warn("MongoDB not reachable, using in-memory fallback store:", err.message);
  }
}

connectDatabase();

// --- Health ---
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
    mongo_connected: mongoConnected,
    ai_online: aiOnline,
    gemini_enabled: geminiEnabled,
  });
});

// --- Inventory (MongoDB) ---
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
  }

  res.json({ saved: docs.length, provider_id: providerId });
});

// --- SOS Requests (MongoDB) ---
app.post("/api/sos", async (req, res) => {
  const sosId = `SOS-${Math.floor(200 + Math.random() * 799)}`;
  const doc = {
    sos_id: sosId,
    cluster: req.body.cluster || "Hingna MIDC",
    input_text: req.body.input_text || "",
    part_name: req.body.part_name || "Spare Part",
    part_code: req.body.part_code || "GEN-01",
    brand: req.body.brand || "Generic",
    specs: req.body.specs || "",
    equivalents: req.body.equivalents || [],
    urgency: req.body.urgency || "high",
    status: "open",
  };

  if (mongoConnected) {
    await SOSRequest.create(doc);
  } else {
    memStore.sos.unshift(doc);
  }

  res.json({ sos_id: sosId });
});

app.get("/api/sos/inbox", async (_req, res) => {
  if (mongoConnected) {
    const rows = await SOSRequest.find().sort({ createdAt: -1 }).limit(20).lean();
    return res.json({
      requests: rows.map((r) => ({ ...r, id: r.sos_id })),
    });
  }
  return res.json({
    requests: memStore.sos.map((r) => ({ ...r, id: r.sos_id })),
  });
});

// --- Dispatch Orders (MongoDB) ---
app.post("/api/orders", async (req, res) => {
  const orderId = `ORD-${Math.floor(105 + Math.random() * 894)}`;
  const rdcNumber = `RDC-2026-${Math.floor(100 + Math.random() * 899)}`;
  const gatePassOtp = String(Math.floor(1000 + Math.random() * 8999));

  const doc = {
    order_id: orderId,
    sos_id: req.body.sos_id || null,
    provider_id: req.body.provider_id,
    provider_label: req.body.provider_label,
    part_code: req.body.part_code,
    brand: req.body.brand || "SKF",
    mode: req.body.mode || "borrow_replace",
    price: Number(req.body.price ?? 620),
    distance_km: Number(req.body.distance_km ?? 1.4),
    eta_mins: Number(req.body.eta_mins ?? 24),
    rdc_number: rdcNumber,
    gate_pass_otp: gatePassOtp,
    runner_name: "Ramesh K.",
    approved: false,
    delivered: false,
  };

  if (mongoConnected) {
    await DispatchOrder.create(doc);
  } else {
    memStore.orders.push(doc);
  }

  res.json({ ...doc, id: orderId });
});

app.patch("/api/orders/:orderId", async (req, res) => {
  const { orderId } = req.params;
  const patch = {};
  for (const key of ["ai_verified", "ai_confidence", "ai_reason", "approved", "delivered", "eta_mins"]) {
    if (req.body[key] !== undefined) {
      patch[key] = key === "approved" || key === "delivered" || key === "ai_verified"
        ? Boolean(req.body[key])
        : req.body[key];
    }
  }

  if (mongoConnected) {
    const updated = await DispatchOrder.findOneAndUpdate(
      { order_id: orderId },
      { $set: patch },
      { new: true }
    ).lean();
    if (!updated) return res.status(404).json({ detail: "Order not found." });
    return res.json({ ...updated, id: updated.order_id });
  }

  const idx = memStore.orders.findIndex((o) => o.order_id === orderId);
  if (idx === -1) return res.status(404).json({ detail: "Order not found." });
  memStore.orders[idx] = { ...memStore.orders[idx], ...patch };
  return res.json({ ...memStore.orders[idx], id: orderId });
});

// --- Dashboard Stats (MongoDB) ---
app.get("/api/dashboard/stats", async (_req, res) => {
  let activeProviders = memStore.providers.length;
  let totalInventory = memStore.inventory.reduce((sum, i) => sum + i.qty, 0);
  let deliveredCount = memStore.orders.filter((o) => o.delivered).length;
  let openSos = memStore.sos.filter((s) => s.status === "open").length;

  if (mongoConnected) {
    activeProviders = await Provider.countDocuments();
    const invAgg = await InventoryItem.aggregate([{ $group: { _id: null, total: { $sum: "$qty" } } }]);
    totalInventory = invAgg[0]?.total || 0;
    deliveredCount = await DispatchOrder.countDocuments({ delivered: true });
    openSos = await SOSRequest.countDocuments({ status: "open" });
  }

  res.json({
    active_providers: activeProviders,
    total_inventory_units: totalInventory,
    successful_rescues: 48 + deliveredCount,
    open_sos_count: openSos,
    avg_rescue_mins: 38,
    downtime_saved_hrs: 142 + deliveredCount * 35,
    estimated_savings_lakhs: Number((14.2 + deliveredCount * 0.85).toFixed(1)),
  });
});

// --- AI Bridge Routes (Express -> Python FastAPI AI Service) ---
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
    // Pull live inventory from MongoDB (or fallback store) and pass to AI matcher
    const providers = mongoConnected ? await Provider.find().lean() : memStore.providers;
    const items = mongoConnected ? await InventoryItem.find({ qty: { $gt: 0 } }).lean() : memStore.inventory;
    const providerMap = new Map(providers.map((p) => [p.provider_id, p]));

    const inventoryPool = items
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
      body: JSON.stringify({ ...req.body, inventory_pool: inventoryPool }),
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
    const aiRes = await fetch(`${AI_SERVICE_URL}/ai/cluster-heatmap`);
    const data = await aiRes.json();
    return res.status(aiRes.status).json(data);
  } catch {
    return res.status(502).json({ detail: "AI service unreachable." });
  }
});

app.listen(PORT, () => {
  console.log(`Spare45 MERN Backend running on http://localhost:${PORT}`);
});
