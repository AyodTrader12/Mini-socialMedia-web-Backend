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
Object.defineProperty(exports, "__esModule", { value: true });
exports.notifyLike = notifyLike;
exports.notifyComment = notifyComment;
exports.removeLikeNotification = removeLikeNotification;
exports.removeCommentNotification = removeCommentNotification;
const notificationModel_1 = require("../model/notificationModel");
const isSame = (a, b) => a.toString() === b.toString();
// Every function here swallows its own errors: a failed notification must never fail a like or comment.
function logFailure(what, err) {
    console.error(`Notification ${what} failed:`, err);
}
function notifyLike(recipient, actor, post) {
    return __awaiter(this, void 0, void 0, function* () {
        if (isSame(recipient, actor))
            return;
        try {
            // Upsert: if this person already has a like notification on this post, nothing new is created
            yield notificationModel_1.Notification.updateOne({ recipient, actor, post, type: "like" }, { $setOnInsert: { read: false } }, { upsert: true });
        }
        catch (err) {
            // 11000 = a parallel request created it first, which is fine
            if (err.code !== 11000)
                logFailure("like", err);
        }
    });
}
function notifyComment(recipient, actor, post, comment) {
    return __awaiter(this, void 0, void 0, function* () {
        if (isSame(recipient, actor))
            return;
        try {
            yield notificationModel_1.Notification.create({ recipient, actor, post, comment, type: "comment" });
        }
        catch (err) {
            logFailure("comment", err);
        }
    });
}
function removeLikeNotification(actor, post) {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            yield notificationModel_1.Notification.deleteOne({ actor, post, type: "like" });
        }
        catch (err) {
            logFailure("like cleanup", err);
        }
    });
}
function removeCommentNotification(comment) {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            yield notificationModel_1.Notification.deleteOne({ comment });
        }
        catch (err) {
            logFailure("comment cleanup", err);
        }
    });
}
