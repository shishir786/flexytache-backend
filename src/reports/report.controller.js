import { Admin } from "../admin/schema/admin.model.js";
import AdminNotification from "../notifications/schema/adminNotification.model.js";
import { Provider } from "../users/schema/provider.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import EmailService from "../utility/email-service.js";
import { saveToLocal } from "../utility/local-storage.js";
import Report from "./schema/report.schema.js";

const createReport = asyncHandler(async (req, res) => {
  const { providerId, reason } = req.body;
  const reporterId = req.user._id;

  if (!providerId || !reason) {
    throw new apiError(400, "Provider ID and reason are required");
  }

  const provider = await Provider.findById(providerId);
  if (!provider) {
    throw new apiError(404, "Provider not found");
  }

  const reportData = {
    reporter: reporterId,
    provider: providerId,
    reason,
  };

  if (req.file) {
    const attachment = await saveToLocal(req.file.path);
    if (attachment) {
      reportData.attachment = attachment.url;
    }
  }

  const report = await Report.create(reportData);

  // Create notification for all admins
  const admins = await Admin.find({});
  admins.forEach(async (admin) => {
    await AdminNotification.createReportNotification(
      admin._id,
      report,
      req.user,
      provider
    );
  });

  res
    .status(201)
    .json(new apiResponse(201, report, "Report submitted successfully"));
});

const getAllReports = asyncHandler(async (req, res) => {
  const reports = await Report.find()
    .populate("reporter", "fullname email")
    .populate("provider", "fullname email")
    .sort({ createdAt: -1 }); // newest first

  res.status(200).json(new apiResponse(200, reports));
});

const getReportById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const report = await Report.findById(id)
    .populate("reporter", "fullname email")
    .populate("provider", "fullname email");

  if (!report) {
    throw new apiError(404, "Report not found");
  }

  res.status(200).json(new apiResponse(200, report));
});

const resolveReport = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    notes,
    resolutionType,
    penalty,
    sendEmailToUser,
    sendEmailToProvider,
  } = req.body;

  if (!notes || !resolutionType) {
    throw new apiError(400, "Notes and resolution type are required");
  }

  const report = await Report.findById(id)
    .populate("reporter")
    .populate("provider");

  if (!report) {
    throw new apiError(404, "Report not found");
  }

  report.status = "resolved";
  report.resolution = {
    notes,
    resolutionType,
    penalty,
  };

  await report.save();

  const resolutionDetails = `
    <div style="background-color: #f9f9f9; padding: 20px; border-radius: 5px;">
        <h3 style="color: #333;">Resolution Details</h3>
        <p><strong>Resolution Notes:</strong> ${notes}</p>
        <p><strong>Resolution Type:</strong> ${resolutionType}</p>
        ${penalty ? `<p><strong>Penalty/Action Taken:</strong> ${penalty}</p>` : ""}
    </div>
  `;

  if (sendEmailToUser) {
    const userEmailBody = `
        <h2>Report Resolved</h2>
        <p>Hello ${report.reporter.fullname},</p>
        <p>Your report against <strong>${report.provider.fullname}</strong> has been reviewed and resolved. Here are the details:</p>
        ${resolutionDetails}
        <p>Thank you for helping us maintain a safe and professional environment.</p>
    `;
    await EmailService.sendReportResolutionEmail(
      report.reporter.email,
      "Your Report Has Been Resolved",
      userEmailBody
    );
  }

  if (sendEmailToProvider) {
    const providerEmailBody = `
        <h2>Report Resolved</h2>
        <p>Hello ${report.provider.fullname},</p>
        <p>A report filed against you has been reviewed and resolved. Here are the details:</p>
        ${resolutionDetails}
        <p>Please adhere to our platform guidelines to ensure a positive experience for all users.</p>
    `;
    await EmailService.sendReportResolutionEmail(
      report.provider.email,
      "A Report Against You Has Been Resolved",
      providerEmailBody
    );
  }

  res
    .status(200)
    .json(new apiResponse(200, report, "Report resolved successfully"));
});

export { createReport, getAllReports, getReportById, resolveReport };
