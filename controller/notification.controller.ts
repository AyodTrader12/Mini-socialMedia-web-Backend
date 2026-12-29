import { Request, Response } from "express";
import mongoose from "mongoose";
import { Notification } from "../model/notificationModel";
import { Post } from "../model/postModel";
import { user } from "../model/userModel";
import { Comment } from "../model/commentModel";
import { AppError } from "../config/AppError";
import { encodeCursor, decodeCursor } from "../utils/cursor";
import { toPostAuthor } from "../utils/serializer";

type NotificationDoc = InstanceType<typeof Notification>;

const snippet = (text: string | undefined, max: number) => {
  const t = text?.trim();
  if (!t) return null;
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

/** Loads actors, posts and comments for a whole page in 3 queries, not 3 per row. */
async function serialize(rows: NotificationDoc[]) {
  const unique = (ids: unknown[]) => [...new Set(ids.map(String))];

  const [actors, posts, comments] = await Promise.all([
    user.find({ _id: { $in: unique(rows.map((n) => n.actor)) } }),
    Post.find({ _id: { $in: unique(rows.map((n) => n.post)) } }).select("caption media"),
    Comment.find({ _id: { $in: unique(rows.flatMap((n) => (n.comment ? [n.comment] : []))) } }).select("text"),
  ]);

  const actorMap = new Map(actors.map((a) => [a.id, a]));
  const postMap = new Map(posts.map((p) => [p.id, p]));
  const commentMap = new Map(comments.map((c) => [c.id, c]));

  return rows.flatMap((n) => {
    const actor = actorMap.get(n.actor.toString());
    const post = postMap.get(n.post.toString());
    if (!actor || !post) return []; // either was deleted: skip

    return [
      {
        id: n._id,
        type: n.type,
        actor: toPostAuthor(actor),
        postId: n.post,
        postPreview: snippet(post.caption, 80),
        mediaType: post.media[0]?.type ?? null,
        commentText: n.comment ? snippet(commentMap.get(n.comment.toString())?.text, 120) : null,
        read: n.read,
        createdAt: n.createdAt,
      },
    ];
  });
}

export async function getUnreadCount(req: Request, res: Response) {
  const count = await Notification.countDocuments({ recipient: req.userId, read: false });
  res.json({ count });
}

export async function listNotifications(req: Request, res: Response) {
  const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 15));
  const filter: Record<string, unknown> = { recipient: req.userId };

  const cursor = decodeCursor(req.query.cursor);
  if (cursor) {
    filter.$or = [
      { createdAt: { $lt: cursor.createdAt } },
      { createdAt: cursor.createdAt, _id: { $lt: cursor.id } },
    ];
  }

  const docs = await Notification.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1);

  const hasMore = docs.length > limit;
  const page = hasMore ? docs.slice(0, limit) : docs;

  res.json({
    notifications: await serialize(page),
    nextCursor: hasMore ? encodeCursor(page[page.length - 1]) : null,
  });
}

export async function markRead(req: Request, res: Response) {
  const id = String(req.params.id);
  if (!mongoose.isValidObjectId(id)) throw new AppError(404, "Notification not found");

  // The recipient filter means nobody can touch someone else's notifications
  const result = await Notification.updateOne({ _id: id, recipient: req.userId }, { read: true });
  if (result.matchedCount === 0) throw new AppError(404, "Notification not found");

  res.json({ ok: true });
}

export async function markAllRead(req: Request, res: Response) {
  await Notification.updateMany({ recipient: req.userId, read: false }, { read: true });
  res.json({ ok: true });
}