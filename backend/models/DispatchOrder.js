import mongoose from "mongoose";

const dispatchOrderSchema = new mongoose.Schema(
  {
    order_id: { type: String, required: true, unique: true },
    sos_id: { type: String, default: null },
    requester_id: { type: String, default: "fac-hingna-04" },
    requester_name: { type: String, default: "Hingna Packaging (Unit #04)" },
    requester_lat: { type: Number, default: 21.1167 },
    requester_lng: { type: Number, default: 78.9833 },
    provider_id: { type: String, required: true },
    provider_label: { type: String, required: true },
    provider_lat: { type: Number, default: 21.058 },
    provider_lng: { type: Number, default: 79.048 },
    part_code: { type: String, required: true },
    brand: { type: String, default: "SKF" },
    mode: { type: String, enum: ["borrow_replace", "buy"], default: "borrow_replace" },
    price: { type: Number, default: 620 },
    distance_km: { type: Number, default: 1.4 },
    eta_mins: { type: Number, default: 24 },
    rdc_number: { type: String, required: true },
    auto_replace_po: { type: String, default: "PO-AUTO-2026-412" },
    gate_pass_otp: { type: String, required: true },
    runner_name: { type: String, default: "Ramesh K." },
    dispatch_photo_data: { type: String, default: null },
    ai_verified: { type: Boolean, default: null },
    ai_confidence: { type: Number, default: null },
    ai_reason: { type: String, default: null },
    approved: { type: Boolean, default: false },
    gate_out_at: { type: String, default: null },
    gate_in_at: { type: String, default: null },
    delivered: { type: Boolean, default: false },
    cancelled: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const DispatchOrder = mongoose.model("DispatchOrder", dispatchOrderSchema);
