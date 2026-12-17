import mongoose from "mongoose";

const providerSchema = new mongoose.Schema(
  {
    provider_id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    provider_type: { type: String, enum: ["factory", "dealer", "repair"], default: "factory" },
    cluster: { type: String, default: "Hingna MIDC" },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    trust_score: { type: Number, default: 4.8 },
  },
  { timestamps: true }
);

export const Provider = mongoose.model("Provider", providerSchema);
