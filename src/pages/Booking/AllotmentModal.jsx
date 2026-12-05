import { useEffect, useMemo, useState } from "react";
import { Button, Label, Modal, Select, Spinner } from "flowbite-react";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import { HiOutlineClipboardCheck, HiCheckCircle } from "react-icons/hi";
import nodeApi from "../../store/nodeApi";

const AllotmentModal = ({
  isOpen,
  onClose,
  booking,
  existingAllotment,
  onAllotmentSaved,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [loadingTransportTypes, setLoadingTransportTypes] = useState(false);
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [loadingDrivers, setLoadingDrivers] = useState(false);
  const [transportTypes, setTransportTypes] = useState([]);
  const [availableVehicles, setAvailableVehicles] = useState([]);
  const [availableDrivers, setAvailableDrivers] = useState([]);
  const [savedAssignment, setSavedAssignment] = useState(null);

  const isPreviouslyAllotted = Boolean(savedAssignment);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      transport_type: "",
      transport_id: "",
      driver_id: "",
      is_allot: true,
    },
  });

  const selectedTransportType = watch("transport_type");
  const selectedTransportId = watch("transport_id");
  const selectedDriverId = watch("driver_id");
  const isAllotValue = watch("is_allot");

  // Initialize form from existingAllotment prop when modal opens (no /by-booking API call)
  useEffect(() => {
    if (!isOpen || !booking?.id) return;

    const existing =
      existingAllotment &&
      (existingAllotment.transport_id || existingAllotment.driver_id)
        ? existingAllotment
        : null;

    setSavedAssignment(existing);

    if (existing) {
      reset({
        transport_type: existing.transport_type
          ? String(existing.transport_type).trim()
          : "",
        transport_id: existing.transport_id
          ? String(existing.transport_id)
          : "",
        driver_id: existing.driver_id ? String(existing.driver_id) : "",
        is_allot:
          existing.status !== undefined
            ? Number(existing.status) === 1
            : true,
      });
    } else {
      reset({
        transport_type: "",
        transport_id: "",
        driver_id: "",
        is_allot: true,
      });
    }
  }, [isOpen, booking, existingAllotment, reset]);

  // 1. Separate API hit for Transport Type dropdown
  useEffect(() => {
    if (!isOpen || !booking?.id) return;

    let isMounted = true;
    setLoadingTransportTypes(true);

    const extractTransportItems = (payload) => {
      const container = payload?.data ?? payload ?? {};
      if (Array.isArray(container)) {
        return container.filter((item) => {
          const s = String(item?.short_name || "")
            .toLowerCase()
            .replace(/[\s-]+/g, "_")
            .trim();
          return !s || s === "transport_type" || s === "transport_types";
        });
      }
      if (container && typeof container === "object") {
        const direct =
          container.Transport_Type ||
          container.transport_type ||
          container.Transport_Types ||
          container.transport_types;
        if (Array.isArray(direct) && direct.length > 0) {
          return direct;
        }
        for (const [key, val] of Object.entries(container)) {
          const normKey = key.toLowerCase().replace(/[\s-]+/g, "_").trim();
          if (
            (normKey === "transport_type" || normKey === "transport_types") &&
            Array.isArray(val)
          ) {
            return val;
          }
        }
      }
      return [];
    };

    const fetchTransportTypes = async () => {
      try {
        let rawTransports = [];

        try {
          const catRes = await nodeApi.get("/category/by-short-name");
          if (!isMounted) return;
          rawTransports = extractTransportItems(catRes?.data);
        } catch (err) {
          console.warn("by-short-name failed for transport types:", err);
        }

        if (rawTransports.length === 0) {
          try {
            const ttRes = await nodeApi.get("/category/transport-types");
            if (!isMounted) return;
            rawTransports = extractTransportItems(ttRes?.data);
          } catch {
            // Try /category/get as a final fallback
            try {
              const allCatRes = await nodeApi.get("/category/get");
              if (!isMounted) return;
              rawTransports = extractTransportItems(allCatRes?.data);
            } catch (err3) {
              console.warn("Fallback transport type fetch failed:", err3);
            }
          }
        }

        if (!isMounted) return;

        const transportLabelSet = new Map();
        if (Array.isArray(rawTransports)) {
          rawTransports.forEach((c) => {
            const label =
              typeof c === "string"
                ? c.trim()
                : String(
                    c?.category_name || c?.name || c?.label || c?.short_name || ""
                  ).trim();
            if (label && !transportLabelSet.has(label.toLowerCase())) {
              transportLabelSet.set(label.toLowerCase(), {
                id: (typeof c === "object" && c?.id) || label,
                value: label,
                label,
              });
            }
          });
        }

        setTransportTypes(Array.from(transportLabelSet.values()));
      } catch (err) {
        console.error("Error fetching transport types:", err);
        if (isMounted) setTransportTypes([]);
      } finally {
        if (isMounted) setLoadingTransportTypes(false);
      }
    };

    fetchTransportTypes();

    return () => {
      isMounted = false;
    };
  }, [isOpen, booking?.id]);

  // 2. Separate API hit for Vehicle Number dropdown
  useEffect(() => {
    if (!isOpen || !booking?.id) return;

    let isMounted = true;
    setLoadingVehicles(true);

    const fetchAvailableVehicles = async () => {
      try {
        const availRes = await nodeApi.get("/booking-assign/available-transports");
        if (!isMounted) return;

        const vehiclesList = Array.isArray(availRes?.data?.data)
          ? availRes.data.data
          : [];
        setAvailableVehicles(vehiclesList);
      } catch (err) {
        console.error("Error fetching available vehicles:", err);
        if (isMounted) setAvailableVehicles([]);
      } finally {
        if (isMounted) setLoadingVehicles(false);
      }
    };

    fetchAvailableVehicles();

    return () => {
      isMounted = false;
    };
  }, [isOpen, booking?.id]);

  // 3. Separate API hit for Available Drivers dropdown
  useEffect(() => {
    if (!isOpen || !booking?.id) return;

    let isMounted = true;
    setLoadingDrivers(true);

    const fetchAvailableDrivers = async () => {
      try {
        const driverRes = await nodeApi.get("/driver/getAll", {
          params: { status: 1, available_only: true },
        });
        if (!isMounted) return;

        const rawDrivers =
          driverRes?.data?.data ||
          (Array.isArray(driverRes?.data) ? driverRes.data : []);
        const activeDrivers = Array.isArray(rawDrivers)
          ? rawDrivers.filter(
              (d) => d && Number(d.status) !== 0 && d.status !== false
            )
          : [];

        setAvailableDrivers(activeDrivers);
      } catch (err) {
        console.error("Error fetching available drivers:", err);
        if (isMounted) setAvailableDrivers([]);
      } finally {
        if (isMounted) setLoadingDrivers(false);
      }
    };

    fetchAvailableDrivers();

    return () => {
      isMounted = false;
    };
  }, [isOpen, booking?.id]);

  // Merge transport types from category API with any distinct transport_type on available vehicles / saved allotment
  const transportTypeOptions = useMemo(() => {
    const map = new Map();
    transportTypes.forEach((t) => {
      const label = (t?.label || t?.value || "").trim();
      if (label && !map.has(label.toLowerCase())) {
        map.set(label.toLowerCase(), {
          id: t.id || label,
          value: t.value || label,
          label,
        });
      }
    });
    availableVehicles.forEach((v) => {
      const label = (v?.transport_type || "").trim();
      if (label && !map.has(label.toLowerCase())) {
        map.set(label.toLowerCase(), {
          id: label,
          value: label,
          label,
        });
      }
    });
    if (savedAssignment?.transport_type) {
      const label = String(savedAssignment.transport_type).trim();
      if (label && !map.has(label.toLowerCase())) {
        map.set(label.toLowerCase(), {
          id: label,
          value: label,
          label,
        });
      }
    }
    return Array.from(map.values());
  }, [transportTypes, availableVehicles, savedAssignment]);

  // Keep selected transport_type matched to exact option value casing when options load
  useEffect(() => {
    if (!selectedTransportType || transportTypeOptions.length === 0) return;
    const matched = transportTypeOptions.find(
      (t) => t.value.toLowerCase() === String(selectedTransportType).trim().toLowerCase()
    );
    if (matched && matched.value !== selectedTransportType) {
      setValue("transport_type", matched.value);
    }
  }, [transportTypeOptions, selectedTransportType, setValue]);

  // Filter vehicles by selected Transport Type (falling back to all vehicles if none tagged with that type)
  const { filteredVehicles, usingFallbackAllVehicles } = useMemo(() => {
    if (!selectedTransportType) {
      return { filteredVehicles: availableVehicles, usingFallbackAllVehicles: false };
    }
    const target = selectedTransportType.trim().toLowerCase();
    const matches = availableVehicles.filter(
      (v) =>
        (v.transport_type || "").trim().toLowerCase() === target ||
        (v.vehicle_type || "").trim().toLowerCase() === target
    );
    if (matches.length > 0) {
      return { filteredVehicles: matches, usingFallbackAllVehicles: false };
    }
    return { filteredVehicles: availableVehicles, usingFallbackAllVehicles: true };
  }, [availableVehicles, selectedTransportType]);

  // Ensure previously assigned vehicle stays selectable even if it wasn't in active availableVehicles list
  const vehicleOptions = useMemo(() => {
    const list = [...filteredVehicles];
    if (
      savedAssignment?.transport_id &&
      !list.some((v) => String(v.transport_id) === String(savedAssignment.transport_id))
    ) {
      list.unshift({
        transport_id: savedAssignment.transport_id,
        vehicle_no: savedAssignment.vehicle?.vehicle_no || `Vehicle #${savedAssignment.transport_id}`,
        no_of_seat: savedAssignment.vehicle?.no_of_seat || null,
        transport_type: savedAssignment.transport_type || null,
        vehicle_type: null,
      });
    }
    return list;
  }, [filteredVehicles, savedAssignment]);

  // Ensure previously assigned driver stays selectable even if not in active availableDrivers list
  const driverOptions = useMemo(() => {
    const list = [...availableDrivers];
    if (
      savedAssignment?.driver_id &&
      !list.some((d) => String(d.id) === String(savedAssignment.driver_id))
    ) {
      list.unshift({
        id: savedAssignment.driver_id,
        driver_name:
          savedAssignment.driver?.driver_name ||
          savedAssignment.driver?.name ||
          `Driver #${savedAssignment.driver_id}`,
        driver_phone:
          savedAssignment.driver?.driver_phone ||
          savedAssignment.driver?.phone ||
          savedAssignment.driver?.mobile ||
          "",
      });
    }
    return list;
  }, [availableDrivers, savedAssignment]);

  const formatVehicleOptionLabel = (v) => {
    const vehicleNo = v.vehicle_no || `Vehicle #${v.transport_id}`;
    const meta = [];
    if (v.vehicle_type) meta.push(v.vehicle_type);
    if (v.no_of_seat) meta.push(`${v.no_of_seat} Seats`);
    return meta.length > 0 ? `${vehicleNo} — ${meta.join(" • ")}` : vehicleNo;
  };

  const formatDriverOptionLabel = (d) => {
    const name = d.driver_name || d.name || d.full_name || `Driver #${d.id}`;
    const phone = d.driver_phone || d.phone || d.mobile || d.phone_number;
    return phone ? `${name} (${phone})` : name;
  };

  const onSubmit = async (data) => {
    if (!booking?.id) return;
    setSubmitting(true);

    try {
      const selectedVehicle = availableVehicles.find(
        (v) => String(v.transport_id) === String(data.transport_id)
      );

      const finalTransportId = Number(data.transport_id);
      const finalTransportType =
        (data.transport_type && data.transport_type.trim()) ||
        selectedVehicle?.transport_type ||
        selectedVehicle?.vehicle_type ||
        null;

      const payload = {
        booking_id: Number(booking.id),
        transport_id: finalTransportId,
        transport_type: finalTransportType,
        driver_id: data.driver_id ? Number(data.driver_id) : null,
        is_allot: data.is_allot ? 1 : 0,
        status: data.is_allot ? 1 : 0,
      };

      const res = await nodeApi.post("/booking-assign/assign", payload);

      if (res?.data?.success) {
        toast.success(
          isPreviouslyAllotted
            ? `Allotment updated for ${booking.booking_id || `#${booking.id}`}!`
            : `Allotment saved for ${booking.booking_id || `#${booking.id}`}!`
        );
        if (onAllotmentSaved) {
          onAllotmentSaved(res.data.data);
        }
        onClose();
      } else {
        toast.error(res?.data?.message || "Failed to save allotment.");
      }
    } catch (err) {
      console.error("Assign transport error:", err);
      const errMsg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to save allotment. Please try again.";
      toast.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!booking) return null;

  const requestedTransport =
    booking.transport_type_name ||
    booking.transportType?.category_name ||
    (typeof booking.transport_type === "string" && isNaN(Number(booking.transport_type))
      ? booking.transport_type
      : "—");

  const requestedVehicle =
    booking.vehicle_type_name ||
    booking.vehicleType?.category_name ||
    (typeof booking.vehicle_type === "string" && isNaN(Number(booking.vehicle_type))
      ? booking.vehicle_type
      : "—");

  return (
    <Modal show={isOpen} size="lg" onClose={onClose}>
      <form onSubmit={handleSubmit(onSubmit)}>
        {/* Modal Header */}
        <Modal.Header className="border-b border-gray-100 py-3.5 px-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center text-amber-600 shrink-0 border border-amber-200">
              <HiOutlineClipboardCheck className="text-2xl" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-lg font-bold text-gray-800 leading-tight">
                  Booking Allotment
                </span>
                {booking.booking_id && (
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                    {booking.booking_id}
                  </span>
                )}
                {isPreviouslyAllotted && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200">
                    <HiCheckCircle className="text-xs" />
                    Saved Record Loaded
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 font-normal mt-0.5">
                {isPreviouslyAllotted
                  ? "View or modify the existing allotment details and save changes"
                  : "Assign transport type, vehicle number, available driver, and allotment status"}
              </p>
            </div>
          </div>
        </Modal.Header>

        {/* Modal Body */}
        <Modal.Body className="px-6 py-5 space-y-5">
          {/* Booking Reference Summary */}
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block">
                Guest
              </span>
              <span className="text-xs font-bold text-gray-800 truncate block mt-0.5">
                {booking.guest_name || "—"}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block">
                Seats
              </span>
              <span className="text-xs font-bold text-gray-800 block mt-0.5">
                {booking.seat_require || 1}{" "}
                {Number(booking.seat_require) === 1 ? "Seat" : "Seats"}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block">
                Req. Transport
              </span>
              <span className="text-xs font-semibold text-gray-700 truncate block mt-0.5">
                {requestedTransport}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block">
                Req. Vehicle
              </span>
              <span className="text-xs font-semibold text-gray-700 truncate block mt-0.5">
                {requestedVehicle}
              </span>
            </div>
          </div>

          {/* Allotment Form Fields */}
          <div className="space-y-4">
            {/* 1. Transport Type */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Label
                    htmlFor="allot_transport_type"
                    value="Transport Type"
                    className="font-semibold text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
                  {loadingTransportTypes && <Spinner size="xs" color="warning" />}
                </div>
                <span className="text-[10px] text-gray-400 font-medium">
                  ({transportTypeOptions.length} available)
                </span>
              </div>
              <Select
                id="allot_transport_type"
                {...register("transport_type", {
                  required: "Please choose a transport type",
                })}
                value={selectedTransportType || ""}
                onChange={(e) => {
                  const nextType = e.target.value;
                  setValue("transport_type", nextType, { shouldValidate: true });
                  // If currently chosen vehicle doesn't belong to the newly chosen transport type, clear vehicle selection
                  if (selectedTransportId && nextType) {
                    const currentVeh = availableVehicles.find(
                      (v) => String(v.transport_id) === String(selectedTransportId)
                    );
                    if (
                      currentVeh?.transport_type &&
                      currentVeh.transport_type.trim().toLowerCase() !==
                      nextType.trim().toLowerCase()
                    ) {
                      setValue("transport_id", "", { shouldValidate: false });
                    }
                  }
                }}
                color={errors.transport_type ? "failure" : "gray"}
              >
                <option value="">
                  {loadingTransportTypes
                    ? "Loading transport types..."
                    : transportTypeOptions.length === 0
                      ? "No transport types found"
                      : "Choose Transport"}
                </option>
                {transportTypeOptions.map((type) => (
                  <option key={type.id} value={type.value}>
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

            {/* 2. Vehicle Number */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Label
                    htmlFor="allot_vehicle_number"
                    value="Vehicle Number"
                    className="font-semibold text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
                  {loadingVehicles && <Spinner size="xs" color="warning" />}
                </div>
                <span className="text-[10px] text-gray-400 font-medium">
                  ({vehicleOptions.length} available)
                </span>
              </div>
              <Select
                id="allot_vehicle_number"
                {...register("transport_id", {
                  required: "Please choose a vehicle number",
                })}
                value={selectedTransportId || ""}
                onChange={(e) => {
                  const nextVehId = e.target.value;
                  setValue("transport_id", nextVehId, { shouldValidate: true });
                  // Auto-fill transport_type from the chosen vehicle if not yet picked
                  if (!selectedTransportType && nextVehId) {
                    const picked = availableVehicles.find(
                      (v) => String(v.transport_id) === String(nextVehId)
                    );
                    if (picked?.transport_type) {
                      const matched = transportTypeOptions.find(
                        (t) =>
                          t.value.toLowerCase() ===
                          picked.transport_type.trim().toLowerCase()
                      );
                      if (matched) {
                        setValue("transport_type", matched.value, {
                          shouldValidate: true,
                        });
                      }
                    }
                  }
                }}
                color={errors.transport_id ? "failure" : "gray"}
              >
                <option value="">
                  {loadingVehicles
                    ? "Loading vehicle numbers..."
                    : vehicleOptions.length === 0
                      ? "No available vehicles found"
                      : "Choose Vehicle Number"}
                </option>
                {vehicleOptions.map((v) => (
                  <option key={v.transport_id} value={String(v.transport_id)}>
                    {formatVehicleOptionLabel(v)}
                  </option>
                ))}
              </Select>
              {usingFallbackAllVehicles && selectedTransportType && (
                <p className="text-[11px] text-amber-600 mt-1">
                  Showing all available vehicles (none tagged specifically as{" "}
                  {selectedTransportType}).
                </p>
              )}
              {errors.transport_id && (
                <p className="text-red-500 text-xs mt-1">
                  {errors.transport_id.message}
                </p>
              )}
            </div>

            {/* 3. Available Drivers */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Label
                    htmlFor="allot_available_drivers"
                    value="Available Drivers"
                    className="font-semibold text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
                  {loadingDrivers && <Spinner size="xs" color="warning" />}
                </div>
                <span className="text-[10px] text-gray-400 font-medium">
                  ({driverOptions.length} available)
                </span>
              </div>
              <Select
                id="allot_available_drivers"
                {...register("driver_id", {
                  required: "Please choose a driver",
                })}
                value={selectedDriverId || ""}
                onChange={(e) =>
                  setValue("driver_id", e.target.value, { shouldValidate: true })
                }
                color={errors.driver_id ? "failure" : "gray"}
              >
                <option value="">
                  {loadingDrivers
                    ? "Loading available drivers..."
                    : driverOptions.length === 0
                      ? "No available drivers found"
                      : "Choose Driver"}
                </option>
                {driverOptions.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {formatDriverOptionLabel(d)}
                  </option>
                ))}
              </Select>
              {errors.driver_id && (
                <p className="text-red-500 text-xs mt-1">
                  {errors.driver_id.message}
                </p>
              )}
            </div>

            {/* 4. Is Allot */}
            <div className="p-3.5 rounded-lg border border-gray-200 bg-gray-50/70 flex items-center justify-between gap-4">
              <div>
                <Label
                  htmlFor="allot_is_allot"
                  value="Is Allot"
                  className="font-semibold text-gray-800 text-xs block"
                />
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Toggle on to mark this booking as allotted
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  id="allot_is_allot"
                  type="button"
                  role="switch"
                  aria-checked={Boolean(isAllotValue)}
                  onClick={() =>
                    setValue("is_allot", !isAllotValue, { shouldDirty: true })
                  }
                  className={`w-12 h-6 flex items-center rounded-full p-0.5 cursor-pointer transition-colors duration-300 ${isAllotValue
                      ? "bg-green-500"
                      : "bg-gray-300 hover:bg-gray-400"
                    }`}
                >
                  <span
                    className={`bg-white w-5 h-5 rounded-full shadow-md transform transition-transform duration-300 ${isAllotValue ? "translate-x-6" : "translate-x-0"
                      }`}
                  />
                </button>
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-full min-w-[92px] text-center ${isAllotValue
                      ? "bg-green-50 text-green-700 border border-green-200"
                      : "bg-amber-50 text-amber-700 border border-amber-200"
                    }`}
                >
                  {isAllotValue ? "Allotted" : "Not Allotted"}
                </span>
              </div>
            </div>
          </div>
        </Modal.Body>

        {/* Modal Footer */}
        <Modal.Footer className="border-t border-gray-100 py-3.5 px-6 flex justify-end gap-2.5 bg-gray-50/60">
          <Button
            type="button"
            color="gray"
            onClick={onClose}
            disabled={submitting}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={
              submitting ||
              loadingTransportTypes ||
              loadingVehicles ||
              loadingDrivers
            }
            className="bg-amber-500 hover:bg-amber-600 text-white font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            {submitting ? (
              <>
                <Spinner size="sm" color="white" className="mr-1.5" />
                Saving...
              </>
            ) : (
              <>
                <HiOutlineClipboardCheck className="text-base mr-1" />
                {isPreviouslyAllotted ? "Update Allotment" : "Save Allotment"}
              </>
            )}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default AllotmentModal;
