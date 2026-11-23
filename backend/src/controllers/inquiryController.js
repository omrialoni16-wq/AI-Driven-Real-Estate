import { createInquiry, listInquiries, updateInquiryStatus } from "../services/inquiryService.js";
import { INQUIRY_STATUSES } from "../models/Inquiry.js";
import { listDemoInquiries } from "../demo/demoInquiries.js";
import { HttpError } from "../middleware/errorHandler.js";

export const addInquiry = async (req, res) => {
  // Honeypot: the "website" field is hidden from people, so only bots fill it.
  // They get a success answer, so they don't retry with a different payload.
  if (req.body?.website) {
    return res.status(201).json({ success: true });
  }

  const inquiry = await createInquiry(req.params.id, req.body);
  if (!inquiry) throw new HttpError(404, "Property not found.");
  res.status(201).json({ success: true, inquiry });
};

export const getInquiries = async (req, res) => {
  const { status, page, limit } = req.query;
  // The demo admin gets made-up inquiries: real ones hold guests' contact details.
  const list = req.user.isDemo ? listDemoInquiries : listInquiries;
  res.status(200).json({ success: true, ...(await list({ status, page, limit })) });
};

export const setInquiryStatus = async (req, res) => {
  const status = req.body?.status;
  if (!INQUIRY_STATUSES.includes(status)) {
    throw new HttpError(400, `Status must be one of: ${INQUIRY_STATUSES.join(", ")}.`);
  }

  const inquiry = await updateInquiryStatus(req.params.id, status);
  if (!inquiry) throw new HttpError(404, "Inquiry not found.");
  res.status(200).json({ success: true, inquiry });
};
