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
  const [loadingData, setLoadingData] = useState(false);
  const [transportTypes, setTransportTypes] = useState([]);
  const [availableVehicles, setAvailableVehicles] = useState([]);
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
      is_allot: true,
    },
  });

  const selectedTransportType = watch("transport_type");
  const selectedTransportId = watch("transport_id");
  const isAllotValue = watch("is_allot");

  // Fetch available transports, transport type categories, and any existing allotment for this booking
  useEffect(() => {
    if (!isOpen || !booking?.id) return;

    let isMounted = true;
    setLoadingData(true);

    const loadAllotmentData = async () => {
      try {
        // 1. Fetch categories, available transports, and existing assignment in parallel
        const [catRes, availRes, existingRes] = await Promise.allSettled([
          nodeApi.get("/category/by-short-name"),
          nodeApi.get("/booking-assign/available-transports"),
          nodeApi.get(`/booking-assign/by-booking/${booking.id}`),
        ]);

        if (!isMounted) return;

        // Parse available vehicles from GET /api/booking-assign/available-transports
        const vehiclesList =
          availRes.status === "fulfilled" &&
            Array.isArray(availRes.value?.data?.data)
            ? availRes.value.data.data
            : [];

        // Parse Transport_Type categories + any distinct transport_type on vehicles
        const groups =
          catRes.status === "fulfilled" ? catRes.value?.data?.data || {} : {};
        const rawTransports =
          groups.Transport_Type || groups.transport_type || [];

        const transportLabelSet = new Map();
        if (Array.isArray(rawTransports)) {
          rawTransports.forEach((c) => {
            const label = (c.category_name || c.short_name || "").trim();
            if (label && !transportLabelSet.has(label.toLowerCase())) {
              transportLabelSet.set(label.toLowerCase(), {
                id: c.id,
                value: label,
                label,
              });
            }
          });
        }
        vehiclesList.forEach((v) => {
          const label = (v.transport_type || "").trim();
          if (label && !transportLabelSet.has(label.toLowerCase())) {
            transportLabelSet.set(label.toLowerCase(), {
              id: label,
              value: label,
              label,
            });
          }
        });

        const parsedTransports = Array.from(transportLabelSet.values());

        // Parse existing assignment from GET /api/booking-assign/by-booking/:booking_id
        let existing = null;
        if (
          existingRes.status === "fulfilled" &&
          existingRes.value?.data?.success &&
          existingRes.value?.data?.data
        ) {
          existing = existingRes.value.data.data;
        } else if (existingAllotment && existingAllotment.transport_id) {
          existing = existingAllotment;
        }

        setTransportTypes(parsedTransports);
        setAvailableVehicles(vehiclesList);
        setSavedAssignment(existing);

        // Pre-fill form if existing allotment exists, otherwise reset clean
        if (existing) {
          const assignedVehicle = vehiclesList.find(
            (v) => String(v.transport_id) === String(existing.transport_id)
          );

          // Resolve Transport Type label matching our dropdown options
          const candidateTransNames = [
            existing.transport_type,
            assignedVehicle?.transport_type,
          ].filter(Boolean);

          let matchedTransportValue = "";
          for (const candidate of candidateTransNames) {
            const found = parsedTransports.find(
              (t) => t.value.toLowerCase() === String(candidate).trim().toLowerCase()
            );
            if (found) {
              matchedTransportValue = found.value;
              break;
            }
          }
          // If saved transport_type wasn't in Transport_Type categories (e.g. "Sedan"), fall back to vehicle's transport_type or keep raw value in list
          if (!matchedTransportValue && existing.transport_type) {
            const fallbackVal = String(existing.transport_type).trim();
            if (fallbackVal) {
              setTransportTypes((prev) => [
                ...prev,
                { id: fallbackVal, value: fallbackVal, label: fallbackVal },
              ]);
              matchedTransportValue = fallbackVal;
            }
          }

          reset({
            transport_type: matchedTransportValue || "",
            transport_id: existing.transport_id
              ? String(existing.transport_id)
              : "",
            is_allot:
              existing.status !== undefined
                ? Number(existing.status) === 1
                : true,
          });
        } else {
          reset({
            transport_type: "",
            transport_id: "",
            is_allot: true,
          });
        }
      } catch (err) {
        console.error("Error loading allotment modal data:", err);
      } finally {
        if (isMounted) setLoadingData(false);
      }
    };

    loadAllotmentData();

    return () => {
      isMounted = false;
    };
  }, [isOpen, booking, existingAllotment, reset]);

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

  const formatVehicleOptionLabel = (v) => {
    const parts = [];
    if (v.vehicle_type) parts.push(v.vehicle_type);
    if (v.vehicle_no) parts.push(v.vehicle_no);
    else parts.push(`Vehicle #${v.transport_id}`);
    const base = parts.join(" — ");
    return v.no_of_seat ? `${base} (${v.no_of_seat} Seats)` : base;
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
                  : "Assign transport type, vehicle, and allotment status"}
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

          {/* 3 Allotment Form Fields */}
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
                  {loadingData && <Spinner size="xs" color="warning" />}
                </div>
                <span className="text-[10px] text-gray-400 font-medium">
                  (Fetched from backend)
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
                  {loadingData
                    ? "Loading transport types..."
                    : "Choose Transport"}
                </option>
                {transportTypes.map((type) => (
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

            {/* 2. Vehicle Type / Available Vehicle */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Label
                    htmlFor="allot_vehicle_type"
                    value="Vehicle Type"
                    className="font-semibold text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
                  {loadingData && <Spinner size="xs" color="warning" />}
                </div>
                <span className="text-[10px] text-gray-400 font-medium">
                  ({vehicleOptions.length} available)
                </span>
              </div>
              <Select
                id="allot_vehicle_type"
                {...register("transport_id", {
                  required: "Please choose a vehicle",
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
                      const matched = transportTypes.find(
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
                  {loadingData
                    ? "Loading available vehicles..."
                    : vehicleOptions.length === 0
                      ? "No available vehicles found"
                      : "Choose Type"}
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

            {/* 3. Is Allot */}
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
            disabled={submitting || loadingData}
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
