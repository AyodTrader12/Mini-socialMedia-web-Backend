import { Types } from "mongoose";
import { Notification } from "../model/notificationModel";

type Id = string | Types.ObjectId;

const isSame = (a: Id, b: Id) => a.toString() === b.toString();

// Every function here swallows its own errors: a failed notification must never fail a like or comment.
function logFailure(what: string, err: unknown) {
  console.error(`Notification ${what} failed:`, err);
}

export async function notifyLike(recipient: Id, actor: Id, post: Id) {
  if (isSame(recipient, actor)) return;
  try {
    // Upsert: if this person already has a like notification on this post, nothing new is created
    await Notification.updateOne(
      { recipient, actor, post, type: "like" },
      { $setOnInsert: { read: false } },
      { upsert: true }
    );
  } catch (err) {
    // 11000 = a parallel request created it first, which is fine
    if ((err as { code?: number }).code !== 11000) logFailure("like", err);
  }
}

export async function notifyComment(recipient: Id, actor: Id, post: Id, comment: Id) {
  if (isSame(recipient, actor)) return;
  try {
    await Notification.create({ recipient, actor, post, comment, type: "comment" });
  } catch (err) {
    logFailure("comment", err);
  }
}

export async function removeLikeNotification(actor: Id, post: Id) {
  try {
    await Notification.deleteOne({ actor, post, type: "like" });
  } catch (err) {
    logFailure("like cleanup", err);
  }
}

export async function removeCommentNotification(comment: Id) {
  try {
    await Notification.deleteOne({ comment });
  } catch (err) {
    logFailure("comment cleanup", err);
  }
}