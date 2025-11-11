import mongoose from "mongoose";

const adminSettingsSchema = new mongoose.Schema(
  {
    settingKey: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    settingValue: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    settingType: {
      type: String,
      enum: ["number", "string", "boolean", "object", "array"],
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: ["payments", "points", "general", "notifications", "security"],
      default: "general",
    },
    lastUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    metadata: {
      type: Object,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

// Static method to get a setting value
adminSettingsSchema.statics.getSetting = async function (
  settingKey,
  defaultValue = null
) {
  try {
    const setting = await this.findOne({ settingKey, isActive: true });
    return setting ? setting.settingValue : defaultValue;
  } catch (error) {
    console.error(`Error fetching setting ${settingKey}:`, error);
    return defaultValue;
  }
};

// Static method to update or create a setting
adminSettingsSchema.statics.updateSetting = async function (
  settingKey,
  settingValue,
  adminId,
  options = {}
) {
  try {
    const updateData = {
      settingKey,
      settingValue,
      settingType: options.settingType || typeof settingValue,
      description: options.description || `Setting for ${settingKey}`,
      category: options.category || "general",
      lastUpdatedBy: adminId,
      isActive: true,
      metadata: options.metadata || {},
    };

    return await this.findOneAndUpdate({ settingKey }, updateData, {
      upsert: true,
      new: true,
      runValidators: true,
    });
  } catch (error) {
    console.error(`Error updating setting ${settingKey}:`, error);
    throw error;
  }
};

// Static method to get point to euro rate specifically
adminSettingsSchema.statics.getPointToEuroRate = async function () {
  try {
    const rate = await this.getSetting("point_to_euro_rate", 1);
    return parseFloat(rate);
  } catch (error) {
    console.error("Error fetching point to euro rate:", error);
    return 1; // Default fallback
  }
};

// Static method to initialize default settings
adminSettingsSchema.statics.initializeDefaults = async function (adminId) {
  try {
    const defaultSettings = [
      {
        settingKey: "point_to_euro_rate",
        settingValue: 1,
        settingType: "number",
        description: "Conversion rate from points to euros (1 point = X euros)",
        category: "payments",
        metadata: {
          minValue: 0.01,
          maxValue: 100,
          step: 0.01,
        },
      },
      {
        settingKey: "minimum_withdrawal_points",
        settingValue: 30,
        settingType: "number",
        description: "Minimum points required for withdrawal",
        category: "payments",
        metadata: {
          minValue: 1,
          maxValue: 1000,
          step: 1,
        },
      },
      {
        settingKey: "auto_approve_withdrawal_threshold",
        settingValue: 0,
        settingType: "number",
        description:
          "Auto-approve withdrawals below this euro amount (0 = disabled)",
        category: "payments",
        metadata: {
          minValue: 0,
          maxValue: 1000,
          step: 1,
        },
      },
    ];

    for (const setting of defaultSettings) {
      const exists = await this.findOne({ settingKey: setting.settingKey });
      if (!exists) {
        await this.create({
          ...setting,
          lastUpdatedBy: adminId,
        });
      }
    }

    return true;
  } catch (error) {
    console.error("Error initializing default settings:", error);
    throw error;
  }
};

// Method to get all payment-related settings
adminSettingsSchema.statics.getPaymentSettings = async function () {
  try {
    return await this.find({ category: "payments", isActive: true }).sort({
      settingKey: 1,
    });
  } catch (error) {
    console.error("Error fetching payment settings:", error);
    throw error;
  }
};

const AdminSettings = mongoose.model("AdminSettings", adminSettingsSchema);

export { AdminSettings };
