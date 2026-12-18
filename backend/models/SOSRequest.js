import mongoose from "mongoose";

const offerSchema = new mongoose.Schema(
  {
    provider_id: { type: String, required: true },
    provider_label: { type: String, required: true },
    cluster: { type: String, default: "MIHAN" },
    mode: { type: String, enum: ["borrow_replace", "buy"], default: "borrow_replace" },
    price: { type: Number, default: 650 },
    part_code: { type: String, required: true },
    brand: { type: String, default: "SKF" },
    distance_km: { type: Number, default: 2.4 },
    eta_mins: { type: Number, default: 26 },
    order_id: { type: String, default: null },
    rdc_number: { type: String, default: null },
    auto_replace_po: { type: String, default: null },
    gate_pass_otp: { type: String, default: null },
    provider_lat: { type: Number, default: null },
    provider_lng: { type: Number, default: null },
    dispatch_photo_data: { type: String, default: null },
  },
  { _id: false, timestamps: true }
);

const broadcastDealerSchema = new mongoose.Schema(
  {
    dealer_id: String,
    name: String,
    phone: String,
    distance_km: Number,
    status: { type: String, default: "pinged" },
    wa_link: String,
  },
  { _id: false }
);

const sosRequestSchema = new mongoose.Schema(
  {
    sos_id: { type: String, required: true, unique: true },
    requester_id: { type: String, default: "fac-hingna-04" },
    requester_name: { type: String, default: "Hingna Packaging (Unit #04)" },
    requester_lat: { type: Number, default: 21.1167 },
    requester_lng: { type: Number, default: 78.9833 },
    cluster: { type: String, default: "Hingna MIDC" },
    input_text: { type: String, default: "" },
    part_name: { type: String, required: true },
    part_code: { type: String, required: true },
    brand: { type: String, default: "Generic" },
    specs: { type: String, default: "" },
    equivalents: { type: [String], default: [] },
    urgency: { type: String, default: "high" },
    status: { type: String, default: "open" },
    accepted_order_id: { type: String, default: null },
    broadcast_sent: { type: Boolean, default: false },
    broadcast_dealers: { type: [broadcastDealerSchema], default: [] },
    offers: { type: [offerSchema], default: [] },
  },
  { timestamps: true }
);

export const SOSRequest = mongoose.model("SOSRequest", sosRequestSchema);
