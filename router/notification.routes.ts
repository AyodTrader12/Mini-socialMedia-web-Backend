import { Router } from "express";
import {
  getUnreadCount,
  listNotifications,
  markRead,
  markAllRead,
} from "../controller/notification.controller";
import { authenticate } from "../middleware/authenticate";

const router = Router();

router.use(authenticate);

router.get("/get-notifications", listNotifications);
router.get("/unread-count", getUnreadCount);
router.post("/read-all", markAllRead);
router.patch("/:id/read", markRead);

export default router;
