import { Button, Modal } from "flowbite-react";
import { HiOutlineExclamationCircle } from "react-icons/hi";

const DeleteBookingModal = ({ isOpen, onClose, booking, onConfirm, loading }) => {
  if (!booking) return null;

  return (
    <Modal show={isOpen} size="md" popup onClose={onClose}>
      <Modal.Header />
      <Modal.Body>
        <div className="text-center">
          <HiOutlineExclamationCircle className="mx-auto mb-4 h-14 w-14 text-red-600" />
          <h3 className="mb-2 text-lg font-semibold text-gray-800">
            Delete Booking?
          </h3>
          <p className="mb-5 text-sm text-gray-500">
            Are you sure you want to delete booking{" "}
            <span className="font-bold text-gray-800 font-mono">
              {booking.booking_id || `#${booking.id}`}
            </span>{" "}
            for guest{" "}
            <span className="font-semibold text-gray-700">
              &quot;{booking.guest_name}&quot;
            </span>
            ? This action cannot be undone.
          </p>
          <div className="flex justify-center gap-3">
            <Button
              color="gray"
              size="sm"
              onClick={onClose}
              disabled={loading}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              color="failure"
              size="sm"
              onClick={onConfirm}
              disabled={loading}
              className="bg-[#bf0300] hover:bg-[#9a0200] cursor-pointer"
            >
              {loading ? "Deleting..." : "Yes, Delete"}
            </Button>
          </div>
        </div>
      </Modal.Body>
    </Modal>
  );
};

export default DeleteBookingModal;
