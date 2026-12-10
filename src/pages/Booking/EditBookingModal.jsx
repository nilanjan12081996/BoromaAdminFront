import { useEffect, useMemo, useState } from "react";
import { Button, Label, Modal, Select, TextInput, Spinner } from "flowbite-react";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { updateBooking } from "../../Reducer/BookingSlice";
import { toast } from "react-toastify";
import { BiSolidMessageSquareEdit } from "react-icons/bi";
import {
  HiOutlineUser,
  HiOutlineMail,
  HiOutlinePhone,
  HiOutlineCalendar,
  HiOutlineLocationMarker,
  HiOutlineOfficeBuilding,
} from "react-icons/hi";
import { MdAirlineSeatReclineExtra } from "react-icons/md";
import nodeApi from "../../store/nodeApi";

const DEFAULT_VEHICLE_TYPES = [
  { id: 1, value: "1", label: "Sedan" },
  { id: 2, value: "2", label: "Hatchback" },
  { id: 3, value: "3", label: "SUV" },
  { id: 4, value: "4", label: "Premium SUV" },
  { id: 5, value: "5", label: "Toyota Innova Crysta" },
  { id: 6, value: "6", label: "Luxury Sedan" },
  { id: 7, value: "7", label: "Tempo Traveller (12-17 Seater)" },
  { id: 8, value: "8", label: "Bus (26-33 Seater)" },
];

const DEFAULT_TRANSPORT_TYPES = [
  { id: 101, value: "101", label: "Airport Transfer" },
  { id: 102, value: "102", label: "City Ride / Local" },
  { id: 103, value: "103", label: "Outstation Trip" },
  { id: 104, value: "104", label: "Corporate Transport" },
  { id: 105, value: "105", label: "Daily Rental" },
  { id: 106, value: "106", label: "Wedding / Event" },
  { id: 107, value: "107", label: "Tour Package" },
];

/**
 * Resilient helper to match a category ID by either numeric/string ID or name/label
 */
const matchCategoryId = (target, list) => {
  if (target === undefined || target === null || target === "" || target === "—") return "";
  if (!Array.isArray(list) || list.length === 0) return "";
  const targetStr = String(target).trim().toLowerCase();

  // 1. Direct numeric/string ID match
  const byId = list.find(
    (item) => String(item.id) === targetStr || String(item.value) === targetStr
  );
  if (byId) return String(byId.id);

  // 2. Exact label match (case-insensitive)
  const byLabel = list.find(
    (item) => item.label && item.label.trim().toLowerCase() === targetStr
  );
  if (byLabel) return String(byLabel.id);

  // 3. Partial substring match as fallback
  const bySub = list.find(
    (item) =>
      item.label &&
      (item.label.trim().toLowerCase().includes(targetStr) ||
        targetStr.includes(item.label.trim().toLowerCase()))
  );
  if (bySub) return String(bySub.id);

  return "";
};

const getLocalTodayDate = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const EditBookingModal = ({ isOpen, onClose, booking, onBookingUpdated }) => {
  const dispatch = useDispatch();
  const todayStr = getLocalTodayDate();

  const [submitting, setSubmitting] = useState(false);
  const [loadingDropdowns, setLoadingDropdowns] = useState(false);
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const [companies, setCompanies] = useState([]);
  const [vehicleTypes, setVehicleTypes] = useState(DEFAULT_VEHICLE_TYPES);
  const [transportTypes, setTransportTypes] = useState(DEFAULT_TRANSPORT_TYPES);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      company_id: "",
      guest_name: "",
      email: "",
      mobile: "",
      pickup_place: "",
      date: "",
      seat_require: 4,
      vehicle_type: "",
      car_type: "",
      transport_type: "",
      status: "1",
    },
  });

  // Fetch companies & dynamic categories from backend
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setLoadingDropdowns(true);
    setLoadingCompanies(true);

    const fetchDropdownData = async () => {
      try {
        const [catRes, compRes] = await Promise.allSettled([
          nodeApi.get("/category/by-short-name"),
          nodeApi.get("/company/get-all"),
        ]);

        if (!isMounted) return;

        if (compRes.status === "fulfilled") {
          const rawCompanies =
            compRes.value?.data?.data ||
            compRes.value?.data?.companies ||
            compRes.value?.data?.result ||
            (Array.isArray(compRes.value?.data) ? compRes.value.data : []);
          const currentCompanyId =
            booking?.company_id ?? booking?.company?.id ?? null;

          const filteredCompanies = Array.isArray(rawCompanies)
            ? rawCompanies.filter(
                (c) =>
                  c &&
                  (Number(c.status) !== 0 && c.status !== false && c.isActive !== false ||
                    (currentCompanyId && Number(c.id) === Number(currentCompanyId)))
              )
            : [];
          setCompanies(filteredCompanies);
        } else {
          setCompanies([]);
        }
        setLoadingCompanies(false);

        const groups =
          catRes.status === "fulfilled" ? catRes.value?.data?.data || {} : {};

        // Transport Types (Transport_Type from backend: e.g. Bus, Car)
        const rawTransports = groups.Transport_Type || groups.transport_type || [];
        let parsedTransports = [];
        if (Array.isArray(rawTransports) && rawTransports.length > 0) {
          parsedTransports = rawTransports.map((c) => ({
            id: c.id,
            value: String(c.id),
            label: c.category_name || c.short_name,
          }));
        } else {
          parsedTransports = DEFAULT_TRANSPORT_TYPES;
        }

        // Vehicle Types (Car_Type + Bus_Type from backend)
        const rawCars = groups.Car_Type || groups.car_type || [];
        const rawBuses = groups.Bus_Type || groups.bus_type || [];
        const combinedVehicles = [...rawCars, ...rawBuses];

        let parsedVehicleTypes = [];
        if (combinedVehicles.length > 0) {
          parsedVehicleTypes = combinedVehicles.map((c) => ({
            id: c.id,
            value: String(c.id),
            label: c.category_name || c.short_name,
          }));
        } else {
          parsedVehicleTypes = DEFAULT_VEHICLE_TYPES;
        }

        setTransportTypes(parsedTransports);
        setVehicleTypes(parsedVehicleTypes);
      } catch (err) {
        console.error("Error fetching dropdowns in EditModal:", err);
      } finally {
        if (isMounted) {
          setLoadingDropdowns(false);
          setLoadingCompanies(false);
        }
      }
    };

    fetchDropdownData();

    return () => {
      isMounted = false;
    };
  }, [isOpen, booking?.company_id, booking?.company?.id]);

  // Ensure current booking's company stays available in dropdown even while loading
  const mergedCompanies = useMemo(() => {
    const list = [...companies];
    const currentId = booking?.company_id ?? booking?.company?.id;
    if (
      currentId &&
      !list.some((c) => String(c.id) === String(currentId))
    ) {
      const comp = booking.company || {};
      list.unshift({
        id: currentId,
        company_name:
          comp.company_name || booking.company_name || `Company #${currentId}`,
        status: comp.status ?? 1,
      });
    }
    return list;
  }, [companies, booking]);

  // Synchronize form fields whenever booking, vehicleTypes, or transportTypes change
  useEffect(() => {
    if (!booking || !isOpen) return;

    // 1. Find matched vehicle ID across all possible candidate properties
    const rawVehCandidates = [
      booking.vehicle_type_id,
      booking.vehicleType?.id,
      booking.car_type_id,
      booking.vehicle_type,
      booking.vehicleType?.category_name,
      booking.vehicle_type_name,
      booking.car_type,
      booking.car_type_name,
    ];
    let matchedVeh = "";
    for (const c of rawVehCandidates) {
      matchedVeh = matchCategoryId(c, vehicleTypes);
      if (matchedVeh) break;
    }

    // 2. Find matched transport ID across all possible candidate properties
    const rawTransCandidates = [
      booking.transport_type_id,
      booking.transportType?.id,
      booking.transport_type,
      booking.transportType?.category_name,
      booking.transport_type_name,
    ];
    let matchedTrans = "";
    for (const c of rawTransCandidates) {
      matchedTrans = matchCategoryId(c, transportTypes);
      if (matchedTrans) break;
    }

    const currentCompanyId =
      booking.company_id ?? booking.company?.id ?? "";

    reset({
      company_id: currentCompanyId ? String(currentCompanyId) : "",
      guest_name: booking.guest_name || "",
      email: booking.email || "",
      mobile: booking.mobile || "",
      pickup_place: booking.pickup_place || "",
      date: booking.date ? booking.date.split("T")[0] : "",
      seat_require: booking.seat_require || 4,
      vehicle_type: matchedVeh || "",
      car_type: matchedVeh || "",
      transport_type: matchedTrans || "",
      status: booking.status !== undefined ? String(booking.status) : "1",
    });
  }, [booking, isOpen, vehicleTypes, transportTypes, reset]);

  const onSubmit = async (data) => {
    if (!booking?.id) return;
    setSubmitting(true);

    const vehicleValue = data.vehicle_type || data.car_type;
    const selectedVehicle = vehicleTypes.find((c) => String(c.id) === String(vehicleValue));
    const finalVehicleTypeId = isNaN(Number(vehicleValue)) ? null : Number(vehicleValue);
    const finalVehicleTypeName = selectedVehicle?.label || "—";

    const selectedTransport = transportTypes.find(
      (t) => String(t.id) === String(data.transport_type)
    );
    const finalTransportTypeId = isNaN(Number(data.transport_type))
      ? null
      : Number(data.transport_type);
    const finalTransportTypeName = selectedTransport?.label || "—";

    const payload = {
      id: booking.id,
      company_id: Number(data.company_id),
      guest_name: data.guest_name.trim(),
      email: data.email.trim().toLowerCase(),
      mobile: data.mobile.trim(),
      pickup_place: data.pickup_place.trim(),
      date: data.date,
      seat_require: parseInt(data.seat_require, 10) || 1,
      vehicle_type: finalVehicleTypeId,
      vehicle_type_name: finalVehicleTypeName,
      car_type: finalVehicleTypeId,
      car_type_name: finalVehicleTypeName,
      transport_type: finalTransportTypeId,
      transport_type_name: finalTransportTypeName,
      status: parseInt(data.status, 10),
    };

    try {
      const res = await dispatch(updateBooking(payload));

      if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
        toast.success(
          `Booking ${booking.booking_id || `#${booking.id}`} updated successfully!`
        );
        onClose();
        if (onBookingUpdated) {
          onBookingUpdated(res.payload.data || payload);
        }
      } else {
        const errorMsg =
          res?.payload?.message ||
          res?.payload?.error ||
          "Failed to update booking.";
        toast.error(errorMsg);
      }
    } catch (err) {
      console.error("Update booking error:", err);
      toast.error("An unexpected error occurred while updating booking.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal show={isOpen} size="xl" onClose={onClose}>
      <form onSubmit={handleSubmit(onSubmit)}>
        {/* Modal Header */}
        <Modal.Header className="border-b border-gray-100 py-3.5 px-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-[#536EFF] shrink-0 border border-blue-100">
              <BiSolidMessageSquareEdit className="text-2xl" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-gray-800 leading-tight block">
                  Edit Booking
                </span>
                {booking?.booking_id && (
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-indigo-50 text-[#536EFF] border border-indigo-200">
                    {booking.booking_id}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 font-normal">
                Update guest details and journey requirements
              </p>
            </div>
          </div>
        </Modal.Header>

        {/* Modal Body */}
        <Modal.Body className="p-6 max-h-[75vh] overflow-y-auto space-y-5">
          {/* SECTION 1: GUEST DETAILS */}
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-gray-100">
              <span className="w-2 h-2 rounded-full bg-[#bf0300]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                1. Guest Information (Customer)
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Company Selection */}
              <div className="md:col-span-2">
                <div className="mb-1 flex items-center gap-1.5">
                  <HiOutlineOfficeBuilding className="text-[#bf0300] text-sm" />
                  <Label
                    htmlFor="edit_company_id"
                    value="Company"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
                  {loadingCompanies && <Spinner size="xs" color="purple" />}
                </div>
                <Select
                  id="edit_company_id"
                  {...register("company_id", {
                    required: "Please select a company",
                  })}
                  value={watch("company_id") || ""}
                  onChange={(e) => {
                    setValue("company_id", e.target.value, { shouldValidate: true });
                  }}
                  color={errors.company_id ? "failure" : "gray"}
                >
                  <option value="">
                    {loadingCompanies && mergedCompanies.length === 0
                      ? "Loading companies..."
                      : "Select Company"}
                  </option>
                  {mergedCompanies.map((comp) => (
                    <option key={comp.id} value={String(comp.id)}>
                      {comp.company_name || comp.name}
                      {Number(comp.status) === 0 ? " (Inactive)" : ""}
                    </option>
                  ))}
                </Select>
                {errors.company_id && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.company_id.message}
                  </p>
                )}
              </div>

              {/* Guest Name */}
              <div className="md:col-span-2">
                <div className="mb-1 block">
                  <Label
                    htmlFor="edit_guest_name"
                    value="Guest Name"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500 ml-1">*</span>
                </div>
                <TextInput
                  id="edit_guest_name"
                  type="text"
                  icon={HiOutlineUser}
                  placeholder="e.g. Amitabh Banerjee"
                  {...register("guest_name", {
                    required: "Guest name is required",
                    minLength: {
                      value: 2,
                      message: "Name must be at least 2 characters",
                    },
                  })}
                  color={errors.guest_name ? "failure" : "gray"}
                />
                {errors.guest_name && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.guest_name.message}
                  </p>
                )}
              </div>

              {/* Phone Number */}
              <div>
                <div className="mb-1 block">
                  <Label
                    htmlFor="edit_mobile"
                    value="Phone Number"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500 ml-1">*</span>
                </div>
                <TextInput
                  id="edit_mobile"
                  type="tel"
                  icon={HiOutlinePhone}
                  placeholder="e.g. +91 9830112233"
                  maxLength={16}
                  {...register("mobile", {
                    required: "Phone number is required",
                    pattern: {
                      value: /^[0-9+\s\-()]{8,16}$/,
                      message: "Please enter a valid phone number",
                    },
                  })}
                  color={errors.mobile ? "failure" : "gray"}
                />
                {errors.mobile && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.mobile.message}
                  </p>
                )}
              </div>

              {/* Email */}
              <div>
                <div className="mb-1 block">
                  <Label
                    htmlFor="edit_email"
                    value="Email Address"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500 ml-1">*</span>
                </div>
                <TextInput
                  id="edit_email"
                  type="email"
                  icon={HiOutlineMail}
                  placeholder="e.g. guest@example.com"
                  {...register("email", {
                    required: "Email is required",
                    pattern: {
                      value: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
                      message: "Please enter a valid email address",
                    },
                  })}
                  color={errors.email ? "failure" : "gray"}
                />
                {errors.email && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.email.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* SECTION 2: BOOKING / TRIP REQUIREMENTS */}
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-gray-100">
              <span className="w-2 h-2 rounded-full bg-[#536EFF]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                2. Travel & Vehicle Requirements
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Pickup Place */}
              <div className="md:col-span-2">
                <div className="mb-1 block">
                  <Label
                    htmlFor="edit_pickup_place"
                    value="Pickup Place / Location"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500 ml-1">*</span>
                </div>
                <TextInput
                  id="edit_pickup_place"
                  type="text"
                  icon={HiOutlineLocationMarker}
                  placeholder="e.g. Kolkata Airport Terminal 2"
                  {...register("pickup_place", {
                    required: "Pickup place is required",
                  })}
                  color={errors.pickup_place ? "failure" : "gray"}
                />
                {errors.pickup_place && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.pickup_place.message}
                  </p>
                )}
              </div>

              {/* Travel Date */}
              <div>
                <div className="mb-1 block">
                  <Label
                    htmlFor="edit_date"
                    value="Travel / Pickup Date"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500 ml-1">*</span>
                </div>
                <TextInput
                  id="edit_date"
                  type="date"
                  min={todayStr}
                  icon={HiOutlineCalendar}
                  {...register("date", {
                    required: "Date is required",
                    validate: (val) =>
                      !val || val >= todayStr || "Past dates are not allowed",
                  })}
                  color={errors.date ? "failure" : "gray"}
                />
                {errors.date && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.date.message}
                  </p>
                )}
              </div>

              {/* Seat Require */}
              <div>
                <div className="mb-1 block">
                  <Label
                    htmlFor="edit_seat_require"
                    value="Seats Required"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500 ml-1">*</span>
                </div>
                <TextInput
                  id="edit_seat_require"
                  type="number"
                  min="1"
                  max="65"
                  icon={MdAirlineSeatReclineExtra}
                  {...register("seat_require", {
                    required: "Seats required is required",
                    min: { value: 1, message: "At least 1 seat" },
                  })}
                  color={errors.seat_require ? "failure" : "gray"}
                />
                {errors.seat_require && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.seat_require.message}
                  </p>
                )}
              </div>

              {/* Vehicle Type */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Label
                      htmlFor="edit_vehicle_type"
                      value="Vehicle Type"
                      className="font-medium text-gray-700 text-xs"
                    />
                    <span className="text-red-500">*</span>
                    {loadingDropdowns && <Spinner size="xs" color="purple" />}
                  </div>
                  <span className="text-[10px] text-gray-400 font-medium">
                    (Fetched from backend)
                  </span>
                </div>
                <Select
                  id="edit_vehicle_type"
                  {...register("vehicle_type", { required: "Please choose a vehicle type" })}
                  value={watch("vehicle_type") || ""}
                  onChange={(e) => {
                    setValue("vehicle_type", e.target.value, { shouldValidate: true });
                    setValue("car_type", e.target.value);
                  }}
                >
                  <option value="">
                    {loadingDropdowns ? "Loading vehicle types..." : "Choose Type"}
                  </option>
                  {vehicleTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.label}
                    </option>
                  ))}
                </Select>
                {(errors.vehicle_type || errors.car_type) && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.vehicle_type?.message || errors.car_type?.message}
                  </p>
                )}
              </div>

              {/* Transport Type */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Label
                      htmlFor="edit_transport_type"
                      value="Transport Type"
                      className="font-medium text-gray-700 text-xs"
                    />
                    <span className="text-red-500">*</span>
                    {loadingDropdowns && <Spinner size="xs" color="purple" />}
                  </div>
                  <span className="text-[10px] text-gray-400 font-medium">
                    (Fetched from backend)
                  </span>
                </div>
                <Select
                  id="edit_transport_type"
                  {...register("transport_type", { required: "Please choose a transport type" })}
                  value={watch("transport_type") || ""}
                  onChange={(e) => {
                    setValue("transport_type", e.target.value, { shouldValidate: true });
                  }}
                >
                  <option value="">
                    {loadingDropdowns ? "Loading transport types..." : "Choose Transport"}
                  </option>
                  {transportTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.label}
                    </option>
                  ))}
                </Select>
                {errors.transport_type && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.transport_type.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* SECTION 3: STATUS */}
          <div className="pt-2 border-t border-gray-100">
            <div className="mb-1 block">
              <Label
                htmlFor="edit_status"
                value="Booking Status"
                className="font-medium text-gray-700 text-xs"
              />
            </div>
            <Select
              id="edit_status"
              {...register("status")}
              value={watch("status") ?? "1"}
              onChange={(e) => setValue("status", e.target.value)}
            >
              <option value="1">Active</option>
              <option value="0">Inactive</option>
            </Select>
          </div>
        </Modal.Body>

        {/* Modal Footer */}
        <Modal.Footer className="border-t border-gray-100 py-3.5 px-6 flex justify-end gap-2.5 bg-gray-50/60">
          <Button
            type="button"
            color="gray"
            size="sm"
            onClick={onClose}
            disabled={submitting}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={submitting}
            className="bg-[#536EFF] hover:bg-[#3d56e0] text-white flex items-center justify-center transition-colors duration-200 cursor-pointer font-semibold shadow-sm"
          >
            {submitting ? (
              <span className="flex items-center gap-2">
                <svg
                  className="animate-spin h-4 w-4 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v8H4z"
                  />
                </svg>
                Updating...
              </span>
            ) : (
              "Update Booking"
            )}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default EditBookingModal;
