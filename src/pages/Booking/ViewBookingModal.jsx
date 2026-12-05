import { Button, Modal } from "flowbite-react";
import { HiOutlineEye, HiOutlineMail, HiOutlinePhone, HiOutlineCalendar, HiOutlineLocationMarker, HiOutlineOfficeBuilding } from "react-icons/hi";
import { MdDirectionsCar, MdAirlineSeatReclineExtra, MdCommute, MdCheckCircle, MdPending } from "react-icons/md";
import { BiSolidMessageSquareEdit } from "react-icons/bi";

const ViewBookingModal = ({ isOpen, onClose, booking, onOpenEdit }) => {
  if (!booking) return null;

  const isActive = Number(booking.status) === 1;

  const getInitials = (name = "") => {
    if (!name) return "BK";
    const parts = name.trim().split(" ");
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const formatDate = (rawDate) => {
    if (!rawDate) return "—";
    try {
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) return rawDate;
      return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return rawDate;
    }
  };

  return (
    <Modal show={isOpen} size="lg" onClose={onClose}>
      {/* Modal Header */}
      <Modal.Header className="border-b border-gray-100 py-3.5 px-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-[#536EFF] shrink-0 border border-indigo-100">
            <HiOutlineEye className="text-2xl" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-gray-800 leading-tight block">
                Booking Details
              </span>
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-indigo-50 text-[#536EFF] border border-indigo-200">
                {booking.booking_id || `#${booking.id}`}
              </span>
            </div>
            <p className="text-xs text-gray-500 font-normal">
              Complete guest profile and transportation voucher
            </p>
          </div>
        </div>
      </Modal.Header>

      {/* Modal Body */}
      <Modal.Body className="p-6 max-h-[75vh] overflow-y-auto space-y-4">
        {/* Status & ID banner */}
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-gradient-to-r from-slate-50 to-indigo-50/40 border border-slate-200">
          <div>
            <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block">
              Booking Status
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              {isActive ? (
                <>
                  <MdCheckCircle className="text-green-600 text-base" />
                  <span className="text-sm font-bold text-green-700">
                    Active
                  </span>
                </>
              ) : (
                <>
                  <MdPending className="text-amber-500 text-base" />
                  <span className="text-sm font-bold text-amber-700">
                    Inactive
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="text-right">
            <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block">
              Travel Date
            </span>
            <span className="text-sm font-bold text-gray-800 flex items-center justify-end gap-1 mt-0.5">
              <HiOutlineCalendar className="text-[#bf0300]" />
              {formatDate(booking.date)}
            </span>
          </div>
        </div>

        {/* 1. Guest Information Card */}
        <div className="p-4 rounded-xl border border-gray-200 bg-white shadow-2xs">
          <div className="flex items-center gap-2 pb-2 mb-3 border-b border-gray-100">
            <span className="w-2 h-2 rounded-full bg-[#bf0300]" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">
              Guest & Company Information
            </h4>
          </div>

          <div className="flex items-center justify-between gap-3.5 mb-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#bf0300] to-[#7a0605] text-white font-bold text-base flex items-center justify-center shrink-0 shadow-2xs">
                {getInitials(booking.guest_name)}
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-gray-900 capitalize truncate">
                  {booking.guest_name || "—"}
                </h3>
                <span className="text-xs text-gray-500 font-medium">
                  Guest ID: #{booking.guest_id || booking.id}
                </span>
              </div>
            </div>

            {(booking.company?.company_name || booking.company_name) &&
              (booking.company?.company_name || booking.company_name) !== "—" && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-100 shrink-0">
                  <HiOutlineOfficeBuilding className="text-[#536EFF] text-sm shrink-0" />
                  <span className="text-xs font-semibold text-gray-800 capitalize">
                    {booking.company?.company_name || booking.company_name}
                  </span>
                </div>
              )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-gray-100 text-xs">
            <div className="flex items-center gap-2 p-2 rounded-lg bg-gray-50 text-gray-700">
              <HiOutlinePhone className="text-base text-emerald-600 shrink-0" />
              <div className="min-w-0">
                <span className="text-[10px] text-gray-400 block font-medium">
                  PHONE
                </span>
                <a
                  href={`tel:${booking.mobile}`}
                  className="font-semibold text-gray-800 hover:text-[#536EFF] truncate block"
                >
                  {booking.mobile || "—"}
                </a>
              </div>
            </div>

            <div className="flex items-center gap-2 p-2 rounded-lg bg-gray-50 text-gray-700">
              <HiOutlineMail className="text-base text-indigo-500 shrink-0" />
              <div className="min-w-0">
                <span className="text-[10px] text-gray-400 block font-medium">
                  EMAIL
                </span>
                <a
                  href={`mailto:${booking.email}`}
                  className="font-semibold text-gray-800 hover:text-[#536EFF] truncate block"
                >
                  {booking.email || "—"}
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Journey & Transport Card */}
        <div className="p-4 rounded-xl border border-gray-200 bg-white shadow-2xs">
          <div className="flex items-center gap-2 pb-2 mb-3 border-b border-gray-100">
            <span className="w-2 h-2 rounded-full bg-[#536EFF]" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">
              Journey & Transport Requirements
            </h4>
          </div>

          {/* Pickup Location */}
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-indigo-50/40 border border-indigo-100 mb-3">
            <HiOutlineLocationMarker className="text-xl text-[#bf0300] shrink-0 mt-0.5" />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block">
                Pickup Place
              </span>
              <p className="text-sm font-semibold text-gray-900">
                {booking.pickup_place || "—"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Seats Required */}
            <div className="p-2.5 rounded-lg bg-gray-50 border border-gray-100">
              <span className="text-[10px] font-medium text-gray-400 block uppercase">
                Seat Required
              </span>
              <div className="flex items-center gap-1.5 mt-1">
                <MdAirlineSeatReclineExtra className="text-[#536EFF] text-base" />
                <span className="text-sm font-bold text-gray-800">
                  {booking.seat_require || 1} Seat(s)
                </span>
              </div>
            </div>

            {/* Vehicle Type */}
            <div className="p-2.5 rounded-lg bg-gray-50 border border-gray-100">
              <span className="text-[10px] font-medium text-gray-400 block uppercase">
                Vehicle Type
              </span>
              <div className="flex items-center gap-1.5 mt-1">
                <MdDirectionsCar className="text-[#bf0300] text-base" />
                <span
                  className="text-sm font-bold text-gray-800 truncate"
                  title={
                    booking.vehicle_type ||
                    booking.vehicleType?.category_name ||
                    booking.car_type ||
                    "—"
                  }
                >
                  {booking.vehicle_type ||
                    booking.vehicleType?.category_name ||
                    booking.car_type ||
                    "—"}
                </span>
              </div>
            </div>

            {/* Transport Type */}
            <div className="p-2.5 rounded-lg bg-gray-50 border border-gray-100">
              <span className="text-[10px] font-medium text-gray-400 block uppercase">
                Transport Type
              </span>
              <div className="flex items-center gap-1.5 mt-1">
                <MdCommute className="text-purple-600 text-base" />
                <span className="text-sm font-bold text-gray-800 truncate" title={booking.transport_type}>
                  {booking.transport_type || "—"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Timestamps */}
        <div className="flex items-center justify-between text-[11px] text-gray-400 px-1">
          <span>Created: {formatDate(booking.created_at)}</span>
          <span>Updated: {formatDate(booking.updated_at)}</span>
        </div>
      </Modal.Body>

      {/* Modal Footer */}
      <Modal.Footer className="border-t border-gray-100 py-3 px-6 flex justify-between items-center bg-gray-50/60">
        <Button
          type="button"
          color="gray"
          size="sm"
          onClick={onClose}
          className="cursor-pointer"
        >
          Close
        </Button>

        <Button
          type="button"
          size="sm"
          onClick={() => {
            onClose();
            if (onOpenEdit) onOpenEdit(booking);
          }}
          className="bg-[#536EFF] hover:bg-[#3d56e0] text-white flex items-center gap-1.5 cursor-pointer font-semibold shadow-sm"
        >
          <BiSolidMessageSquareEdit className="text-base" />
          Edit Booking
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default ViewBookingModal;
