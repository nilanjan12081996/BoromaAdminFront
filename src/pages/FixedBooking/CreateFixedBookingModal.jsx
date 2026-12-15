import { useEffect, useMemo, useState } from "react";
import { Button, Label, Modal, Select, Spinner, TextInput } from "flowbite-react";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { toast } from "react-toastify";
import { CgAdd } from "react-icons/cg";
import {
  HiOutlineCalendar,
  HiOutlineClock,
  HiOutlineOfficeBuilding,
} from "react-icons/hi";
import { MdDirectionsCar } from "react-icons/md";
import { RiSteering2Fill } from "react-icons/ri";
import nodeApi from "../../store/nodeApi";
import { createFixedBooking } from "../../Reducer/FixedBookingSlice";
import {
  buildTransportTypeOptions,
  fetchFixedBookingAvailability,
  fetchFixedBookingDropdownData,
  filterVehiclesByTransportType,
  formatDriverOptionLabel,
  formatVehicleOptionLabel,
  getTodayDateStr,
} from "./fixedBookingHelpers";

const CreateFixedBookingModal = ({ isOpen, onClose, onCreated }) => {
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
      opening_time: "09:00",
      close_time: "18:00",
      start_date: getTodayDateStr(),
      end_date: "",
      status: "1",
    },
  });

  const selectedTransportId = watch("transport_id");
  const watchedStartDate = watch("start_date");
  const watchedEndDate = watch("end_date");
  const watchedStatus = watch("status");
  const todayStr = getTodayDateStr();

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setLoadingOptions(true);
    setTransportTypeFilter("");

    fetchFixedBookingDropdownData(nodeApi, {
      startDate: getTodayDateStr(),
      endDate: "",
    })
      .then((data) => {
        if (!isMounted) return;
        setCompanies(data.companies);
        setRawCategories(data.rawCategories);
        setAvailableVehicles(data.availableVehicles);
        setAvailableDrivers(data.availableDrivers);
      })
      .catch((err) => {
        console.error("Error loading fixed booking options:", err);
      })
      .finally(() => {
        if (isMounted) setLoadingOptions(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  // Re-fetch available vehicles & drivers whenever start_date / end_date changes
  useEffect(() => {
    if (!isOpen) return;
    if (watchedStartDate && watchedEndDate && watchedEndDate < watchedStartDate) {
      return;
    }

    let isMounted = true;
    setLoadingOptions(true);

    fetchFixedBookingAvailability(nodeApi, {
      startDate: watchedStartDate || "",
      endDate: watchedEndDate || "",
    })
      .then((data) => {
        if (!isMounted) return;
        setAvailableVehicles(data.availableVehicles);
        setAvailableDrivers(data.availableDrivers);
      })
      .catch((err) => {
        console.error("Error refreshing date-range availability:", err);
      })
      .finally(() => {
        if (isMounted) setLoadingOptions(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, watchedStartDate, watchedEndDate]);

  const transportTypeOptions = useMemo(
    () => buildTransportTypeOptions(rawCategories, availableVehicles),
    [rawCategories, availableVehicles]
  );

  const { options: filteredVehicles, usingFallback } = useMemo(
    () => filterVehiclesByTransportType(availableVehicles, transportTypeFilter),
    [availableVehicles, transportTypeFilter]
  );

  const handleModalClose = () => {
    reset();
    setTransportTypeFilter("");
    onClose();
  };

  const onSubmit = async (data) => {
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
      const res = await dispatch(createFixedBooking(payload));
      if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
        toast.success("Fixed booking created successfully!");
        reset();
        setTransportTypeFilter("");
        onClose();
        if (onCreated) onCreated(res.payload.data);
      } else {
        const errorMsg =
          res?.payload?.message ||
          res?.payload?.error ||
          "Failed to create fixed booking.";
        toast.error(errorMsg);
      }
    } catch (err) {
      console.error("Create fixed booking error:", err);
      toast.error("An unexpected error occurred while creating fixed booking.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal show={isOpen} size="xl" onClose={handleModalClose}>
      <form onSubmit={handleSubmit(onSubmit)}>
        <Modal.Header className="border-b border-gray-100 py-3.5 px-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center text-[#bf0300] shrink-0 border border-red-100">
              <CgAdd className="text-2xl" />
            </div>
            <div>
              <span className="text-lg font-bold text-gray-800 block leading-tight">
                Create New Fixed Booking
              </span>
              <p className="text-xs text-gray-500 font-normal">
                Reserve an available vehicle and driver for a company with fixed shift timings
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
                    htmlFor="fb_company_id"
                    value="Company"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
                  {loadingOptions && <Spinner size="xs" color="purple" />}
                </div>
                <Select
                  id="fb_company_id"
                  {...register("company_id", {
                    required: "Please select a company",
                  })}
                  color={errors.company_id ? "failure" : "gray"}
                >
                  <option value="">
                    {loadingOptions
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

              {/* Opening Time */}
              <div>
                <div className="mb-1 flex items-center gap-1.5">
                  <HiOutlineClock className="text-emerald-600 text-sm" />
                  <Label
                    htmlFor="fb_opening_time"
                    value="Opening Time"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
                </div>
                <TextInput
                  id="fb_opening_time"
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
                    htmlFor="fb_close_time"
                    value="Close Time"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
                </div>
                <TextInput
                  id="fb_close_time"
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
                      htmlFor="fb_start_date"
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
                  id="fb_start_date"
                  type="date"
                  {...register("start_date")}
                />
              </div>

              {/* End Date */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <HiOutlineCalendar className="text-purple-600 text-sm" />
                    <Label
                      htmlFor="fb_end_date"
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
                  id="fb_end_date"
                  type="date"
                  min={
                    watchedStartDate && Number(watchedStatus) === 1
                      ? watchedStartDate > todayStr
                        ? watchedStartDate
                        : todayStr
                      : watchedStartDate ||
                        (Number(watchedStatus) === 1 ? todayStr : undefined)
                  }
                  {...register("end_date", {
                    validate: (val) => {
                      if (!val) return true;
                      if (watchedStartDate && val < watchedStartDate) {
                        return "End date cannot be earlier than start date";
                      }
                      if (Number(watchedStatus) === 1 && val < todayStr) {
                        return "End date cannot be in the past for an active booking";
                      }
                      return true;
                    },
                  })}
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

          {/* SECTION 2: RESERVED VEHICLE & DRIVER */}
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
                    htmlFor="fb_transport_type"
                    value="Filter by Transport Type"
                    className="font-medium text-gray-700 text-xs"
                  />
                  <span className="text-[10px] text-gray-400">Optional</span>
                </div>
                <Select
                  id="fb_transport_type"
                  value={transportTypeFilter}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setTransportTypeFilter(nextType);
                    if (selectedTransportId && nextType) {
                      const nextList = filterVehiclesByTransportType(
                        availableVehicles,
                        nextType
                      );
                      const stillValid = nextList.options.some(
                        (v) => String(v.transport_id) === String(selectedTransportId)
                      );
                      if (!stillValid) {
                        setValue("transport_id", "", { shouldValidate: false });
                      }
                    }
                  }}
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
                      htmlFor="fb_transport_id"
                      value="Available Vehicle"
                      className="font-medium text-gray-700 text-xs"
                    />
                    <span className="text-red-500">*</span>
                  </div>
                  <span className="text-[10px] text-gray-400 font-medium">
                    ({filteredVehicles.length} free)
                  </span>
                </div>
                <Select
                  id="fb_transport_id"
                  {...register("transport_id", {
                    required: "Please select a vehicle",
                  })}
                  color={errors.transport_id ? "failure" : "gray"}
                >
                  <option value="">
                    {loadingOptions
                      ? "Loading available vehicles..."
                      : filteredVehicles.length === 0
                      ? "No available vehicles (all busy in bookings)"
                      : "Choose Vehicle"}
                  </option>
                  {filteredVehicles.map((v) => (
                    <option key={v.transport_id} value={String(v.transport_id)}>
                      {formatVehicleOptionLabel(v)}
                    </option>
                  ))}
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
                      htmlFor="fb_driver_id"
                      value="Assign Driver"
                      className="font-medium text-gray-700 text-xs"
                    />
                    <span className="text-[10px] text-gray-400">
                      (Optional now — can also assign via Allotment)
                    </span>
                  </div>
                  <span className="text-[10px] text-gray-400 font-medium">
                    ({availableDrivers.length} free)
                  </span>
                </div>
                <Select id="fb_driver_id" {...register("driver_id")}>
                  <option value="">
                    {loadingOptions
                      ? "Loading available drivers..."
                      : availableDrivers.length === 0
                      ? "No available drivers (all busy in bookings)"
                      : "Select Driver (Optional)"}
                  </option>
                  {availableDrivers.map((d) => (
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
                htmlFor="fb_status"
                value="Fixed Booking Status"
                className="font-medium text-gray-700 text-xs"
              />
            </div>
            <Select id="fb_status" {...register("status")}>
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
                <Spinner size="xs" color="white" />
                Creating Fixed Booking...
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                <CgAdd className="text-lg" />
                Create Fixed Booking
              </span>
            )}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default CreateFixedBookingModal;
