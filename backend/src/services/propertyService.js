import Property from "../models/Property.js";
import Inquiry from "../models/Inquiry.js";
import { geocodeAddress } from "./geocodeService.js";
import { HttpError } from "../middleware/errorHandler.js";
import { pageInfo, parsePagination } from "../utils/pagination.js";

const DEFAULT_PAGE_SIZE = 21;
const MAX_SEARCH_RESULTS = 1000;
// Newest first, with _id breaking ties: imported listings share a createdAt,
// and without a unique sort key a listing could appear on two pages.
const NEWEST_FIRST = { createdAt: -1, _id: -1 };

export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// A numeric filter value, or undefined when it's missing or blank.
const parseNumber = (value, name) => {
  if (value === undefined || value === null || value === "") return undefined;
  const number = Number(value);
  if (!Number.isFinite(number)) {
    throw new HttpError(400, `${name} must be a number.`);
  }
  return number;
};

const range = (min, max) => {
  if (min === undefined && max === undefined) return undefined;
  return { ...(min !== undefined && { $gte: min }), ...(max !== undefined && { $lte: max }) };
};

// The MongoDB filter behind the listings page, the search endpoint and the AI
// agent's search. Unknown or blank filters are left out.
export const buildPropertyQuery = (filters = {}) => {
  const { city, type, minPrice, maxPrice, rooms, floor, minSize, maxSize, tags } = filters;

  // Express parses ?tags=a as a string and ?tags=a&tags=b as an array.
  const tagList = [tags].flat().filter((tag) => typeof tag === "string" && tag);

  const query = {
    // The city is user text, so it's matched literally, never as a pattern.
    city: typeof city === "string" && city.trim() ? { $regex: escapeRegex(city.trim()), $options: "i" } : undefined,
    type: typeof type === "string" && type.trim() && type !== "All" ? type.trim() : undefined,
    price: range(parseNumber(minPrice, "minPrice"), parseNumber(maxPrice, "maxPrice")),
    size: range(parseNumber(minSize, "minSize"), parseNumber(maxSize, "maxSize")),
    rooms: parseNumber(rooms, "rooms"),
    floor: parseNumber(floor, "floor"),
    tags: tagList.length ? { $all: tagList } : undefined,
  };
  return Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined));
};

export const listProperties = async (filters, page, limit) => {
  const paging = parsePagination(page, limit, DEFAULT_PAGE_SIZE);
  const query = buildPropertyQuery(filters);

  const [totalProperties, properties] = await Promise.all([
    Property.countDocuments(query),
    Property.find(query).sort(NEWEST_FIRST).skip(paging.skip).limit(paging.limit).lean(),
  ]);

  return { properties, totalProperties, ...pageInfo(totalProperties, paging) };
};

export const searchProperties = (filters) =>
  Property.find(buildPropertyQuery(filters)).sort(NEWEST_FIRST).limit(MAX_SEARCH_RESULTS).lean();

export const createProperty = (data) => Property.create(data);

export const editProperty = (id, data) =>
  Property.findByIdAndUpdate(id, data, { returnDocument: "after", runValidators: true });

export const deleteProperty = async (id) => {
  const deleted = await Property.findByIdAndDelete(id);
  if (deleted) {
    await Inquiry.deleteMany({ property: deleted._id });
  }
  return deleted;
};

// Coordinates are looked up once and saved on the property.
// Returns null when the property doesn't exist.
export const getPropertyLocation = async (id) => {
  const property = await Property.findById(id);
  if (!property) return null;

  if (property.lat == null || property.lng == null) {
    const coords = await geocodeAddress(property.street, property.city);
    if (!coords) {
      throw new HttpError(404, "Could not find this address on the map.");
    }
    property.set(coords);
    await property.save();
  }

  return { lat: property.lat, lng: property.lng };
};
