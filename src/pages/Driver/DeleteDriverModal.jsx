import React from "react";
import { Button, Modal } from "flowbite-react";
import { MdDelete } from "react-icons/md";
import { HiOutlineUser, HiOutlinePhone, HiOutlineMail } from "react-icons/hi";

const DeleteDriverModal = ({
  isOpen,
  onClose,
  driver,
  onConfirm,
  loading = false,
}) => {
  if (!driver) return null;

  const driverName = driver.driver_name || driver.name || "Driver";
  const driverPhone = driver.driver_phone || driver.phone || driver.phone_number || "—";
  const driverEmail = driver.driver_email || driver.email || "—";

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
            Are you sure you want to remove driver <strong>{driverName}</strong>?
            This record will be permanently deleted from the database.
          </p>

          {/* Driver details card */}
          <div className="mb-5 rounded-lg border border-gray-200 bg-gray-50 p-3.5 text-left text-sm">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-full bg-red-50 flex items-center justify-center text-[#bf0300] font-bold text-xs">
                <HiOutlineUser className="text-base" />
              </div>
              <div>
                <span className="font-semibold text-gray-800 text-sm block leading-tight">
                  {driverName}
                </span>
                <span className="text-xs text-gray-400">
                  ID: #{driver.id}
                </span>
              </div>
            </div>

            <div className="text-xs text-gray-600 pl-2 flex flex-col gap-1 border-t border-gray-200/60 pt-2">
              <div className="flex justify-between">
                <span className="text-gray-400">Phone:</span>
                <span className="font-medium text-gray-700">{driverPhone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Email:</span>
                <span className="font-medium text-gray-700">{driverEmail}</span>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex justify-center gap-3">
            <Button
              color="gray"
              onClick={onClose}
              disabled={loading}
              className="cursor-pointer font-medium"
            >
              Cancel
            </Button>
            <Button
              color="failure"
              onClick={onConfirm}
              disabled={loading}
              className="bg-[#bf0300] hover:bg-[#a01618] text-white font-semibold cursor-pointer"
            >
              {loading ? "Deleting..." : "Yes, Delete Driver"}
            </Button>
          </div>
        </div>
      </Modal.Body>
    </Modal>
  );
};

export default DeleteDriverModal;
