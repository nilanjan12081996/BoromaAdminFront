import { useState, useEffect } from "react";
import { Button, Label, Modal, Select, TextInput, Spinner } from "flowbite-react";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { createBooking } from "../../Reducer/BookingSlice";
import { toast } from "react-toastify";
import { CgAdd } from "react-icons/cg";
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

// Default fallback options if backend category table has zero records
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

const getLocalTodayDate = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const CreateBookingModal = ({ isOpen, onClose, onBookingCreated }) => {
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
    formState: { errors },
  } = useForm({
    defaultValues: {
      company_id: "",
      guest_name: "",
      email: "",
      mobile: "",
      pickup_place: "",
      date: todayStr,
      seat_require: 4,
      vehicle_type: "",
      car_type: "",
      transport_type: "",
      status: "1",
    },
  });

  // Fetch active Companies + dynamic Car Types and Transport Types from backend API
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
          const activeCompanies = Array.isArray(rawCompanies)
            ? rawCompanies.filter(
                (c) =>
                  c &&
                  Number(c.status) !== 0 &&
                  c.status !== false &&
                  c.isActive !== false
              )
            : [];
          setCompanies(activeCompanies);
        } else {
          setCompanies([]);
        }
        setLoadingCompanies(false);

        const groups =
          catRes.status === "fulfilled" ? catRes.value?.data?.data || {} : {};

        // 1. TRANSPORT TYPES (Transport_Type from backend: e.g. Bus, Car)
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

        // 2. VEHICLE TYPES (Car_Type + Bus_Type from backend)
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
        console.error("Error fetching dynamic dropdowns:", err);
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
  }, [isOpen]);

  const onSubmit = async (data) => {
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

    const selectedCompany = companies.find(
      (c) => String(c.id) === String(data.company_id)
    );

    const payload = {
      company_id: Number(data.company_id),
      company: selectedCompany || null,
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
      const res = await dispatch(createBooking(payload));

      if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
        toast.success(
          `Booking created successfully for ${payload.guest_name}!`
        );
        reset();
        onClose();
        if (onBookingCreated) {
          onBookingCreated(res.payload.data || payload);
        }
      } else {
        const errorMsg =
          res?.payload?.message ||
          res?.payload?.error ||
          "Failed to create booking. Please check your inputs.";
        toast.error(errorMsg);
      }
    } catch (err) {
      console.error("Create booking error:", err);
      toast.error("An unexpected error occurred while creating booking.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleModalClose = () => {
    reset();
    onClose();
  };

  return (
    <Modal show={isOpen} size="xl" onClose={handleModalClose}>
      <form onSubmit={handleSubmit(onSubmit)}>
        {/* Modal Header */}
        <Modal.Header className="border-b border-gray-100 py-3.5 px-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center text-[#bf0300] shrink-0 border border-red-100">
              <CgAdd className="text-2xl" />
            </div>
            <div>
              <span className="text-lg font-bold text-gray-800 block leading-tight">
                Create New Booking
              </span>
              <p className="text-xs text-gray-500 font-normal">
                Enter guest details and vehicle / travel requirements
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
                <div className="mb-1 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <HiOutlineOfficeBuilding className="text-[#bf0300] text-sm" />
                    <Label
                      htmlFor="company_id"
                      value="Company"
                      className="font-medium text-gray-700 text-xs"
                    />
                    <span className="text-red-500">*</span>
                    {loadingCompanies && <Spinner size="xs" color="purple" />}
                  </div>
                </div>
                <Select
                  id="company_id"
                  {...register("company_id", {
                    required: "Please select a company",
                  })}
                  color={errors.company_id ? "failure" : "gray"}
                >
                  <option value="">
                    {loadingCompanies
                      ? "Loading companies..."
                      : companies.length === 0
                      ? "No active companies available"
                      : "Select Company"}
                  </option>
                  {companies.map((comp) => (
                    <option key={comp.id} value={comp.id}>
                      {comp.company_name || comp.name}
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
                    htmlFor="guest_name"
                    value="Guest Name"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500 ml-1">*</span>
                </div>
                <TextInput
                  id="guest_name"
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
                    htmlFor="mobile"
                    value="Phone Number"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500 ml-1">*</span>
                </div>
                <TextInput
                  id="mobile"
                  type="tel"
                  icon={HiOutlinePhone}
                  placeholder="e.g. +91 9830112233"
                  maxLength={16}
                  {...register("mobile", {
                    required: "Phone number is required",
                    pattern: {
                      value: /^[0-9+\s\-()]{8,16}$/,
                      message: "Please enter a valid phone number (8-16 digits)",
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
                    htmlFor="email"
                    value="Email Address"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500 ml-1">*</span>
                </div>
                <TextInput
                  id="email"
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
                    htmlFor="pickup_place"
                    value="Pickup Place / Location"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500 ml-1">*</span>
                </div>
                <TextInput
                  id="pickup_place"
                  type="text"
                  icon={HiOutlineLocationMarker}
                  placeholder="e.g. Kolkata Airport Terminal 2 / Hotel Hindusthan International"
                  {...register("pickup_place", {
                    required: "Pickup place is required",
                    minLength: {
                      value: 3,
                      message: "Pickup place must be at least 3 characters",
                    },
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
                    htmlFor="date"
                    value="Travel / Pickup Date"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500 ml-1">*</span>
                </div>
                <TextInput
                  id="date"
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
                    htmlFor="seat_require"
                    value="Seats Required"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500 ml-1">*</span>
                </div>
                <div className="relative">
                  <TextInput
                    id="seat_require"
                    type="number"
                    min="1"
                    max="65"
                    icon={MdAirlineSeatReclineExtra}
                    placeholder="e.g. 4"
                    {...register("seat_require", {
                      required: "Seats required is required",
                      min: { value: 1, message: "At least 1 seat is required" },
                      max: { value: 65, message: "Maximum 65 seats allowed" },
                    })}
                    color={errors.seat_require ? "failure" : "gray"}
                  />
                </div>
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
                      htmlFor="vehicle_type"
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
                  id="vehicle_type"
                  {...register("vehicle_type", { required: "Please choose a vehicle type" })}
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
                      htmlFor="transport_type"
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
                  id="transport_type"
                  {...register("transport_type", { required: "Please choose a transport type" })}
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
                htmlFor="status"
                value="Booking Status"
                className="font-medium text-gray-700 text-xs"
              />
            </div>
            <Select id="status" {...register("status")}>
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
            onClick={handleModalClose}
            disabled={submitting}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={submitting}
            className="bg-[#bf0300] hover:bg-[#a01618] text-white flex items-center justify-center transition-colors duration-200 cursor-pointer font-semibold shadow-sm"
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
                Creating Booking...
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                <CgAdd className="text-lg" />
                Create Booking
              </span>
            )}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default CreateBookingModal;
