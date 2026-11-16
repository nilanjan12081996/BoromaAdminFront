import React, { useState, useEffect, useRef } from "react";
import { Modal, Button } from "flowbite-react";
import { toast } from "react-toastify";
import { useDispatch } from "react-redux";
import {
  MdPhotoCamera,
  MdDelete,
  MdClose,
  MdCloudUpload,
  MdCheckCircle,
} from "react-icons/md";
import { BiSolidMessageSquareEdit, BiLoaderAlt } from "react-icons/bi";
import { HiOutlineUser, HiOutlinePhotograph } from "react-icons/hi";
import {
  getDriverPhoto,
  saveDriverPhoto,
  deleteDriverPhoto,
  compressImage,
} from "./driverPhotoHelper";
import { updateDriverPhoto, getAllDrivers } from "../../Reducer/DriverSlice";

const DriverPhotoModal = ({
  isOpen,
  onClose,
  driver,
  onPhotoUpdated,
  onPhotoDeleted,
}) => {
  const dispatch = useDispatch();
  const fileInputRef = useRef(null);

  const [currentPhoto, setCurrentPhoto] = useState(null);
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [mode, setMode] = useState("view"); // "view" | "upload"
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Sync state whenever driver or modal visibility changes
  useEffect(() => {
    if (isOpen && driver) {
      const photo = getDriverPhoto(driver);
      setCurrentPhoto(photo);
      setPreviewPhoto(null);
      setSelectedFile(null);
      setConfirmDelete(false);
      setMode(photo ? "view" : "upload");
    }
  }, [isOpen, driver]);

  if (!driver) return null;

  const driverName = driver.driver_name || driver.name || "Driver";
  const initials =
    driverName
      .split(" ")
      .map((w) => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "D";

  // Trigger file selection
  const handleTriggerFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  // Handle file selected from file picker
  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (PNG, JPG, JPEG, WEBP).");
      return;
    }

    try {
      const compressedDataUrl = await compressImage(file, 500, 0.88);
      setSelectedFile(file);
      setPreviewPhoto(compressedDataUrl);
      setMode("upload");
    } catch (err) {
      console.error("Image processing error:", err);
      toast.error("Failed to read the selected image file.");
    }
  };

  // Save / Update profile photo
  const handleSavePhoto = async () => {
    if (!selectedFile && !previewPhoto) {
      toast.error("Please choose a photo to upload.");
      return;
    }

    setSaving(true);
    try {
      // 1. Dispatch real backend API: PUT /api/driver/update/:id (FormData with profile_img)
      if (selectedFile) {
        await dispatch(
          updateDriverPhoto({ id: driver.id, file: selectedFile })
        ).unwrap();
      }

      // 2. Also cache in localStorage for instant optimistic preview
      saveDriverPhoto(driver.id, previewPhoto);

      // 3. Refresh drivers list from backend so driver.profile_img is up-to-date
      dispatch(getAllDrivers());

      toast.success(`Profile photo for "${driverName}" saved successfully!`);
      setCurrentPhoto(previewPhoto);
      if (onPhotoUpdated) {
        onPhotoUpdated(driver.id, previewPhoto);
      }
      onClose();
    } catch (err) {
      console.error("Save driver photo error:", err);
      const msg =
        typeof err === "string"
          ? err
          : err?.message || "Failed to save profile photo";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  // Delete profile photo
  const handleDeletePhoto = async () => {
    setSaving(true);
    try {
      // 1. Dispatch real backend API: PUT /api/driver/update/:id with profile_img: ""
      await dispatch(
        updateDriverPhoto({ id: driver.id, file: null })
      ).unwrap();

      // 2. Remove from localStorage
      deleteDriverPhoto(driver.id);

      // 3. Refresh drivers list from backend
      dispatch(getAllDrivers());

      toast.success(`Profile photo for "${driverName}" removed successfully!`);
      setCurrentPhoto(null);
      setPreviewPhoto(null);
      setSelectedFile(null);
      setConfirmDelete(false);
      if (onPhotoDeleted) {
        onPhotoDeleted(driver.id);
      }
      onClose();
    } catch (err) {
      console.error("Delete driver photo error:", err);
      const msg =
        typeof err === "string"
          ? err
          : err?.message || "Failed to remove profile photo";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal show={isOpen} size="md" onClose={onClose} popup={false}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 bg-gradient-to-r from-gray-50 via-white to-gray-50 rounded-t-lg">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-red-50 text-[#bf0300] flex items-center justify-center font-bold">
            <MdPhotoCamera className="text-lg" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-gray-900 leading-tight">
              Driver Profile Photo
            </h3>
            <p className="text-[11px] text-gray-500">{driverName}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-gray-400 hover:text-gray-700 hover:bg-gray-100 p-1.5 rounded-lg transition cursor-pointer"
        >
          <MdClose className="text-lg" />
        </button>
      </div>

      <Modal.Body className="p-5">
        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* ======================================================== */}
        {/* VIEW MODE: If Driver already has a photo & not editing   */}
        {/* ======================================================== */}
        {mode === "view" && currentPhoto && (
          <div className="flex flex-col items-center text-center space-y-4">
            {/* Current Photo Frame */}
            <div className="relative group">
              <div className="w-36 h-36 rounded-full overflow-hidden border-4 border-red-100 shadow-md bg-gray-100 flex items-center justify-center">
                <img
                  src={currentPhoto}
                  alt={driverName}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Status Indicator */}
              <div
                className="absolute bottom-1 right-2 bg-emerald-500 text-white rounded-full p-1 shadow-sm border-2 border-white"
                title="Photo Active"
              >
                <MdCheckCircle className="text-base" />
              </div>
            </div>

            {/* Driver Details */}
            <div>
              <h4 className="text-base font-bold text-gray-800">{driverName}</h4>
              <p className="text-xs text-emerald-600 font-semibold mt-0.5 flex items-center justify-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Profile photo is active
              </p>
            </div>

            {/* Confirm Delete Alert */}
            {confirmDelete ? (
              <div className="w-full bg-red-50 border border-red-200 rounded-xl p-3 text-left space-y-2 transition-all">
                <p className="text-xs font-semibold text-red-800">
                  Are you sure you want to delete this profile photo?
                </p>
                <p className="text-[11px] text-red-600">
                  The avatar will revert back to initials ({initials}).
                </p>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-1 text-xs font-medium text-gray-600 bg-white border border-gray-300 rounded-md hover:bg-gray-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDeletePhoto}
                    className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-white bg-[#bf0300] hover:bg-[#a01618] rounded-md transition cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {saving && <BiLoaderAlt className="animate-spin text-xs" />}
                    <span>{saving ? "Deleting..." : "Confirm Delete"}</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Action Buttons: Edit / Change Photo & Delete Photo */
              <div className="w-full grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleTriggerFileInput}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 transition-all duration-150 font-semibold text-xs shadow-2xs cursor-pointer"
                >
                  <BiSolidMessageSquareEdit className="text-base text-gray-500" />
                  <span>Change Photo</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-red-200 bg-red-50/60 text-[#bf0300] hover:bg-[#bf0300] hover:text-white transition-all duration-150 font-semibold text-xs shadow-2xs cursor-pointer"
                >
                  <MdDelete className="text-base" />
                  <span>Delete Photo</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* UPLOAD / EDIT MODE: New upload OR replacing photo        */}
        {/* ======================================================== */}
        {(mode === "upload" || !currentPhoto) && (
          <div className="space-y-4">
            {previewPhoto ? (
              /* Selected Photo Preview */
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="w-36 h-36 rounded-full overflow-hidden border-4 border-[#bf0300]/30 shadow-md bg-gray-100 flex items-center justify-center">
                  <img
                    src={previewPhoto}
                    alt="Preview"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div>
                  <p className="text-xs font-bold text-gray-800">
                    {selectedFile?.name || "Selected Photo"}
                  </p>
                  <p className="text-[11px] text-gray-400">
                    Preview of new driver profile photo
                  </p>
                </div>

                {/* Change Selection Button */}
                <button
                  type="button"
                  onClick={handleTriggerFileInput}
                  className="text-xs font-semibold text-[#bf0300] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <BiSolidMessageSquareEdit />
                  Select a different image
                </button>
              </div>
            ) : (
              /* Upload Dropzone */
              <div
                onClick={handleTriggerFileInput}
                className="border-2 border-dashed border-gray-300 hover:border-[#bf0300] rounded-2xl p-6 text-center cursor-pointer transition-all duration-200 bg-gray-50/50 hover:bg-red-50/20 group"
              >
                <div className="w-14 h-14 rounded-full bg-red-50 text-[#bf0300] group-hover:scale-110 transition-transform mx-auto flex items-center justify-center mb-3">
                  <MdCloudUpload className="text-2xl" />
                </div>
                <h4 className="text-sm font-bold text-gray-800 group-hover:text-[#bf0300] transition-colors">
                  Click to select driver photo
                </h4>
                <p className="text-xs text-gray-500 mt-1">
                  Supports PNG, JPG, JPEG, WEBP (Up to 5MB)
                </p>
                <span className="inline-block mt-3 text-[11px] font-semibold text-[#bf0300] bg-red-50 px-3 py-1 rounded-full border border-red-100">
                  Browse Files
                </span>
              </div>
            )}
          </div>
        )}
      </Modal.Body>

      {/* Footer */}
      <Modal.Footer className="border-t border-gray-100 py-3 px-5 flex justify-between items-center bg-gray-50/50">
        <div>
          {mode === "upload" && currentPhoto && (
            <button
              type="button"
              onClick={() => {
                setPreviewPhoto(null);
                setSelectedFile(null);
                setMode("view");
              }}
              className="text-xs font-semibold text-gray-600 hover:text-gray-900 cursor-pointer"
            >
              ← Back to Photo View
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            color="gray"
            size="sm"
            onClick={onClose}
            className="cursor-pointer text-xs"
          >
            Cancel
          </Button>

          {mode === "upload" && previewPhoto && (
            <Button
              size="sm"
              disabled={saving}
              onClick={handleSavePhoto}
              className="bg-[#bf0300] hover:bg-[#a01618] text-white font-semibold cursor-pointer text-xs"
            >
              {saving ? "Saving..." : currentPhoto ? "Update Photo" : "Upload Photo"}
            </Button>
          )}
        </div>
      </Modal.Footer>
    </Modal>
  );
};

export default DriverPhotoModal;

