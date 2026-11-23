import {
  createProperty,
  deleteProperty,
  editProperty,
  getPropertyLocation as findPropertyLocation,
  listProperties,
  searchProperties as findProperties,
} from "../services/propertyService.js";
import { HttpError } from "../middleware/errorHandler.js";

const propertyNotFound = () => new HttpError(404, "Property not found.");

export const getProperties = async (req, res) => {
  const { page, limit, city, maxPrice, type } = req.query;
  const result = await listProperties({ city, maxPrice, type }, page, limit);
  res.status(200).json({ success: true, ...result });
};

export const searchProperties = async (req, res) => {
  const properties = await findProperties(req.query);
  res.status(200).json({ success: true, count: properties.length, data: properties });
};

export const addProperty = async (req, res) => {
  const property = await createProperty(req.body);
  res.status(201).json(property);
};

export const updateProperty = async (req, res) => {
  const property = await editProperty(req.params.id, req.body);
  if (!property) throw propertyNotFound();
  res.status(200).json(property);
};

export const removeProperty = async (req, res) => {
  const deletedProperty = await deleteProperty(req.params.id);
  if (!deletedProperty) throw propertyNotFound();
  res.status(200).json({ success: true, deletedProperty });
};

export const getPropertyLocation = async (req, res) => {
  const location = await findPropertyLocation(req.params.id);
  if (!location) throw propertyNotFound();
  res.status(200).json({ success: true, ...location });
};
