import {
  contactMessageSchema,
  donationRequestSchema,
  partnerInquirySchema,
  volunteerRequestSchema,
} from "@phoenix/shared";
import { Router } from "express";

import { formRateLimit } from "../../middlewares/rate-limit";
import { validate } from "../../middlewares/validate";
import * as forms from "./forms.service";

export const formsRouter = Router();

formsRouter.post("/donations", formRateLimit, validate({ body: donationRequestSchema }), async (req, res) => {
  res.status(201).json(await forms.submitDonation(req.body));
});

formsRouter.post("/volunteers", formRateLimit, validate({ body: volunteerRequestSchema }), async (req, res) => {
  res.status(201).json(await forms.submitVolunteer(req.body));
});

formsRouter.post("/partners/inquiries", formRateLimit, validate({ body: partnerInquirySchema }), async (req, res) => {
  res.status(201).json(await forms.submitPartnerInquiry(req.body));
});

formsRouter.post("/contact", formRateLimit, validate({ body: contactMessageSchema }), async (req, res) => {
  res.status(201).json(await forms.submitContactMessage(req.body));
});
