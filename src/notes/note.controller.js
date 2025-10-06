import { Booking } from "../userBookings/schema/booking.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { saveToLocal } from "../utility/local-storage.js";
import { Note } from "./schema/note.model.js";

// Create a note for a booking
const createNote = asyncHandler(async (req, res) => {
  const { note, details } = req.body;
  const { bookingId } = req.params;
  const userId = req.user._id;

  if (!note || note.trim().length === 0) {
    throw new apiError(400, "Note content is required");
  }

  // Check if booking exists and get related data
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new apiError(404, "Booking not found");
  }

  // Verify the booking belongs to the authenticated user
  if (booking.user.toString() !== userId.toString()) {
    throw new apiError(403, "You can only add notes to your own bookings");
  }

  // Extract serviceId and providerId from booking
  const serviceId = booking.service;
  const providerId = booking.provider;

  // Create note data
  const noteData = {
    bookingId,
    serviceId,
    providerId,
    userId,
    note: note.trim(),
    details: details?.trim() || "",
  };

  // Handle image upload if provided
  const imageLocalPath = req.file?.path;
  if (imageLocalPath) {
    const imageUpload = await saveToLocal(imageLocalPath);
    if (!imageUpload) {
      throw new apiError(500, "Image upload failed");
    }
    noteData.image = imageUpload.url;
  }

  const noteDoc = await Note.create(noteData);

  // Populate the note with related data
  const populatedNote = await Note.findById(noteDoc._id)
    .populate("userId", "fullname avatar")
    .populate("serviceId", "name description")
    .populate("providerId", "fullname avatar")
    .populate("bookingId", "bookingDate status");

  return res
    .status(201)
    .json(new apiResponse(201, populatedNote, "Note created successfully"));
});

// Get notes for a specific service
const getServiceNotes = asyncHandler(async (req, res) => {
  const { serviceId } = req.params;
  const { page = 1, limit = 10 } = req.query;

  const notes = await Note.getServiceNotes(serviceId, { page, limit });

  return res.status(200).json(
    new apiResponse(
      200,
      {
        notes: notes.docs,
        pagination: {
          currentPage: notes.page,
          totalPages: notes.totalPages,
          totalNotes: notes.totalDocs,
          hasNextPage: notes.hasNextPage,
          hasPrevPage: notes.hasPrevPage,
        },
      },
      "Service notes retrieved successfully"
    )
  );
});

// Get note for a specific booking
const getBookingNote = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;

  const note = await Note.getBookingNote(bookingId);

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        note,
        note
          ? "Booking note retrieved successfully"
          : "No note found for this booking"
      )
    );
});

export { createNote, getBookingNote, getServiceNotes };
