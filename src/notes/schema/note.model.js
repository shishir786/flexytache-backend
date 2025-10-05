import mongoose, { Schema } from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

const noteSchema = new Schema(
  {
    // The booking this note belongs to
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      unique: true, // Only one note per booking
    },

    // The service this note is about
    serviceId: {
      type: Schema.Types.ObjectId,
      ref: "ProviderService",
      required: true,
      index: true,
    },

    // The provider who will see this note
    providerId: {
      type: Schema.Types.ObjectId,
      ref: "Provider",
      required: true,
      index: true,
    },

    // Who created the note (the user who booked)
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Note content
    note: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    // Optional image attachment
    image: {
      type: String, // Local image URL
      default: null,
    },

    // Additional details
    details: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },
  },
  {
    timestamps: true, // createdAt, updatedAt
  }
);

// Indexes for performance
noteSchema.index({ serviceId: 1, createdAt: -1 }); // Get notes for a service
noteSchema.index({ providerId: 1, createdAt: -1 }); // Get notes for a provider
noteSchema.index({ userId: 1, createdAt: -1 }); // Get user's notes

// Add pagination plugin
noteSchema.plugin(mongoosePaginate);

// Static methods
noteSchema.statics.getServiceNotes = async function (serviceId, options = {}) {
  const { page = 1, limit = 10 } = options;

  const filter = { serviceId };

  const paginateOptions = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    populate: [
      { path: "userId", select: "fullname avatar" },
      { path: "bookingId", select: "bookingDate status" },
    ],
  };

  return await this.paginate(filter, paginateOptions);
};

noteSchema.statics.getBookingNote = async function (bookingId) {
  return await this.findOne({ bookingId })
    .populate("userId", "fullname avatar")
    .populate("serviceId", "name description")
    .populate("providerId", "fullname avatar");
};

export const Note = mongoose.model("Note", noteSchema);
