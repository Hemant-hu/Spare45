import mongoose from "mongoose";

const inventoryItemSchema = new mongoose.Schema(
  {
    provider_id: { type: String, required: true, index: true },
    raw_text: { type: String, default: "" },
    part_name: { type: String, required: true },
    part_code: { type: String, required: true, index: true },
    brand: { type: String, default: "Generic" },
    specs: { type: String, default: "" },
    qty: { type: Number, default: 1 },
    condition: { type: String, default: "new" },
    allow_borrow: { type: Boolean, default: true },
    price: { type: Number, default: 600 },
  },
  { timestamps: true }
);

export const InventoryItem = mongoose.model("InventoryItem", inventoryItemSchema);
