import { useState, useEffect } from "react";
import { useDispatch } from "react-redux";
import { toggleFixedBookingStatus } from "../../Reducer/FixedBookingSlice";
import { toast } from "react-toastify";

const FixedBookingStatusToggle = (props) => {
  const dispatch = useDispatch();
  const [status, setStatus] = useState(Boolean(props?.value));
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    setStatus(Boolean(props?.value));
  }, [props?.value]);

  const handleToggle = async (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (isUpdating) return;

    const recordId = props?.data?.id;
    if (!recordId) return;

    const nextStatus = !status;
    setStatus(nextStatus);
    setIsUpdating(true);

    try {
      const res = await dispatch(toggleFixedBookingStatus(recordId));
      if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
        toast.info(
          `Fixed Booking ${props?.data?.fixed_booking_code || `#${recordId}`} marked as ${
            nextStatus ? "Active" : "Inactive"
          }`
        );
      } else {
        const msg =
          res?.payload?.message ||
          res?.payload?.error ||
          "Failed to update status";
        toast.error(msg);
        setStatus(!nextStatus);
      }
    } catch (err) {
      console.error("Fixed booking toggle status error:", err);
      toast.error("Failed to update status");
      setStatus(!nextStatus);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="flex items-center gap-2 h-full py-1">
      <button
        type="button"
        role="switch"
        aria-checked={status}
        onClick={handleToggle}
        disabled={isUpdating}
        title={
          isUpdating
            ? "Updating status..."
            : status
            ? "Click to Deactivate"
            : "Click to Activate"
        }
        className={`w-12 h-6 flex items-center rounded-full p-0.5 cursor-pointer transition-colors duration-300 ${
          isUpdating ? "opacity-60 cursor-not-allowed" : ""
        } ${status ? "bg-green-500" : "bg-gray-300 hover:bg-gray-400"}`}
      >
        <span
          className={`bg-white w-5 h-5 rounded-full shadow-md transform transition-transform duration-300 ${
            status ? "translate-x-6" : "translate-x-0"
          }`}
        />
      </button>
      <span
        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
          status
            ? "bg-green-50 text-green-700 border border-green-200"
            : "bg-gray-100 text-gray-500 border border-gray-200"
        }`}
      >
        {status ? "Active" : "Inactive"}
      </span>
    </div>
  );
};

export default FixedBookingStatusToggle;
