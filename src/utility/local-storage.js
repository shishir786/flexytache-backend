import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Get the root directory (go up from src/utility to root)
const rootDir = path.resolve(__dirname, "../..");

// Ensure directories exist
const ensureDirectoryExists = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

// Generate random filename to avoid conflicts
const generateRandomFilename = (originalFilename) => {
  const ext = path.extname(originalFilename);
  const randomString =
    Math.random().toString(36).substring(2, 15) +
    Math.random().toString(36).substring(2, 15);
  const timestamp = Date.now();
  return `${timestamp}_${randomString}${ext}`;
};

// Save uploaded file to local storage
const saveToLocal = async (localFilePath, options = {}) => {
  try {
    if (!localFilePath || !fs.existsSync(localFilePath)) {
      return null;
    }

    // Determine if it's an image or video based on file extension
    const ext = path.extname(localFilePath).toLowerCase();
    const isVideo = [
      ".mp4",
      ".avi",
      ".mov",
      ".wmv",
      ".flv",
      ".webm",
      ".mkv",
    ].includes(ext);
    const isImage = [
      ".jpg",
      ".jpeg",
      ".png",
      ".gif",
      ".bmp",
      ".webp",
      ".svg",
    ].includes(ext);

    if (!isImage && !isVideo) {
      // Clean up the temp file
      fs.unlinkSync(localFilePath);
      throw new Error("Unsupported file type");
    }

    // Determine destination folder
    const destinationFolder = isVideo ? "videos" : "images";
    const destinationDir = path.join(rootDir, "public", destinationFolder);

    // Ensure destination directory exists
    ensureDirectoryExists(destinationDir);

    // Generate new filename
    const originalFilename = path.basename(localFilePath);
    const newFilename = generateRandomFilename(originalFilename);
    const destinationPath = path.join(destinationDir, newFilename);

    // Copy file from temp to destination
    fs.copyFileSync(localFilePath, destinationPath);

    // Delete the temp file
    fs.unlinkSync(localFilePath);

    // Return the URL path (relative to public folder)
    const relativePath = `/${destinationFolder}/${newFilename}`;

    return {
      url: relativePath,
      secure_url: relativePath,
      public_id: newFilename,
      resource_type: isVideo ? "video" : "image",
      format: ext.substring(1), // Remove the dot
      original_filename: path.parse(originalFilename).name,
      bytes: fs.statSync(destinationPath).size,
    };
  } catch (error) {
    // Clean up temp file if it exists
    if (fs.existsSync(localFilePath)) {
      fs.unlinkSync(localFilePath);
    }
    console.error("Local storage error:", error);
    return null;
  }
};

// Delete file from local storage
const deleteFromLocal = async (filePath) => {
  try {
    if (!filePath) return false;

    // Convert URL path to absolute file path
    const fullPath = path.join(rootDir, "public", filePath);

    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
      return true;
    }
    return false;
  } catch (error) {
    console.error("Delete file error:", error);
    return false;
  }
};

export { deleteFromLocal, saveToLocal };
