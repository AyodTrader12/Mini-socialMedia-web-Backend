import { model,Schema } from "mongoose";

const notificationSchema = new Schema(
  {
    recipient: { type: Schema.Types.ObjectId, ref: "User", required: true },
    actor: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: ["like", "comment"], required: true },
    post: { type: Schema.Types.ObjectId, ref: "Post", required: true },
    comment: { type: Schema.Types.ObjectId, ref: "Comment" },
    read: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// The notification list, newest first
notificationSchema.index({ recipient: 1, createdAt: -1, _id: -1 });
// The unread badge count (polled often, so it must be cheap)
notificationSchema.index({ recipient: 1, read: 1 });
// One "like" notification per person per post, even if two requests race
notificationSchema.index(
  { recipient: 1, actor: 1, post: 1, type: 1 },
  { unique: true, partialFilterExpression: { type: "like" } }
);
// Cleanup lookups
notificationSchema.index({ actor: 1 });
notificationSchema.index({ post: 1 });
notificationSchema.index({ comment: 1 }, { sparse: true });
// Old notifications delete themselves after 60 days
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 24 * 60 * 60 });

export const Notification = model("Notification", notificationSchema);