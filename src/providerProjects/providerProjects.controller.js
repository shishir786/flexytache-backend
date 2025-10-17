import mongoose from "mongoose";
import { ServiceCategory } from "../serviceCategories/schema/serviceCategory.model.js";
import { Provider } from "../users/schema/provider.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { saveToLocal } from "../utility/local-storage.js";
import { ProviderProject } from "./schema/providerProject.model.js";

// Create provider project (Provider only)
const createProviderProject = asyncHandler(async (req, res) => {
  const {
    projectName,
    projectAddress,
    projectPrice,
    serviceType,
    projectDetails,
  } = req.body;
  const providerId = req.user?._id;

  // Validate required fields
  if (!projectName) {
    throw new apiError(400, "Project name is required");
  }
  if (!projectAddress) {
    throw new apiError(400, "Project address is required");
  }
  if (!projectPrice) {
    throw new apiError(400, "Project price is required");
  }
  if (!serviceType) {
    throw new apiError(400, "Service type is required");
  }
  if (!projectDetails) {
    throw new apiError(400, "Project details are required");
  }

  // Handle project photo upload
  const projectPhotoLocalPath = req.file?.path;
  if (!projectPhotoLocalPath) {
    throw new apiError(400, "Project photo is required");
  }

  const projectPhotoUpload = await saveToLocal(projectPhotoLocalPath);
  if (!projectPhotoUpload) {
    throw new apiError(500, "Project photo upload failed");
  }

  // Validate service type exists. Accept either ObjectId or name/slug string.
  let validServiceType = null;
  if (mongoose.isValidObjectId(serviceType)) {
    validServiceType = await ServiceCategory.findById(serviceType);
  } else {
    // allow clients to pass the category name or slug
    validServiceType = await ServiceCategory.findOne({
      $or: [{ name: serviceType }, { slug: serviceType }],
    });
  }

  if (!validServiceType) {
    throw new apiError(400, "Invalid service type");
  }

  const project = await ProviderProject.create({
    projectName,
    projectAddress,
    projectPrice: parseFloat(projectPrice),
    serviceType: validServiceType._id,
    projectDetails,
    projectPhoto: projectPhotoUpload.url,
    provider: providerId,
  });

  // Populate the created project
  const populatedProject = await ProviderProject.findById(project._id)
    .populate("serviceType", "name description")
    .populate("provider", "fullname email");

  return res
    .status(201)
    .json(
      new apiResponse(
        201,
        populatedProject,
        "Provider project created successfully"
      )
    );
});

// Update provider project (Provider only - own projects)
const updateProviderProject = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    projectName,
    projectAddress,
    projectPrice,
    serviceType,
    projectDetails,
  } = req.body;
  const providerId = req.user?._id;

  if (!mongoose.isValidObjectId(id)) {
    throw new apiError(400, "Invalid project ID format");
  }

  // Find the project and ensure it belongs to the current provider
  const project = await ProviderProject.findOne({
    _id: id,
    provider: providerId,
  });
  if (!project) {
    throw new apiError(404, "Project not found or access denied");
  }

  // Prepare update object
  const updateData = {};

  // Validate service type if provided. Accept either ObjectId or name/slug string.
  if (serviceType) {
    let validServiceTypeUpdate = null;
    if (mongoose.isValidObjectId(serviceType)) {
      validServiceTypeUpdate = await ServiceCategory.findById(serviceType);
    } else {
      validServiceTypeUpdate = await ServiceCategory.findOne({
        $or: [{ name: serviceType }, { slug: serviceType }],
      });
    }

    if (!validServiceTypeUpdate) {
      throw new apiError(400, "Invalid service type");
    }
    // ensure updateData uses the resolved ObjectId
    updateData.serviceType = validServiceTypeUpdate._id;
  }
  if (projectName) updateData.projectName = projectName;
  if (projectAddress) updateData.projectAddress = projectAddress;
  if (projectPrice) updateData.projectPrice = parseFloat(projectPrice);
  if (serviceType) updateData.serviceType = serviceType;
  if (projectDetails) updateData.projectDetails = projectDetails;

  // Handle optional project photo update
  const projectPhotoLocalPath = req.file?.path;
  if (projectPhotoLocalPath) {
    const projectPhotoUpload = await saveToLocal(projectPhotoLocalPath);
    if (!projectPhotoUpload) {
      throw new apiError(500, "Project photo upload failed");
    }
    updateData.projectPhoto = projectPhotoUpload.url;
  }

  const updatedProject = await ProviderProject.findByIdAndUpdate(
    id,
    updateData,
    { new: true, runValidators: true }
  )
    .populate("serviceType", "name description")
    .populate("provider", "fullname email");

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        updatedProject,
        "Provider project updated successfully"
      )
    );
});

// Delete provider project (Provider only - own projects)
const deleteProviderProject = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const providerId = req.user?._id;

  if (!mongoose.isValidObjectId(id)) {
    throw new apiError(400, "Invalid project ID format");
  }

  // Soft-delete the project (set isActive=false and deletedAt)
  const project = await ProviderProject.findOneAndUpdate(
    { _id: id, provider: providerId },
    { $set: { isActive: false, deletedAt: new Date() } },
    { new: true }
  );

  if (!project) {
    throw new apiError(404, "Project not found or access denied");
  }

  return res
    .status(200)
    .json(
      new apiResponse(200, project, "Provider project deleted successfully")
    );
});

// Get all projects for a provider (Public - for profile viewing)
const getProviderProjects = asyncHandler(async (req, res) => {
  const { providerId } = req.params;
  let resolvedProviderId = providerId;

  // If not a valid ObjectId, try to resolve by email, mobile or fullname
  if (!mongoose.isValidObjectId(providerId)) {
    const provider = await Provider.findOne({
      $or: [
        { email: providerId.toLowerCase?.() || providerId },
        { mobile: providerId },
        { fullname: { $regex: `^${providerId}$`, $options: "i" } },
      ],
    }).select("_id");

    if (!provider) {
      throw new apiError(400, "Invalid provider ID or provider not found");
    }

    resolvedProviderId = provider._id;
  }

  const projects = await ProviderProject.find({
    provider: resolvedProviderId,
    isActive: true,
  })
    .populate("serviceType", "name description")
    .populate("provider", "fullname email")
    .sort({ createdAt: -1 });

  // If none found, try a permissive lookup (no isActive filter) to help diagnose
  if (!projects || projects.length === 0) {
    const anyProjects = await ProviderProject.find({
      provider: resolvedProviderId,
    })
      .populate("serviceType", "name description")
      .populate("provider", "fullname email")
      .sort({ createdAt: -1 });

    if (anyProjects && anyProjects.length > 0) {
      // Log a warning to server logs so maintainers can inspect why projects are inactive
      console.warn(
        `Provider ${resolvedProviderId} has projects but none are active. Returning all projects for diagnosis.`
      );

      return res
        .status(200)
        .json(
          new apiResponse(
            200,
            anyProjects,
            "Provider projects retrieved (includes inactive projects)"
          )
        );
    }
  }

  return res
    .status(200)
    .json(
      new apiResponse(200, projects, "Provider projects retrieved successfully")
    );
});

// Get single project by ID (Public)
const getProviderProject = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    throw new apiError(400, "Invalid project ID format");
  }

  const project = await ProviderProject.findOne({ _id: id, isActive: true })
    .populate("serviceType", "name description")
    .populate("provider", "fullname email");

  if (!project) {
    throw new apiError(404, "Project not found");
  }

  return res
    .status(200)
    .json(
      new apiResponse(200, project, "Provider project retrieved successfully")
    );
});

// Get current provider's own projects (Provider only)
const getMyProjects = asyncHandler(async (req, res) => {
  const providerId = req.user?._id;

  const projects = await ProviderProject.find({ provider: providerId })
    .populate("serviceType", "name description")
    .sort({ createdAt: -1 });

  return res
    .status(200)
    .json(
      new apiResponse(200, projects, "Your projects retrieved successfully")
    );
});

// Get all projects (Admin only)
const getAllProjects = asyncHandler(async (req, res) => {
  const projects = await ProviderProject.find({})
    .populate("serviceType", "name description")
    .populate("provider", "fullname email")
    .sort({ createdAt: -1 });

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        projects,
        "All provider projects retrieved successfully"
      )
    );
});

export {
  createProviderProject,
  deleteProviderProject,
  getAllProjects,
  getMyProjects,
  getProviderProject,
  getProviderProjects,
  updateProviderProject,
};
