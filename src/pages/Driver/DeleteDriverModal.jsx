import React from "react";
import { Button, Modal } from "flowbite-react";
import { MdDelete } from "react-icons/md";
import { HiOutlineUser } from "react-icons/hi";

const DeleteDriverModal = ({
  isOpen,
  onClose,
  driver,
  onConfirm,
  loading = false,
}) => {
  if (!driver) return null;

  return (
    <Modal show={isOpen} size="md" onClose={onClose} popup>
      <Modal.Header />
      <Modal.Body>
        <div className="text-center px-2 pb-2">
          {/* Danger Icon */}
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-[#bf0300]">
            <MdDelete className="h-8 w-8" />
          </div>

          <h3 className="mb-2 text-lg font-bold text-gray-800">
            Delete Driver
          </h3>

          <p className="mb-4 text-sm text-gray-500">
            Are you sure you want to remove driver <strong>{driver.name}</strong>?
            This record will be permanently deleted.
          </p>

          {/* Driver details card */}
          <div className="mb-5 rounded-lg border border-gray-200 bg-gray-50 p-3.5 text-left text-sm">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-full bg-red-50 flex items-center justify-center text-[#bf0300]">
                <HiOutlineUser className="text-base" />
              </div>
              <div>
                <span className="font-semibold text-gray-800 text-sm block leading-tight">
                  {driver.name}
                </span>
                <span className="text-xs text-gray-400">
                  ID: #{driver.id}
                </span>
              </div>
            </div>

            <div className="text-xs text-gray-600 pl-2 flex flex-col gap-1 border-t border-gray-200/60 pt-2">
              <div className="flex justify-between">
                <span className="text-gray-400">Phone:</span>
                <span className="font-medium">{driver.phone_number || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Licence No:</span>
                <span className="font-mono font-medium">{driver.driving_licence_number || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Aadhaar No:</span>
                <span className="font-medium">{driver.adhaar_card_number || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Status:</span>
                <span
                  className={
                    driver.status === 1 || driver.status === true
                      ? "text-green-600 font-semibold"
                      : "text-gray-500 font-semibold"
                  }
                >
                  {driver.status === 1 || driver.status === true
                    ? "Active"
                    : "Inactive"}
                </span>
              </div>
            </div>
          </div>

          {/* Buttons */}
          <div className="flex justify-center gap-3">
            <Button
              color="gray"
              onClick={onClose}
              disabled={loading}
              className="px-4"
            >
              Cancel
            </Button>
            <Button
              onClick={onConfirm}
              disabled={loading}
              className="bg-[#bf0300] hover:bg-[#a01618] text-white flex items-center justify-center transition-colors duration-200 px-4"
            >
              {loading ? "Deleting..." : "Delete Driver"}
            </Button>
          </div>
        </div>
      </Modal.Body>
    </Modal>
  );
};

export default DeleteDriverModal;

