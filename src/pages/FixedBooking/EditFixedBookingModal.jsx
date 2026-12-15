import { useEffect, useMemo, useState } from "react";
import { Button, Label, Modal, Select, Spinner, TextInput } from "flowbite-react";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { toast } from "react-toastify";
import { BiSolidMessageSquareEdit } from "react-icons/bi";
import {
  HiOutlineCalendar,
  HiOutlineClock,
  HiOutlineOfficeBuilding,
} from "react-icons/hi";
import { MdDirectionsCar } from "react-icons/md";
import { RiSteering2Fill } from "react-icons/ri";
import nodeApi from "../../store/nodeApi";
import { updateFixedBooking } from "../../Reducer/FixedBookingSlice";
import {
  buildTransportTypeOptions,
  extractVehicleMeta,
  fetchFixedBookingAvailability,
  fetchFixedBookingDropdownData,
  filterVehiclesByTransportType,
  formatDriverOptionLabel,
  formatVehicleOptionLabel,
  getTodayDateStr,
  toDateInputValue,
  toTimeInputValue,
} from "./fixedBookingHelpers";

const EditFixedBookingModal = ({
  isOpen,
  onClose,
  fixedBooking,
  onUpdated,
}) => {
  const dispatch = useDispatch();

  const [submitting, setSubmitting] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [companies, setCompanies] = useState([]);
  const [rawCategories, setRawCategories] = useState([]);
  const [availableVehicles, setAvailableVehicles] = useState([]);
  const [availableDrivers, setAvailableDrivers] = useState([]);
  const [transportTypeFilter, setTransportTypeFilter] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      company_id: "",
      transport_id: "",
      driver_id: "",
      opening_time: "",
      close_time: "",
      start_date: "",
      end_date: "",
      status: "1",
    },
  });

  const selectedTransportId = watch("transport_id");
  const selectedCompanyId = watch("company_id");
  const selectedDriverId = watch("driver_id");
  const selectedStatus = watch("status");
  const watchedStartDate = watch("start_date");
  const watchedEndDate = watch("end_date");
  const todayStr = getTodayDateStr();

  useEffect(() => {
    if (!isOpen || !fixedBooking?.id) return;

    let isMounted = true;
    setLoadingOptions(true);

    const { transportType: prevTransportType } = extractVehicleMeta(
      fixedBooking.vehicle
    );
    setTransportTypeFilter(
      prevTransportType && prevTransportType !== "—" ? prevTransportType : ""
    );

    const currentCompanyId =
      fixedBooking.company_id ?? fixedBooking.company?.id ?? null;

    fetchFixedBookingDropdownData(nodeApi, {
      excludeId: fixedBooking.id,
      startDate: toDateInputValue(fixedBooking.start_date),
      endDate: toDateInputValue(fixedBooking.end_date),
      includeInactiveCompanies: true,
      currentCompanyId,
    })
      .then((data) => {
        if (!isMounted) return;
        setCompanies(data.companies);
        setRawCategories(data.rawCategories);
        setAvailableVehicles(data.availableVehicles);
        setAvailableDrivers(data.availableDrivers);
      })
      .catch((err) => {
        console.error("Error loading edit fixed booking options:", err);
      })
      .finally(() => {
        if (isMounted) setLoadingOptions(false);
      });

    return () => {
      isMounted = false;
    };
  }, [
    isOpen,
    fixedBooking?.id,
    fixedBooking?.company_id,
    fixedBooking?.company?.id,
    fixedBooking?.vehicle,
    fixedBooking?.start_date,
    fixedBooking?.end_date,
  ]);

  // Re-fetch date-filtered vehicle & driver availability when dates are adjusted
  useEffect(() => {
    if (!isOpen || !fixedBooking?.id) return;
    if (watchedStartDate && watchedEndDate && watchedEndDate < watchedStartDate) {
      return;
    }

    let isMounted = true;
    setLoadingOptions(true);

    fetchFixedBookingAvailability(nodeApi, {
      excludeId: fixedBooking.id,
      startDate: watchedStartDate || "",
      endDate: watchedEndDate || "",
    })
      .then((data) => {
        if (!isMounted) return;
        setAvailableVehicles(data.availableVehicles);
        setAvailableDrivers(data.availableDrivers);
      })
      .catch((err) => {
        console.error("Error refreshing edit fixed booking availability:", err);
      })
      .finally(() => {
        if (isMounted) setLoadingOptions(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, fixedBooking?.id, watchedStartDate, watchedEndDate]);

  useEffect(() => {
    if (!isOpen || !fixedBooking) return;

    const currentCompanyId =
      fixedBooking.company_id ?? fixedBooking.company?.id ?? "";
    const currentTransportId =
      fixedBooking.transport_id ?? fixedBooking.vehicle?.id ?? "";
    const currentDriverId =
      fixedBooking.driver_id ?? fixedBooking.driver?.id ?? "";
    const openVal = toTimeInputValue(
      fixedBooking.opening_time || fixedBooking.openning_time
    );
    const closeVal = toTimeInputValue(fixedBooking.close_time);

    reset({
      company_id: currentCompanyId ? String(currentCompanyId) : "",
      transport_id: currentTransportId ? String(currentTransportId) : "",
      driver_id: currentDriverId ? String(currentDriverId) : "",
      opening_time: openVal,
      close_time: closeVal,
      start_date: toDateInputValue(fixedBooking.start_date),
      end_date: toDateInputValue(fixedBooking.end_date),
      status:
        fixedBooking.status !== undefined
          ? String(Number(fixedBooking.status) ? 1 : 0)
          : "1",
    });
  }, [isOpen, fixedBooking, reset]);

  // Ensure current company stays in options even while loading or if inactive
  const mergedCompanies = useMemo(() => {
    const list = [...companies];
    const currentId = fixedBooking?.company_id ?? fixedBooking?.company?.id;
    if (
      currentId &&
      !list.some((c) => String(c.id) === String(currentId))
    ) {
      const comp = fixedBooking.company || {};
      list.unshift({
        id: currentId,
        company_name:
          comp.company_name || fixedBooking.company_name || `Company #${currentId}`,
        status: comp.status ?? 1,
      });
    }
    return list;
  }, [companies, fixedBooking]);

  // Ensure current vehicle stays in options even if currently inactive or filtered
  const mergedVehicles = useMemo(() => {
    const list = [...availableVehicles];
    const currentId = fixedBooking?.transport_id ?? fixedBooking?.vehicle?.id;
    if (
      currentId &&
      !list.some((v) => String(v.transport_id ?? v.id) === String(currentId))
    ) {
      const veh = fixedBooking.vehicle || {};
      list.unshift({
        id: currentId,
        transport_id: currentId,
        vehicle_no: veh.vehicle_no || fixedBooking.vehicle_no || `Vehicle #${currentId}`,
        no_of_seat: veh.no_of_seat || fixedBooking.no_of_seat || null,
        categories: veh.categories || [],
      });
    }
    return list;
  }, [availableVehicles, fixedBooking]);

  const mergedDrivers = useMemo(() => {
    const list = [...availableDrivers];
    const currentId = fixedBooking?.driver_id ?? fixedBooking?.driver?.id;
    if (currentId && !list.some((d) => String(d.id) === String(currentId))) {
      const drv = fixedBooking.driver || {};
      list.unshift({
        id: currentId,
        driver_name:
          drv.driver_name || fixedBooking.driver_name || `Driver #${currentId}`,
        driver_phone: drv.driver_phone || fixedBooking.driver_phone || "",
      });
    }
    return list;
  }, [availableDrivers, fixedBooking]);

  const transportTypeOptions = useMemo(
    () => buildTransportTypeOptions(rawCategories, mergedVehicles),
    [rawCategories, mergedVehicles]
  );

  // Keep transportTypeFilter matched to exact option value casing
  useEffect(() => {
    if (!transportTypeFilter || transportTypeOptions.length === 0) return;
    const matched = transportTypeOptions.find(
      (t) => t.value.toLowerCase() === transportTypeFilter.trim().toLowerCase()
    );
    if (matched && matched.value !== transportTypeFilter) {
      setTransportTypeFilter(matched.value);
    }
  }, [transportTypeFilter, transportTypeOptions]);

  const { options: filteredVehicles, usingFallback } = useMemo(() => {
    const res = filterVehiclesByTransportType(mergedVehicles, transportTypeFilter);
    const currentId = selectedTransportId || fixedBooking?.transport_id || fixedBooking?.vehicle?.id;
    if (
      currentId &&
      !res.options.some((v) => String(v.transport_id ?? v.id) === String(currentId))
    ) {
      const currentVeh = mergedVehicles.find(
        (v) => String(v.transport_id ?? v.id) === String(currentId)
      );
      if (currentVeh) {
        return { ...res, options: [currentVeh, ...res.options] };
      }
    }
    return res;
  }, [mergedVehicles, transportTypeFilter, selectedTransportId, fixedBooking]);

  const onSubmit = async (data) => {
    if (!fixedBooking?.id) return;

    const startVal = data.start_date || null;
    const endVal = data.end_date || null;
    const statusNum = parseInt(data.status, 10);

    if (startVal && endVal && endVal < startVal) {
      toast.error("End date cannot be earlier than start date.");
      return;
    }
    if (statusNum === 1 && endVal && endVal < getTodayDateStr()) {
      toast.error("End date cannot be in the past for an active fixed booking.");
      return;
    }

    setSubmitting(true);

    const payload = {
      id: fixedBooking.id,
      company_id: Number(data.company_id),
      transport_id: Number(data.transport_id),
      driver_id: data.driver_id ? Number(data.driver_id) : null,
      opening_time: data.opening_time || null,
      close_time: data.close_time || null,
      start_date: startVal,
      end_date: endVal,
      status: statusNum,
    };

    try {
      const res = await dispatch(updateFixedBooking(payload));
      if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
        toast.success(
          `Fixed Booking ${fixedBooking.fixed_booking_code || `#${fixedBooking.id}`} updated successfully!`
        );
        onClose();
        if (onUpdated) onUpdated(res.payload.data);
      } else {
        const errorMsg =
          res?.payload?.message ||
          res?.payload?.error ||
          "Failed to update fixed booking.";
        toast.error(errorMsg);
      }
    } catch (err) {
      console.error("Update fixed booking error:", err);
      toast.error("An unexpected error occurred while updating fixed booking.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal show={isOpen} size="xl" onClose={onClose}>
      <form onSubmit={handleSubmit(onSubmit)}>
        <Modal.Header className="border-b border-gray-100 py-3.5 px-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-[#536EFF] shrink-0 border border-blue-100">
              <BiSolidMessageSquareEdit className="text-2xl" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-gray-800 leading-tight block">
                  Edit Fixed Booking
                </span>
                {fixedBooking?.id && (
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-indigo-50 text-[#536EFF] border border-indigo-200">
                    {fixedBooking.fixed_booking_code || `FB-${fixedBooking.id}`}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 font-normal">
                Update company, reserved vehicle, assigned driver, and shift timings
              </p>
            </div>
          </div>
        </Modal.Header>

        <Modal.Body className="p-6 max-h-[75vh] overflow-y-auto space-y-5">
          {/* SECTION 1: COMPANY & TIMINGS */}
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-gray-100">
              <span className="w-2 h-2 rounded-full bg-[#bf0300]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                1. Company &amp; Shift Timings
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Company Selection */}
              <div className="md:col-span-2">
                <div className="mb-1 flex items-center gap-1.5">
                  <HiOutlineOfficeBuilding className="text-[#bf0300] text-sm" />
                  <Label
                    htmlFor="edit_fb_company_id"
                    value="Company"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
                  {loadingOptions && <Spinner size="xs" color="purple" />}
                </div>
                <Select
                  id="edit_fb_company_id"
                  {...register("company_id", {
                    required: "Please select a company",
                  })}
                  value={selectedCompanyId || ""}
                  onChange={(e) =>
                    setValue("company_id", e.target.value, { shouldValidate: true })
                  }
                  color={errors.company_id ? "failure" : "gray"}
                >
                  <option value="">
                    {loadingOptions && mergedCompanies.length === 0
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

              {/* Opening Time */}
              <div>
                <div className="mb-1 flex items-center gap-1.5">
                  <HiOutlineClock className="text-emerald-600 text-sm" />
                  <Label
                    htmlFor="edit_fb_opening_time"
                    value="Opening Time"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
                </div>
                <TextInput
                  id="edit_fb_opening_time"
                  type="time"
                  {...register("opening_time", {
                    required: "Opening time is required",
                  })}
                  color={errors.opening_time ? "failure" : "gray"}
                />
                {errors.opening_time && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.opening_time.message}
                  </p>
                )}
              </div>

              {/* Close Time */}
              <div>
                <div className="mb-1 flex items-center gap-1.5">
                  <HiOutlineClock className="text-[#bf0300] text-sm" />
                  <Label
                    htmlFor="edit_fb_close_time"
                    value="Close Time"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
                </div>
                <TextInput
                  id="edit_fb_close_time"
                  type="time"
                  {...register("close_time", {
                    required: "Close time is required",
                  })}
                  color={errors.close_time ? "failure" : "gray"}
                />
                {errors.close_time && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.close_time.message}
                  </p>
                )}
              </div>

              {/* Start Date */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <HiOutlineCalendar className="text-[#536EFF] text-sm" />
                    <Label
                      htmlFor="edit_fb_start_date"
                      value="Start Date"
                      className="font-medium text-gray-700 text-xs"
                    />
                  </div>
                  {watchedStartDate && (
                    <button
                      type="button"
                      onClick={() => setValue("start_date", "")}
                      className="text-[10px] text-gray-400 hover:text-gray-700 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <TextInput
                  id="edit_fb_start_date"
                  type="date"
                  value={watchedStartDate || ""}
                  onChange={(e) => setValue("start_date", e.target.value)}
                />
              </div>

              {/* End Date */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <HiOutlineCalendar className="text-purple-600 text-sm" />
                    <Label
                      htmlFor="edit_fb_end_date"
                      value="End Date (Optional)"
                      className="font-medium text-gray-700 text-xs"
                    />
                  </div>
                  {watchedEndDate && (
                    <button
                      type="button"
                      onClick={() => setValue("end_date", "")}
                      className="text-[10px] text-gray-400 hover:text-gray-700 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <TextInput
                  id="edit_fb_end_date"
                  type="date"
                  min={
                    watchedStartDate && Number(selectedStatus) === 1
                      ? watchedStartDate > todayStr
                        ? watchedStartDate
                        : todayStr
                      : watchedStartDate ||
                        (Number(selectedStatus) === 1 ? todayStr : undefined)
                  }
                  value={watchedEndDate || ""}
                  onChange={(e) =>
                    setValue("end_date", e.target.value, { shouldValidate: true })
                  }
                  color={errors.end_date ? "failure" : "gray"}
                />
                {errors.end_date && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.end_date.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* SECTION 2: VEHICLE & DRIVER */}
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-gray-100">
              <span className="w-2 h-2 rounded-full bg-[#536EFF]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                2. Reserved Vehicle &amp; Driver
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Transport Type Filter */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <Label
                    htmlFor="edit_fb_transport_type"
                    value="Filter by Transport Type"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-[10px] text-gray-400">Optional</span>
                </div>
                <Select
                  id="edit_fb_transport_type"
                  value={transportTypeFilter}
                  onChange={(e) => setTransportTypeFilter(e.target.value)}
                >
                  <option value="">All Transport Types</option>
                  {transportTypeOptions.map((t) => (
                    <option key={t.id} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </div>

              {/* Vehicle Number */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <MdDirectionsCar className="text-[#536EFF] text-sm" />
                    <Label
                      htmlFor="edit_fb_transport_id"
                      value="Vehicle Number"
                      className="font-medium text-gray-700 text-xs"
                    />
                    <span className="text-red-500">*</span>
                  </div>
                  <span className="text-[10px] text-gray-400 font-medium">
                    ({filteredVehicles.length} available)
                  </span>
                </div>
                <Select
                  id="edit_fb_transport_id"
                  {...register("transport_id", {
                    required: "Please select a vehicle",
                  })}
                  value={selectedTransportId || ""}
                  onChange={(e) =>
                    setValue("transport_id", e.target.value, { shouldValidate: true })
                  }
                  color={errors.transport_id ? "failure" : "gray"}
                >
                  <option value="">
                    {loadingOptions ? "Loading vehicles..." : "Choose Vehicle"}
                  </option>
                  {filteredVehicles.map((v) => {
                    const vId = String(v.transport_id ?? v.id);
                    return (
                      <option key={vId} value={vId}>
                        {formatVehicleOptionLabel(v)}
                      </option>
                    );
                  })}
                </Select>
                {usingFallback && transportTypeFilter && (
                  <p className="text-[11px] text-amber-600 mt-1">
                    Showing all available vehicles (none tagged as {transportTypeFilter}).
                  </p>
                )}
                {errors.transport_id && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.transport_id.message}
                  </p>
                )}
              </div>

              {/* Driver Dropdown */}
              <div className="md:col-span-2">
                <div className="mb-1 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <RiSteering2Fill className="text-emerald-600 text-sm" />
                    <Label
                      htmlFor="edit_fb_driver_id"
                      value="Assigned Driver"
                      className="font-medium text-gray-700 text-xs"
                    />
                  </div>
                  <span className="text-[10px] text-gray-400 font-medium">
                    ({mergedDrivers.length} available)
                  </span>
                </div>
                <Select
                  id="edit_fb_driver_id"
                  {...register("driver_id")}
                  value={selectedDriverId || ""}
                  onChange={(e) => setValue("driver_id", e.target.value)}
                >
                  <option value="">
                    {loadingOptions ? "Loading drivers..." : "No Driver Assigned"}
                  </option>
                  {mergedDrivers.map((d) => (
                    <option key={d.id} value={String(d.id)}>
                      {formatDriverOptionLabel(d)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </div>

          {/* SECTION 3: STATUS */}
          <div className="pt-2 border-t border-gray-100">
            <div className="mb-1 block">
              <Label
                htmlFor="edit_fb_status"
                value="Fixed Booking Status"
                className="font-medium text-gray-700 text-xs"
              />
            </div>
            <Select
              id="edit_fb_status"
              {...register("status")}
              value={selectedStatus ?? "1"}
              onChange={(e) => setValue("status", e.target.value)}
            >
              <option value="1">Active (Reserved)</option>
              <option value="0">Inactive</option>
            </Select>
          </div>
        </Modal.Body>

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
                <Spinner size="xs" color="white" />
                Updating...
              </span>
            ) : (
              "Update Fixed Booking"
            )}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default EditFixedBookingModal;
