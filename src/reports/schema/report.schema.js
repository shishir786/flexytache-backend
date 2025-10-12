
import mongoose from 'mongoose';

const resolutionSchema = new mongoose.Schema({
  notes: {
    type: String,
    required: true,
  },
  resolutionType: {
    type: String,
    required: true,
  },
  penalty: {
    type: String,
  },
});

const reportSchema = new mongoose.Schema(
  {
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Provider',
      required: true,
    },
    reason: {
      type: String,
      required: true,
    },
    attachment: {
      type: String,
    },
    status: {
      type: String,
      enum: ['pending', 'resolved'],
      default: 'pending',
    },
    resolution: resolutionSchema,
  },
  { timestamps: true }
);

const Report = mongoose.model('Report', reportSchema);

export default Report;

