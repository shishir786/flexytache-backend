import { v2 as cloudinary } from "cloudinary";
import fs from "fs";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const uploadToCloudinary = async (localFilePath, options = {}) => {
  try {
    if (!localFilePath) return null;

    // Default upload options
    const defaultOptions = {
      resource_type: "auto",
      folder: "daliliarehan", // Organize uploads in folders
      ...options,
    };

    // Special handling for videos
    if (options.isVideo) {
      defaultOptions.video = {
        quality: "auto",
        format: "mp4",
      };
      defaultOptions.eager = [
        {
          width: 400,
          height: 300,
          crop: "pad",
          format: "jpg",
          resource_type: "image",
        }, // Generate thumbnail
      ];
    }

    //todo:upload file
    const response = await cloudinary.uploader.upload(
      localFilePath,
      defaultOptions
    );

    //todo: return result
    // console.log("File uploaded successfully:", response.url);
    fs.unlinkSync(localFilePath); // Delete the file after upload
    return response;
  } catch (error) {
    fs.unlinkSync(localFilePath); // Delete the file if upload fails
    return null;
  }
};

export { uploadToCloudinary };
