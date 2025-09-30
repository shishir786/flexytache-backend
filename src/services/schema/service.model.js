import mongoose, { Schema } from "mongoose";

const serviceSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      enum: [
        "cleaning",
        "beauty",
        "repair",
        "delivery",
        "tutoring",
        "healthcare",
        "fitness",
        "event-planning",
        "photography",
        "catering",
        "transportation",
        "other",
      ],
    },
    subcategory: {
      type: String,
      trim: true,
    },
    pricing: {
      type: {
        type: String,
        enum: ["fixed", "hourly", "per-service"],
        default: "fixed",
      },
      basePrice: {
        type: Number,
        required: true,
        min: 0,
      },
      currency: {
        type: String,
        default: "INR",
      },
      priceRange: {
        min: Number,
        max: Number,
      },
    },
    duration: {
      estimated: {
        type: Number, // in minutes
        required: true,
      },
      unit: {
        type: String,
        enum: ["minutes", "hours", "days"],
        default: "minutes",
      },
    },
    availability: {
      days: [
        {
          type: String,
          enum: [
            "monday",
            "tuesday",
            "wednesday",
            "thursday",
            "friday",
            "saturday",
            "sunday",
          ],
        },
      ],
      timeSlots: [
        {
          startTime: String,
          endTime: String,
        },
      ],
      isAvailable24x7: {
        type: Boolean,
        default: false,
      },
    },
    location: {
      serviceAreas: [
        {
          city: String,
          state: String,
          pincode: String,
        },
      ],
      isHomeService: {
        type: Boolean,
        default: true,
      },
      hasPhysicalLocation: {
        type: Boolean,
        default: false,
      },
      address: {
        street: String,
        city: String,
        state: String,
        pincode: String,
        coordinates: {
          latitude: Number,
          longitude: Number,
        },
      },
    },
    requirements: {
      materials: [
        {
          item: String,
          providedBy: {
            type: String,
            enum: ["provider", "customer", "both"],
            default: "provider",
          },
        },
      ],
      skills: [String],
      certifications: [String],
      equipments: [String],
    },
    media: {
      images: [
        {
          url: String,
          description: String,
        },
      ],
      videos: [
        {
          url: String,
          description: String,
        },
      ],
      thumbnailImage: String,
    },
    providers: [
      {
        type: Schema.Types.ObjectId,
        ref: "Provider",
      },
    ],
    ratings: {
      average: {
        type: Number,
        default: 0,
        min: 0,
        max: 5,
      },
      totalReviews: {
        type: Number,
        default: 0,
      },
    },
    bookingCount: {
      type: Number,
      default: 0,
    },
    tags: [String],
    isActive: {
      type: Boolean,
      default: true,
    },
    isPopular: {
      type: Boolean,
      default: false,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient queries
serviceSchema.index({ category: 1, subcategory: 1 });
serviceSchema.index({ "location.serviceAreas.city": 1 });
serviceSchema.index({ "location.serviceAreas.pincode": 1 });
serviceSchema.index({ isActive: 1, approvalStatus: 1 });
serviceSchema.index({ "ratings.average": -1 });
serviceSchema.index({ isPopular: 1, isFeatured: 1 });
serviceSchema.index({ name: "text", description: "text", tags: "text" });

// Virtual for formatted price display
serviceSchema.virtual("formattedPrice").get(function () {
  return `₹${this.pricing.basePrice} ${this.pricing.type === "hourly" ? "/hour" : ""}`;
});

// Method to check if service is available on a specific date and time
serviceSchema.methods.isAvailableAt = function (date, timeSlot) {
  const dayName = date
    .toLocaleDateString("en-US", { weekday: "long" })
    .toLowerCase();

  if (this.availability.isAvailable24x7) {
    return true;
  }

  if (!this.availability.days.includes(dayName)) {
    return false;
  }

  // Check if the requested time slot is available
  return this.availability.timeSlots.some((slot) => {
    return (
      timeSlot.startTime >= slot.startTime && timeSlot.endTime <= slot.endTime
    );
  });
};

// Method to calculate price based on duration
serviceSchema.methods.calculatePrice = function (duration = null) {
  if (this.pricing.type === "fixed") {
    return this.pricing.basePrice;
  }

  if (this.pricing.type === "hourly" && duration) {
    const hours = Math.ceil(duration / 60); // Convert minutes to hours
    return this.pricing.basePrice * hours;
  }

  return this.pricing.basePrice;
};

// Method to update rating
serviceSchema.methods.updateRating = function (newRating) {
  const totalRating =
    this.ratings.average * this.ratings.totalReviews + newRating;
  this.ratings.totalReviews += 1;
  this.ratings.average = totalRating / this.ratings.totalReviews;
  return this.save();
};

// Static method to find services by location
serviceSchema.statics.findByLocation = function (city, pincode) {
  return this.find({
    $or: [
      { "location.serviceAreas.city": { $regex: city, $options: "i" } },
      { "location.serviceAreas.pincode": pincode },
    ],
    isActive: true,
    approvalStatus: "approved",
  });
};

// Static method to find popular services
serviceSchema.statics.findPopular = function (limit = 10) {
  return this.find({
    isActive: true,
    approvalStatus: "approved",
    $or: [
      { isPopular: true },
      { isFeatured: true },
      { "ratings.average": { $gte: 4 } },
    ],
  })
    .sort({ "ratings.average": -1, bookingCount: -1 })
    .limit(limit);
};

export const Service = mongoose.model("Service", serviceSchema);
