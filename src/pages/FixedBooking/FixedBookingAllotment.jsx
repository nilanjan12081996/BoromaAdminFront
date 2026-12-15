import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Button, Label, Select, Spinner, TextInput } from "flowbite-react";
import { toast } from "react-toastify";
import {
  HiCheckCircle,
  HiOutlineCalendar,
  HiOutlineClipboardCheck,
  HiOutlineClock,
  HiOutlineOfficeBuilding,
} from "react-icons/hi";
import { MdArrowBack, MdAirlineSeatReclineExtra, MdDirectionsCar } from "react-icons/md";
import { RiSteering2Fill } from "react-icons/ri";
import nodeApi from "../../store/nodeApi";
import {
  buildTransportTypeOptions,
  extractVehicleMeta,
  fetchFixedBookingAvailability,
  fetchFixedBookingDropdownData,
  filterVehiclesByTransportType,
  formatDateDisplay,
  formatDriverOptionLabel,
  formatTime12h,
  formatVehicleOptionLabel,
  getTodayDateStr,
  toDateInputValue,
  toTimeInputValue,
} from "./fixedBookingHelpers";

const FixedBookingAllotment = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const reserveId = Number(id);

  const [record, setRecord] = useState(location.state?.fixedBooking || null);
  const [loadingPage, setLoadingPage] = useState(true);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [rawCategories, setRawCategories] = useState([]);
  const [availableVehicles, setAvailableVehicles] = useState([]);
  const [availableDrivers, setAvailableDrivers] = useState([]);

  const [transportType, setTransportType] = useState("");
  const [transportId, setTransportId] = useState("");
  const [driverId, setDriverId] = useState("");
  const [openingTime, setOpeningTime] = useState("");
  const [closeTime, setCloseTime] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isAllot, setIsAllot] = useState(true);
  const [initialLoaded, setInitialLoaded] = useState(false);

  const loadData = useCallback(async () => {
    if (!reserveId) {
      setLoadingPage(false);
      return;
    }

    setLoadingPage(true);
    setLoadingOptions(true);
    try {
      const recRes = await nodeApi.get(`/company-reserve-cars/get/${reserveId}`);
      const fetched = recRes?.data?.data || location.state?.fixedBooking || null;
      setRecord(fetched);

      const fetchedStart = toDateInputValue(fetched?.start_date);
      const fetchedEnd = toDateInputValue(fetched?.end_date);

      if (fetched) {
        const vehId = fetched.transport_id ?? fetched.vehicle?.id ?? "";
        const drvId = fetched.driver_id ?? fetched.driver?.id ?? "";
        const { transportType: vehTransType } = extractVehicleMeta(fetched.vehicle);

        setTransportId(vehId ? String(vehId) : "");
        setDriverId(drvId ? String(drvId) : "");
        setTransportType(vehTransType && vehTransType !== "—" ? vehTransType : "");
        setOpeningTime(
          toTimeInputValue(fetched.opening_time || fetched.openning_time)
        );
        setCloseTime(toTimeInputValue(fetched.close_time));
        setStartDate(fetchedStart);
        setEndDate(fetchedEnd);
        setIsAllot(Number(fetched.status) !== 0);
      }

      const dropdowns = await fetchFixedBookingDropdownData(nodeApi, {
        excludeId: reserveId,
        startDate: fetchedStart,
        endDate: fetchedEnd,
      });

      setRawCategories(dropdowns.rawCategories);
      setAvailableVehicles(dropdowns.availableVehicles);
      setAvailableDrivers(dropdowns.availableDrivers);
      setInitialLoaded(true);
    } catch (err) {
      console.error("Error loading fixed booking allotment:", err);
      toast.error("Failed to load fixed booking allotment details.");
    } finally {
      setLoadingPage(false);
      setLoadingOptions(false);
    }
  }, [reserveId, location.state?.fixedBooking]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Refresh available vehicles & drivers whenever dates change after initial load
  useEffect(() => {
    if (!initialLoaded || !reserveId) return;
    if (startDate && endDate && endDate < startDate) return;

    let isMounted = true;
    setLoadingOptions(true);
    fetchFixedBookingAvailability(nodeApi, {
      excludeId: reserveId,
      startDate,
      endDate,
    })
      .then((data) => {
        if (!isMounted) return;
        setAvailableVehicles(data.availableVehicles);
        setAvailableDrivers(data.availableDrivers);
      })
      .catch((err) => {
        console.error("Error refreshing allotment availability:", err);
      })
      .finally(() => {
        if (isMounted) setLoadingOptions(false);
      });

    return () => {
      isMounted = false;
    };
  }, [initialLoaded, reserveId, startDate, endDate]);

  const mergedVehicles = useMemo(() => {
    const list = [...availableVehicles];
    const currentId = record?.transport_id ?? record?.vehicle?.id;
    if (
      currentId &&
      !list.some((v) => String(v.transport_id ?? v.id) === String(currentId))
    ) {
      const veh = record.vehicle || {};
      list.unshift({
        id: currentId,
        transport_id: currentId,
        vehicle_no: veh.vehicle_no || record.vehicle_no || `Vehicle #${currentId}`,
        no_of_seat: veh.no_of_seat || record.no_of_seat || null,
        categories: veh.categories || [],
      });
    }
    return list;
  }, [availableVehicles, record]);

  const mergedDrivers = useMemo(() => {
    const list = [...availableDrivers];
    const currentId = record?.driver_id ?? record?.driver?.id;
    if (currentId && !list.some((d) => String(d.id) === String(currentId))) {
      const drv = record.driver || {};
      list.unshift({
        id: currentId,
        driver_name: drv.driver_name || record.driver_name || `Driver #${currentId}`,
        driver_phone: drv.driver_phone || record.driver_phone || "",
      });
    }
    return list;
  }, [availableDrivers, record]);

  const transportTypeOptions = useMemo(
    () => buildTransportTypeOptions(rawCategories, mergedVehicles),
    [rawCategories, mergedVehicles]
  );

  useEffect(() => {
    if (!transportType || transportTypeOptions.length === 0) return;
    const matched = transportTypeOptions.find(
      (t) => t.value.toLowerCase() === transportType.trim().toLowerCase()
    );
    if (matched && matched.value !== transportType) {
      setTransportType(matched.value);
    }
  }, [transportType, transportTypeOptions]);

  const { options: filteredVehicles, usingFallback } = useMemo(() => {
    const res = filterVehiclesByTransportType(mergedVehicles, transportType);
    const currentId = transportId || record?.transport_id || record?.vehicle?.id;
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
  }, [mergedVehicles, transportType, transportId, record]);

  const handleSaveAllotment = async (e) => {
    e.preventDefault();
    if (!reserveId) return;

    if (!transportId) {
      toast.error("Please select a Vehicle Number.");
      return;
    }
    if (!driverId) {
      toast.warning("Please select a Driver for this fixed booking.");
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      toast.error("End date cannot be earlier than start date.");
      return;
    }
    if (isAllot && endDate && endDate < getTodayDateStr()) {
      toast.error("End date cannot be in the past for an active fixed booking.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        transport_id: Number(transportId),
        driver_id: Number(driverId),
        opening_time: openingTime || null,
        close_time: closeTime || null,
        start_date: startDate || null,
        end_date: endDate || null,
        status: isAllot ? 1 : 0,
      };

      const res = await nodeApi.put(
        `/company-reserve-cars/update/${reserveId}`,
        payload
      );

      if (res?.data?.success) {
        toast.success(
          `Allotment saved for Fixed Booking FB-${String(reserveId).padStart(4, "0")}!`
        );
        navigate("/fixedbooking");
      } else {
        toast.error(res?.data?.message || "Failed to save fixed booking allotment.");
      }
    } catch (err) {
      console.error("Save fixed booking allotment error:", err);
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to save fixed booking allotment."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingPage) {
    return (
      <div className="wrapper_area my-0 mx-auto p-10 rounded-xl bg-white shadow-sm border border-gray-100 flex flex-col items-center justify-center gap-3 min-h-[320px]">
        <Spinner size="lg" color="warning" />
        <p className="text-sm font-medium text-gray-500">
          Loading fixed booking allotment details...
        </p>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="wrapper_area my-0 mx-auto p-8 rounded-xl bg-white shadow-sm border border-gray-100 text-center space-y-4">
        <p className="text-base font-semibold text-gray-700">
          Fixed booking not found.
        </p>
        <Button
          color="gray"
          onClick={() => navigate("/fixedbooking")}
          className="mx-auto cursor-pointer"
        >
          <MdArrowBack className="mr-1.5 text-base" />
          Back to Fixed Bookings
        </Button>
      </div>
    );
  }

  const companyName = record.company?.company_name || record.company_name || "—";
  const currentVehicleNo = record.vehicle?.vehicle_no || record.vehicle_no || "—";
  const currentSeats = record.vehicle?.no_of_seat || record.no_of_seat || null;
  const { vehicleType: currentVehicleType } = extractVehicleMeta(record.vehicle);
  const isAlreadyAllotted = Boolean(record.driver_id && Number(record.status) === 1);

  return (
    <div className="wrapper_area my-0 mx-auto p-6 rounded-xl bg-white shadow-sm border border-gray-100 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-amber-50 flex items-center justify-center text-amber-600 shrink-0 border border-amber-200">
            <HiOutlineClipboardCheck className="text-2xl" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-2xl font-bold text-gray-800 leading-tight">
                Fixed Booking Allotment
              </h2>
              <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                FB-{String(record.id).padStart(4, "0")}
              </span>
              {isAlreadyAllotted ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200">
                  <HiCheckCircle className="text-sm" />
                  Allotted
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                  <HiOutlineClock className="text-sm" />
                  Pending Driver / Inactive
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Assign or update the reserved vehicle, dedicated driver, and shift timings for this company fixed booking.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate("/fixedbooking")}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-700 transition cursor-pointer shrink-0"
        >
          <MdArrowBack className="text-base" />
          Back to Fixed Bookings
        </button>
      </div>

      {/* Summary Card */}
      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-3">
          Fixed Booking Summary
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
              <HiOutlineOfficeBuilding className="text-xs text-[#536EFF]" />
              Company
            </span>
            <span className="text-sm font-bold text-gray-800 block mt-0.5 capitalize truncate">
              {companyName}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
              <MdDirectionsCar className="text-xs text-[#bf0300]" />
              Current Vehicle
            </span>
            <span className="text-sm font-mono font-bold text-gray-800 block mt-0.5 uppercase">
              {currentVehicleNo}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
              <MdAirlineSeatReclineExtra className="text-xs text-[#536EFF]" />
              Category / Seats
            </span>
            <span className="text-sm font-semibold text-gray-800 block mt-0.5">
              {currentVehicleType}
              {currentSeats ? ` • ${currentSeats} Seats` : ""}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
              <HiOutlineClock className="text-xs text-emerald-600" />
              Shift Timings
            </span>
            <span className="text-sm font-semibold text-gray-800 block mt-0.5">
              {formatTime12h(record.opening_time || record.openning_time)} –{" "}
              {formatTime12h(record.close_time)}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
              <HiOutlineCalendar className="text-xs text-purple-600" />
              Contract Period
            </span>
            <span className="text-sm font-semibold text-gray-800 block mt-0.5">
              {record.start_date ? formatDateDisplay(record.start_date) : "Immediate"} –{" "}
              {record.end_date ? formatDateDisplay(record.end_date) : "Ongoing"}
            </span>
          </div>
        </div>
      </div>

      {/* Allotment Form */}
      <form onSubmit={handleSaveAllotment} className="space-y-5">
        <div className="p-5 rounded-xl border border-gray-200 bg-gray-50/50 space-y-5">
          <h3 className="text-base font-bold text-gray-800 flex items-center gap-2 pb-2.5 border-b border-gray-200/80">
            <MdDirectionsCar className="text-amber-600 text-lg" />
            Vehicle, Driver &amp; Schedule Allotment
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            {/* Transport Type */}
            <div className="md:col-span-3">
              <div className="mb-1.5 flex items-center justify-between">
                <Label
                  htmlFor="fba_transport_type"
                  value="Transport Type"
                  className="font-semibold text-gray-700 text-xs"
                />
                <span className="text-[10px] text-gray-400">
                  ({transportTypeOptions.length})
                </span>
              </div>
              <Select
                id="fba_transport_type"
                value={transportType}
                onChange={(e) => setTransportType(e.target.value)}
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
            <div className="md:col-span-5">
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <Label
                    htmlFor="fba_vehicle_no"
                    value="Vehicle Number"
                    className="font-semibold text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
                  {loadingOptions && <Spinner size="xs" color="warning" />}
                </div>
                <span className="text-[10px] text-gray-400">
                  ({filteredVehicles.length} available)
                </span>
              </div>
              <Select
                id="fba_vehicle_no"
                value={transportId}
                onChange={(e) => setTransportId(e.target.value)}
              >
                <option value="">
                  {loadingOptions ? "Loading vehicles..." : "Choose Vehicle Number"}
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
              {usingFallback && transportType && (
                <p className="text-[11px] text-amber-600 mt-1">
                  Showing all available vehicles (none tagged specifically as {transportType}).
                </p>
              )}
            </div>

            {/* Driver Dropdown */}
            <div className="md:col-span-4">
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <RiSteering2Fill className="text-emerald-600 text-xs" />
                  <Label
                    htmlFor="fba_driver"
                    value="Select Driver"
                    className="font-semibold text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
                </div>
                <span className="text-[10px] text-gray-400">
                  ({mergedDrivers.length} available)
                </span>
              </div>
              <Select
                id="fba_driver"
                value={driverId}
                onChange={(e) => setDriverId(e.target.value)}
              >
                <option value="">
                  {loadingOptions ? "Loading drivers..." : "Choose Driver"}
                </option>
                {mergedDrivers.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {formatDriverOptionLabel(d)}
                  </option>
                ))}
              </Select>
            </div>

            {/* Opening Time */}
            <div className="md:col-span-3">
              <div className="mb-1.5 flex items-center gap-1">
                <HiOutlineClock className="text-emerald-600 text-xs" />
                <Label
                  htmlFor="fba_opening_time"
                  value="Opening Time"
                  className="font-semibold text-gray-700 text-xs"
                />
              </div>
              <TextInput
                id="fba_opening_time"
                type="time"
                value={openingTime}
                onChange={(e) => setOpeningTime(e.target.value)}
              />
            </div>

            {/* Close Time */}
            <div className="md:col-span-3">
              <div className="mb-1.5 flex items-center gap-1">
                <HiOutlineClock className="text-[#bf0300] text-xs" />
                <Label
                  htmlFor="fba_close_time"
                  value="Close Time"
                  className="font-semibold text-gray-700 text-xs"
                />
              </div>
              <TextInput
                id="fba_close_time"
                type="time"
                value={closeTime}
                onChange={(e) => setCloseTime(e.target.value)}
              />
            </div>

            {/* Start Date */}
            <div className="md:col-span-3">
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <HiOutlineCalendar className="text-[#536EFF] text-xs" />
                  <Label
                    htmlFor="fba_start_date"
                    value="Start Date"
                    className="font-semibold text-gray-700 text-xs"
                  />
                </div>
                {startDate && (
                  <button
                    type="button"
                    onClick={() => setStartDate("")}
                    className="text-[10px] text-gray-400 hover:text-gray-700 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <TextInput
                id="fba_start_date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            {/* End Date */}
            <div className="md:col-span-3">
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <HiOutlineCalendar className="text-purple-600 text-xs" />
                  <Label
                    htmlFor="fba_end_date"
                    value="End Date (Optional)"
                    className="font-semibold text-gray-700 text-xs"
                  />
                </div>
                {endDate && (
                  <button
                    type="button"
                    onClick={() => setEndDate("")}
                    className="text-[10px] text-gray-400 hover:text-gray-700 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <TextInput
                id="fba_end_date"
                type="date"
                min={
                  startDate && isAllot
                    ? startDate > getTodayDateStr()
                      ? startDate
                      : getTodayDateStr()
                    : startDate || (isAllot ? getTodayDateStr() : undefined)
                }
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Is Allot / Active Toggle */}
        <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/70 flex items-center justify-between gap-4">
          <div>
            <Label
              htmlFor="fba_is_allot"
              value="Reserve &amp; Allot Vehicle + Driver"
              className="font-semibold text-gray-800 text-sm block"
            />
            <p className="text-xs text-gray-500 mt-0.5">
              When active, this car and driver are reserved for fixed booking and excluded from on-demand bookings.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              id="fba_is_allot"
              type="button"
              role="switch"
              aria-checked={Boolean(isAllot)}
              onClick={() => setIsAllot((prev) => !prev)}
              className={`w-12 h-6 flex items-center rounded-full p-0.5 cursor-pointer transition-colors duration-300 ${
                isAllot ? "bg-green-500" : "bg-gray-300 hover:bg-gray-400"
              }`}
            >
              <span
                className={`bg-white w-5 h-5 rounded-full shadow-md transform transition-transform duration-300 ${
                  isAllot ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>
            <span
              className={`text-xs font-semibold px-2.5 py-0.5 rounded-full min-w-[92px] text-center ${
                isAllot
                  ? "bg-green-50 text-green-700 border border-green-200"
                  : "bg-amber-50 text-amber-700 border border-amber-200"
              }`}
            >
              {isAllot ? "Allotted" : "Inactive"}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-3">
          <Button
            type="button"
            color="gray"
            onClick={() => navigate("/fixedbooking")}
            disabled={submitting}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={submitting || loadingOptions}
            className="bg-amber-500 hover:bg-amber-600 text-white font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            {submitting ? (
              <>
                <Spinner size="sm" color="white" className="mr-1.5" />
                Saving Allotment...
              </>
            ) : (
              <>
                <HiOutlineClipboardCheck className="text-base mr-1" />
                {isAlreadyAllotted ? "Update Allotment" : "Save Allotment"}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default FixedBookingAllotment;
