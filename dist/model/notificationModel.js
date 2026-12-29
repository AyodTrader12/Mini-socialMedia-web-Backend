"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Notification = void 0;
const mongoose_1 = require("mongoose");
const notificationSchema = new mongoose_1.Schema({
    recipient: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    actor: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: ["like", "comment"], required: true },
    post: { type: mongoose_1.Schema.Types.ObjectId, ref: "Post", required: true },
    comment: { type: mongoose_1.Schema.Types.ObjectId, ref: "Comment" },
    read: { type: Boolean, default: false },
}, { timestamps: { createdAt: true, updatedAt: false } });
// The notification list, newest first
notificationSchema.index({ recipient: 1, createdAt: -1, _id: -1 });
// The unread badge count (polled often, so it must be cheap)
notificationSchema.index({ recipient: 1, read: 1 });
// One "like" notification per person per post, even if two requests race
notificationSchema.index({ recipient: 1, actor: 1, post: 1, type: 1 }, { unique: true, partialFilterExpression: { type: "like" } });
// Cleanup lookups
notificationSchema.index({ actor: 1 });
notificationSchema.index({ post: 1 });
notificationSchema.index({ comment: 1 }, { sparse: true });
// Old notifications delete themselves after 60 days
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 24 * 60 * 60 });
exports.Notification = (0, mongoose_1.model)("Notification", notificationSchema);
