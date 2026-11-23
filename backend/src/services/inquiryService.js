import Inquiry, { INQUIRY_STATUSES } from "../models/Inquiry.js";
import Property from "../models/Property.js";
import { pageInfo, parsePagination } from "../utils/pagination.js";

export const DEFAULT_INQUIRY_PAGE_SIZE = 20;
const PROPERTY_SUMMARY = "street city price img";

// Returns null when the property doesn't exist.
export const createInquiry = async (propertyId, data = {}) => {
  if (!(await Property.exists({ _id: propertyId }))) return null;

  // Only guest-controlled fields: the body can't set status or property.
  const { name, phone, email, message } = data;
  return Inquiry.create({
    property: propertyId,
    name: name || undefined,
    phone: phone || undefined,
    email: email || undefined,
    message,
  });
};

export const listInquiries = async ({ status, page, limit } = {}) => {
  const paging = parsePagination(page, limit, DEFAULT_INQUIRY_PAGE_SIZE);
  const query = INQUIRY_STATUSES.includes(status) ? { status } : {};

  const [totalInquiries, inquiries] = await Promise.all([
    Inquiry.countDocuments(query),
    Inquiry.find(query)
      .sort({ createdAt: -1 })
      .skip(paging.skip)
      .limit(paging.limit)
      .populate("property", PROPERTY_SUMMARY)
      .lean(),
  ]);

  return { inquiries, totalInquiries, ...pageInfo(totalInquiries, paging) };
};

export const updateInquiryStatus = (id, status) => {
  // Closing starts the retention countdown; reopening cancels it.
  const update =
    status === "closed" ? { status, closedAt: new Date() } : { status, $unset: { closedAt: 1 } };

  return Inquiry.findByIdAndUpdate(id, update, {
    returnDocument: "after",
    runValidators: true,
  }).populate("property", PROPERTY_SUMMARY);
};
