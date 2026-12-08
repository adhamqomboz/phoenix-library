import {
  createReservationSchema,
  favoriteSchema,
  registerEventSchema,
  updateProfileSchema,
  uuidParamSchema,
} from "@phoenix/shared";
import { Router } from "express";

import { authenticate, optionalAuth } from "../../middlewares/auth";
import { formRateLimit } from "../../middlewares/rate-limit";
import { validate } from "../../middlewares/validate";
import * as reader from "./reader.service";

export const readerRouter = Router();

readerRouter.get("/me/profile", authenticate, async (req, res) => {
  res.json(await reader.getReaderProfile(req.user!.id));
});

readerRouter.patch("/me/profile", authenticate, validate({ body: updateProfileSchema }), async (req, res) => {
  res.json(await reader.updateReaderProfile(req.user!.id, req.body));
});

readerRouter.get("/me/reservations", authenticate, async (req, res) => {
  res.json(await reader.listMyReservations(req.user!.id));
});

readerRouter.post("/reservations", authenticate, validate({ body: createReservationSchema }), async (req, res) => {
  res.status(201).json(await reader.reserveCopy(req.user!.id, req.body));
});

readerRouter.post(
  "/reservations/:id/cancel",
  authenticate,
  validate({ params: uuidParamSchema }),
  async (req, res) => {
    await reader.cancelReservation(req.params.id as string, req.user!, req.ip);
    res.status(204).end();
  },
);

readerRouter.get("/me/loans", authenticate, async (req, res) => {
  res.json(await reader.listMyLoans(req.user!.id));
});

readerRouter.post("/loans/:id/renew", authenticate, validate({ params: uuidParamSchema }), async (req, res) => {
  res.json(await reader.renewLoan(req.params.id as string, req.user!, req.ip));
});

readerRouter.get("/me/favorites", authenticate, async (req, res) => {
  res.json(await reader.listMyFavorites(req.user!.id));
});

readerRouter.post("/me/favorites", authenticate, validate({ body: favoriteSchema }), async (req, res) => {
  res.status(201).json(await reader.addFavorite(req.user!.id, req.body.bookId));
});

readerRouter.delete("/me/favorites/:id", authenticate, validate({ params: uuidParamSchema }), async (req, res) => {
  await reader.removeFavorite(req.user!.id, req.params.id as string);
  res.status(204).end();
});

readerRouter.get("/me/notifications", authenticate, async (req, res) => {
  res.json(await reader.listMyNotifications(req.user!.id));
});

readerRouter.patch("/me/notifications/read-all", authenticate, async (req, res) => {
  await reader.markAllNotificationsRead(req.user!.id);
  res.status(204).end();
});

readerRouter.patch(
  "/me/notifications/:id/read",
  authenticate,
  validate({ params: uuidParamSchema }),
  async (req, res) => {
    await reader.markNotificationRead(req.user!.id, req.params.id as string);
    res.status(204).end();
  },
);

readerRouter.get("/me/events", authenticate, async (req, res) => {
  res.json(await reader.listMyEvents(req.user!.id));
});

readerRouter.post(
  "/events/:id/register",
  formRateLimit,
  optionalAuth,
  validate({ params: uuidParamSchema, body: registerEventSchema }),
  async (req, res) => {
    res.status(201).json(await reader.registerForEvent(req.params.id as string, req.body, req.user?.id));
  },
);
