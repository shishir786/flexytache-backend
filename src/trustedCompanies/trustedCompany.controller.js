import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { saveToLocal, deleteFromLocal } from "../utility/local-storage.js";
import { TrustedCompany } from "./schema/trustedCompany.model.js";

// Create Trusted Company (Admin only)
const createTrustedCompany = asyncHandler(async (req, res) => {
  const { name } = req.body;

  if (!name) throw new apiError(400, "Company name is required");

  const logoLocalPath = req.files?.logo?.[0]?.path;
  if (!logoLocalPath) throw new apiError(400, "Company logo is required");

  const logoUpload = await saveToLocal(logoLocalPath);
  if (!logoUpload) throw new apiError(500, "Logo upload failed");

  const company = await TrustedCompany.create({
    name,
    logo: logoUpload.url,
  });

  return res
    .status(201)
    .json(
      new apiResponse(201, company, "Trusted company created successfully")
    );
});

// Get all trusted companies (Public)
const getAllTrustedCompanies = asyncHandler(async (req, res) => {
  const companies = await TrustedCompany.find({})
    .sort({ name: 1 })
    .select("name logo createdAt");

  return res
    .status(200)
    .json(
      new apiResponse(200, companies, "Trusted companies fetched successfully")
    );
});

// Get single trusted company by id
const getTrustedCompany = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const company = await TrustedCompany.findById(id);
  if (!company) throw new apiError(404, "Trusted company not found");

  return res
    .status(200)
    .json(
      new apiResponse(200, company, "Trusted company fetched successfully")
    );
});

// Delete trusted company (Admin only)
const deleteTrustedCompany = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const company = await TrustedCompany.findById(id);
  if (!company) throw new apiError(404, "Trusted company not found");

  // remove logo from local storage
  if (company.logo) {
    await deleteFromLocal(company.logo);
  }

  await TrustedCompany.findByIdAndDelete(id);

  return res
    .status(200)
    .json(new apiResponse(200, {}, "Trusted company deleted successfully"));
});

export {
  createTrustedCompany,
  getAllTrustedCompanies,
  getTrustedCompany,
  deleteTrustedCompany,
};
