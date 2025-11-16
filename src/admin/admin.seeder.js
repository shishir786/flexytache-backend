import dotenv from "dotenv";
import connectDB from "../utility/db-connect.js";
import { Admin } from "./schema/admin.model.js";
import { AdminSettings } from "./schema/adminSettings.model.js";

// Load environment variables
dotenv.config();

/**
 * Seeds a super admin if none exists
 * This is essential for initial setup since you need an admin to create admins
 */
export const seedSuperAdmin = async () => {
  try {
    // Check if any admin exists
    const adminExists = await Admin.findOne();

    if (adminExists) {
      console.log("✅ Admin already exists. Skipping seeding.");
      return {
        success: false,
        message: "Admin already exists",
      };
    }

    // Default super admin data
    const superAdminData = {
      fullname: "Super Admin",
      email: "dalilazerrouki57100@hotmail.fr",
      password: "Admin@123",
      adminLevel: "super_admin",
      permissions: [
        "manage_users",
        "manage_providers",
        "manage_categories",
        "manage_bookings",
        "manage_services",
        "manage_admins",
        "view_analytics",
        "manage_settings",
      ],
      managedSections: ["all"],
      isActive: true,
    };

    // Create super admin
    const superAdmin = await Admin.create(superAdminData);

    console.log("🎉 Super admin created successfully!");
    console.log(`📧 Email: ${superAdmin.email}`);
    console.log(`🔑 Password: ${superAdminData.password}`);
    console.log("⚠️  Please change the password after first login!");

    // Initialize default admin settings
    console.log("🔧 Initializing default admin settings...");
    await AdminSettings.initializeDefaults(superAdmin._id);
    console.log("✅ Default admin settings initialized!");

    return {
      success: true,
      message: "Super admin and settings created successfully",
      admin: {
        id: superAdmin._id,
        fullname: superAdmin.fullname,
        email: superAdmin.email,
        adminLevel: superAdmin.adminLevel,
      },
    };
  } catch (error) {
    console.error("❌ Error creating super admin:", error.message);
    return {
      success: false,
      message: error.message,
    };
  }
};

/**
 * CLI usage - for running via npm script
 */
if (process.argv[2] === "seed") {
  (async () => {
    try {
      // Connect to database
      await connectDB();

      // Seed super admin
      const result = await seedSuperAdmin();
      console.log(result);

      process.exit(0);
    } catch (error) {
      console.error("Seeding failed:", error);
      process.exit(1);
    }
  })();
}
