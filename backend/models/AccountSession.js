import mongoose from "mongoose";

const accountSessionSchema = new mongoose.Schema(
  {
    account_id: { type: String, required: true, unique: true },
    page: { type: String, default: "home" },
    role: { type: String, default: "requester" },
    cluster: { type: String, default: null },
    active_order_id: { type: String, default: null },
    active_order_snapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    sos_draft: { type: mongoose.Schema.Types.Mixed, default: null },
    upload_draft: { type: mongoose.Schema.Types.Mixed, default: null },
    provider_draft: { type: mongoose.Schema.Types.Mixed, default: null },
    dismissed_notification_ids: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const AccountSession = mongoose.model("AccountSession", accountSessionSchema);
