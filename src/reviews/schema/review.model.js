import mongoose, { Schema } from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

const reviewSchema = new Schema(
  {
    // The specific service being reviewed
    serviceId: {
      type: Schema.Types.ObjectId,
      ref: "ProviderService",
      required: true,
      index: true,
    },

    // Who is providing the service (auto-populated from service)
    providerId: {
      type: Schema.Types.ObjectId,
      ref: "Provider",
      required: true,
      index: true,
    },

    // Who is giving the review
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Related booking (when service is completed)
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: "Booking",
      required: true, // Must be linked to a completed booking
    },

    // Review content - Multiple rating categories
    ratings: {
      service: {
        type: Number,
        required: true,
        min: 1,
        max: 5,
        validate: {
          validator: function (v) {
            return Number.isInteger(v) && v >= 1 && v <= 5;
          },
          message: "Service rating must be an integer between 1 and 5",
        },
      },
      behavior: {
        type: Number,
        required: true,
        min: 1,
        max: 5,
        validate: {
          validator: function (v) {
            return Number.isInteger(v) && v >= 1 && v <= 5;
          },
          message: "Behavior rating must be an integer between 1 and 5",
        },
      },
      timeManagement: {
        type: Number,
        required: true,
        min: 1,
        max: 5,
        validate: {
          validator: function (v) {
            return Number.isInteger(v) && v >= 1 && v <= 5;
          },
          message: "Time management rating must be an integer between 1 and 5",
        },
      },
      price: {
        type: Number,
        required: true,
        min: 1,
        max: 5,
        validate: {
          validator: function (v) {
            return Number.isInteger(v) && v >= 1 && v <= 5;
          },
          message: "Price rating must be an integer between 1 and 5",
        },
      },
    },

    // Overall rating (calculated from individual ratings)
    overallRating: {
      type: Number,
      min: 1,
      max: 5,
    },

    comment: {
      type: String,
      maxlength: 1000,
      trim: true,
    },

    status: {
      type: String,
      enum: ["active", "hidden", "reported", "deleted"],
      default: "active",
      index: true,
    },
  },
  {
    timestamps: true, // createdAt, updatedAt
  }
);

// Indexes for performance
reviewSchema.index({ serviceId: 1, createdAt: -1 }); // Get service reviews by date
reviewSchema.index({ providerId: 1, createdAt: -1 }); // Get provider reviews by date
reviewSchema.index({ userId: 1, createdAt: -1 }); // Get user's reviews
reviewSchema.index({ serviceId: 1, overallRating: 1 }); // Filter by service and overall rating
reviewSchema.index({ bookingId: 1 }, { unique: true, sparse: true }); // One review per booking

// Removed: Prevent duplicate reviews per user per service
// Users should be able to review the same service multiple times across different bookings

// Pre-save middleware to calculate overall rating
reviewSchema.pre("save", function (next) {
  if (this.ratings) {
    const { service, behavior, timeManagement, price } = this.ratings;
    this.overallRating =
      Math.round(((service + behavior + timeManagement + price) / 4) * 10) / 10; // Round to 1 decimal place
  }
  next();
});

// Add pagination plugin
reviewSchema.plugin(mongoosePaginate);

// Static methods
reviewSchema.statics.getServiceStats = async function (serviceId) {
  const stats = await this.aggregate([
    {
      $match: {
        serviceId: new mongoose.Types.ObjectId(serviceId),
        status: "active",
      },
    },
    {
      $group: {
        _id: null,
        averageRating: { $avg: "$overallRating" },
        totalReviews: { $sum: 1 },
        ratingDistribution: {
          $push: "$overallRating",
        },
        // Category averages
        avgService: { $avg: "$ratings.service" },
        avgBehavior: { $avg: "$ratings.behavior" },
        avgTimeManagement: { $avg: "$ratings.timeManagement" },
        avgPrice: { $avg: "$ratings.price" },
      },
    },
    {
      $project: {
        _id: 0,
        averageRating: { $round: ["$averageRating", 1] },
        totalReviews: 1,
        categoryAverages: {
          service: { $round: ["$avgService", 1] },
          behavior: { $round: ["$avgBehavior", 1] },
          timeManagement: { $round: ["$avgTimeManagement", 1] },
          price: { $round: ["$avgPrice", 1] },
        },
        ratingBreakdown: {
          5: {
            $size: {
              $filter: {
                input: "$ratingDistribution",
                as: "rating",
                cond: { $gte: ["$$rating", 4.5] }, // 4.5-5.0 rounds to 5
              },
            },
          },
          4: {
            $size: {
              $filter: {
                input: "$ratingDistribution",
                as: "rating",
                cond: {
                  $and: [
                    { $gte: ["$$rating", 3.5] },
                    { $lt: ["$$rating", 4.5] },
                  ],
                },
              },
            },
          },
          3: {
            $size: {
              $filter: {
                input: "$ratingDistribution",
                as: "rating",
                cond: {
                  $and: [
                    { $gte: ["$$rating", 2.5] },
                    { $lt: ["$$rating", 3.5] },
                  ],
                },
              },
            },
          },
          2: {
            $size: {
              $filter: {
                input: "$ratingDistribution",
                as: "rating",
                cond: {
                  $and: [
                    { $gte: ["$$rating", 1.5] },
                    { $lt: ["$$rating", 2.5] },
                  ],
                },
              },
            },
          },
          1: {
            $size: {
              $filter: {
                input: "$ratingDistribution",
                as: "rating",
                cond: { $lt: ["$$rating", 1.5] },
              },
            },
          },
        },
      },
    },
  ]);

  return (
    stats[0] || {
      averageRating: 0,
      totalReviews: 0,
      categoryAverages: {
        service: 0,
        behavior: 0,
        timeManagement: 0,
        price: 0,
      },
      ratingBreakdown: {},
    }
  );
};

reviewSchema.statics.getProviderStats = async function (providerId) {
  const stats = await this.aggregate([
    {
      $match: {
        providerId: new mongoose.Types.ObjectId(providerId),
        status: "active",
      },
    },
    {
      $group: {
        _id: null,
        averageRating: { $avg: "$overallRating" },
        totalReviews: { $sum: 1 },
        ratingDistribution: {
          $push: "$overallRating",
        },
        // Category averages across all provider services
        avgService: { $avg: "$ratings.service" },
        avgBehavior: { $avg: "$ratings.behavior" },
        avgTimeManagement: { $avg: "$ratings.timeManagement" },
        avgPrice: { $avg: "$ratings.price" },
      },
    },
    {
      $project: {
        _id: 0,
        averageRating: { $round: ["$averageRating", 1] },
        totalReviews: 1,
        categoryAverages: {
          service: { $round: ["$avgService", 1] },
          behavior: { $round: ["$avgBehavior", 1] },
          timeManagement: { $round: ["$avgTimeManagement", 1] },
          price: { $round: ["$avgPrice", 1] },
        },
        ratingBreakdown: {
          5: {
            $size: {
              $filter: {
                input: "$ratingDistribution",
                as: "rating",
                cond: { $gte: ["$$rating", 4.5] },
              },
            },
          },
          4: {
            $size: {
              $filter: {
                input: "$ratingDistribution",
                as: "rating",
                cond: {
                  $and: [
                    { $gte: ["$$rating", 3.5] },
                    { $lt: ["$$rating", 4.5] },
                  ],
                },
              },
            },
          },
          3: {
            $size: {
              $filter: {
                input: "$ratingDistribution",
                as: "rating",
                cond: {
                  $and: [
                    { $gte: ["$$rating", 2.5] },
                    { $lt: ["$$rating", 3.5] },
                  ],
                },
              },
            },
          },
          2: {
            $size: {
              $filter: {
                input: "$ratingDistribution",
                as: "rating",
                cond: {
                  $and: [
                    { $gte: ["$$rating", 1.5] },
                    { $lt: ["$$rating", 2.5] },
                  ],
                },
              },
            },
          },
          1: {
            $size: {
              $filter: {
                input: "$ratingDistribution",
                as: "rating",
                cond: { $lt: ["$$rating", 1.5] },
              },
            },
          },
        },
      },
    },
  ]);

  return (
    stats[0] || {
      averageRating: 0,
      totalReviews: 0,
      categoryAverages: {
        service: 0,
        behavior: 0,
        timeManagement: 0,
        price: 0,
      },
      ratingBreakdown: {},
    }
  );
};

export const Review = mongoose.model("Review", reviewSchema);

// Auto-migration: Remove problematic userId_serviceId unique index on startup
// This allows users to review the same service multiple times across different bookings
(async () => {
  try {
    await Review.collection.dropIndex("userId_1_serviceId_1");
    console.log(
      "✅ Removed problematic userId_serviceId unique index from reviews collection"
    );
  } catch (error) {
    if (error.message.includes("index not found")) {
      // Index already removed - this is expected after first run
      console.log(
        "ℹ️ Reviews collection: userId_serviceId index already removed"
      );
    } else {
      console.log("⚠️ Could not remove userId_serviceId index:", error.message);
    }
  }
})();
