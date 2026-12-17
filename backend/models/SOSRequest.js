import mongoose from "mongoose";

const sosRequestSchema = new mongoose.Schema(
  {
    sos_id: { type: String, required: true, unique: true },
    cluster: { type: String, default: "Hingna MIDC" },
    input_text: { type: String, default: "" },
    part_name: { type: String, required: true },
    part_code: { type: String, required: true },
    brand: { type: String, default: "Generic" },
    specs: { type: String, default: "" },
    equivalents: { type: [String], default: [] },
    urgency: { type: String, default: "high" },
    status: { type: String, default: "open" },
  },
  { timestamps: true }
);

export const SOSRequest = mongoose.model("SOSRequest", sosRequestSchema);
