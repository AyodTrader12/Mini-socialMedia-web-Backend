"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getUnreadCount = getUnreadCount;
exports.listNotifications = listNotifications;
exports.markRead = markRead;
exports.markAllRead = markAllRead;
const mongoose_1 = __importDefault(require("mongoose"));
const notificationModel_1 = require("../model/notificationModel");
const postModel_1 = require("../model/postModel");
const userModel_1 = require("../model/userModel");
const commentModel_1 = require("../model/commentModel");
const AppError_1 = require("../config/AppError");
const cursor_1 = require("../utils/cursor");
const serializer_1 = require("../utils/serializer");
const snippet = (text, max) => {
    const t = text === null || text === void 0 ? void 0 : text.trim();
    if (!t)
        return null;
    return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};
/** Loads actors, posts and comments for a whole page in 3 queries, not 3 per row. */
function serialize(rows) {
    return __awaiter(this, void 0, void 0, function* () {
        const unique = (ids) => [...new Set(ids.map(String))];
        const [actors, posts, comments] = yield Promise.all([
            userModel_1.user.find({ _id: { $in: unique(rows.map((n) => n.actor)) } }),
            postModel_1.Post.find({ _id: { $in: unique(rows.map((n) => n.post)) } }).select("caption media"),
            commentModel_1.Comment.find({ _id: { $in: unique(rows.flatMap((n) => (n.comment ? [n.comment] : []))) } }).select("text"),
        ]);
        const actorMap = new Map(actors.map((a) => [a.id, a]));
        const postMap = new Map(posts.map((p) => [p.id, p]));
        const commentMap = new Map(comments.map((c) => [c.id, c]));
        return rows.flatMap((n) => {
            var _a, _b;
            var _c;
            const actor = actorMap.get(n.actor.toString());
            const post = postMap.get(n.post.toString());
            if (!actor || !post)
                return []; // either was deleted: skip
            return [
                {
                    id: n._id,
                    type: n.type,
                    actor: (0, serializer_1.toPostAuthor)(actor),
                    postId: n.post,
                    postPreview: snippet(post.caption, 80),
                    mediaType: (_c = (_a = post.media[0]) === null || _a === void 0 ? void 0 : _a.type) !== null && _c !== void 0 ? _c : null,
                    commentText: n.comment ? snippet((_b = commentMap.get(n.comment.toString())) === null || _b === void 0 ? void 0 : _b.text, 120) : null,
                    read: n.read,
                    createdAt: n.createdAt,
                },
            ];
        });
    });
}
function getUnreadCount(req, res) {
    return __awaiter(this, void 0, void 0, function* () {
        const count = yield notificationModel_1.Notification.countDocuments({ recipient: req.userId, read: false });
        res.json({ count });
    });
}
function listNotifications(req, res) {
    return __awaiter(this, void 0, void 0, function* () {
        const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 15));
        const filter = { recipient: req.userId };
        const cursor = (0, cursor_1.decodeCursor)(req.query.cursor);
        if (cursor) {
            filter.$or = [
                { createdAt: { $lt: cursor.createdAt } },
                { createdAt: cursor.createdAt, _id: { $lt: cursor.id } },
            ];
        }
        const docs = yield notificationModel_1.Notification.find(filter)
            .sort({ createdAt: -1, _id: -1 })
            .limit(limit + 1);
        const hasMore = docs.length > limit;
        const page = hasMore ? docs.slice(0, limit) : docs;
        res.json({
            notifications: yield serialize(page),
            nextCursor: hasMore ? (0, cursor_1.encodeCursor)(page[page.length - 1]) : null,
        });
    });
}
function markRead(req, res) {
    return __awaiter(this, void 0, void 0, function* () {
        const id = String(req.params.id);
        if (!mongoose_1.default.isValidObjectId(id))
            throw new AppError_1.AppError(404, "Notification not found");
        // The recipient filter means nobody can touch someone else's notifications
        const result = yield notificationModel_1.Notification.updateOne({ _id: id, recipient: req.userId }, { read: true });
        if (result.matchedCount === 0)
            throw new AppError_1.AppError(404, "Notification not found");
        res.json({ ok: true });
    });
}
function markAllRead(req, res) {
    return __awaiter(this, void 0, void 0, function* () {
        yield notificationModel_1.Notification.updateMany({ recipient: req.userId, read: false }, { read: true });
        res.json({ ok: true });
    });
}
