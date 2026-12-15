import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Button, Label, Select, Spinner, TextInput } from "flowbite-react";
import { toast } from "react-toastify";
import {
  HiCheckCircle,
  HiOutlineBan,
  HiOutlineCalendar,
  HiOutlineClock,
  HiOutlineOfficeBuilding,
} from "react-icons/hi";
import {
  MdArrowBack,
  MdAirlineSeatReclineExtra,
  MdDelete,
  MdDirectionsCar,
  MdSwapHoriz,
} from "react-icons/md";
import { BiSolidMessageSquareEdit } from "react-icons/bi";
import { RiSteering2Fill } from "react-icons/ri";
import { AiOutlineExclamationCircle } from "react-icons/ai";
import { useDispatch } from "react-redux";
import nodeApi from "../../store/nodeApi";
import {
  createReplaceCar,
  deleteReplaceCar,
  toggleReplaceCarStatus,
  updateReplaceCar,
} from "../../Reducer/FixedBookingSlice";
import {
  buildTransportTypeOptions,
  extractTransportItems,
  extractVehicleMeta,
  filterVehiclesByTransportType,
  formatDateDisplay,
  formatTime12h,
  formatVehicleOptionLabel,
  getReplacementState,
  getTodayDateStr,
  isFixedBookingExpired,
} from "./fixedBookingHelpers";

const FixedBookingReplaceCar = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const reserveId = Number(id);

  const [record, setRecord] = useState(location.state?.fixedBooking || null);
  const [replaceHistory, setReplaceHistory] = useState([]);
  const [loadingPage, setLoadingPage] = useState(true);
  const [loadingVehicles, setLoadingVehicles] = useState(false);

  const [rawCategories, setRawCategories] = useState([]);
  const [availableVehicles, setAvailableVehicles] = useState([]);

  // Form state
  const [editingRecord, setEditingRecord] = useState(null);
  const [transportType, setTransportType] = useState("");
  const [transportId, setTransportId] = useState("");
  const [startDate, setStartDate] = useState(getTodayDateStr());
  const [endDate, setEndDate] = useState("");
  const [status, setStatus] = useState("1");
  const [submitting, setSubmitting] = useState(false);

  // Row action states
  const [togglingId, setTogglingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const loadReserveAndHistory = useCallback(async () => {
    if (!reserveId) {
      setLoadingPage(false);
      return;
    }

    setLoadingPage(true);
    try {
      const [recRes, histRes, catRes] = await Promise.allSettled([
        nodeApi.get(`/company-reserve-cars/get/${reserveId}`),
        nodeApi.get(`/replace-car/reserve/${reserveId}`),
        nodeApi.get("/category/by-short-name"),
      ]);

      let fetchedRecord = location.state?.fixedBooking || null;
      if (recRes.status === "fulfilled" && recRes.value?.data?.data) {
        fetchedRecord = recRes.value.data.data;
      }
      setRecord(fetchedRecord);

      if (histRes.status === "fulfilled" && Array.isArray(histRes.value?.data?.data)) {
        setReplaceHistory(histRes.value.data.data);
      } else if (Array.isArray(fetchedRecord?.replaceCars)) {
        setReplaceHistory(fetchedRecord.replaceCars);
      } else {
        setReplaceHistory([]);
      }

      if (catRes.status === "fulfilled") {
        setRawCategories(extractTransportItems(catRes.value?.data));
      }
    } catch (err) {
      console.error("Error loading replace car page:", err);
      toast.error("Failed to load fixed booking replacement details.");
    } finally {
      setLoadingPage(false);
    }
  }, [reserveId, location.state?.fixedBooking]);

  useEffect(() => {
    loadReserveAndHistory();
  }, [loadReserveAndHistory]);

  // Fetch available replacement vehicles whenever dates or editingRecord change
  const loadAvailableVehicles = useCallback(async () => {
    if (!reserveId) return;
    if (startDate && endDate && endDate < startDate) {
      setAvailableVehicles([]);
      return;
    }

    setLoadingVehicles(true);
    try {
      const params = {
        company_reserve_id: reserveId,
      };
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      if (editingRecord?.id) params.exclude_id = editingRecord.id;

      const res = await nodeApi.get("/replace-car/available-transports", { params });
      const list = Array.isArray(res?.data?.data) ? res.data.data : [];
      setAvailableVehicles(list);
    } catch (err) {
      console.error("Error fetching available replacement vehicles:", err);
      setAvailableVehicles([]);
    } finally {
      setLoadingVehicles(false);
    }
  }, [reserveId, startDate, endDate, editingRecord?.id]);

  useEffect(() => {
    loadAvailableVehicles();
  }, [loadAvailableVehicles]);

  const mergedVehicles = useMemo(() => {
    const list = [...availableVehicles];
    if (
      editingRecord?.transport_id &&
      !list.some(
        (v) => String(v.transport_id ?? v.id) === String(editingRecord.transport_id)
      )
    ) {
      const veh = editingRecord.vehicle || {};
      list.unshift({
        id: editingRecord.transport_id,
        transport_id: editingRecord.transport_id,
        vehicle_no: veh.vehicle_no || `Vehicle #${editingRecord.transport_id}`,
        no_of_seat: veh.no_of_seat || null,
        categories: veh.categories || [],
      });
    }
    return list;
  }, [availableVehicles, editingRecord]);

  const transportTypeOptions = useMemo(
    () => buildTransportTypeOptions(rawCategories, mergedVehicles),
    [rawCategories, mergedVehicles]
  );

  const { options: filteredVehicles, usingFallback } = useMemo(() => {
    const res = filterVehiclesByTransportType(mergedVehicles, transportType);
    if (
      transportId &&
      !res.options.some((v) => String(v.transport_id ?? v.id) === String(transportId))
    ) {
      const currentVeh = mergedVehicles.find(
        (v) => String(v.transport_id ?? v.id) === String(transportId)
      );
      if (currentVeh) {
        return { ...res, options: [currentVeh, ...res.options] };
      }
    }
    return res;
  }, [mergedVehicles, transportType, transportId]);

  const replacementState = useMemo(
    () => getReplacementState(replaceHistory),
    [replaceHistory]
  );

  const resetForm = () => {
    setEditingRecord(null);
    setTransportType("");
    setTransportId("");
    setStartDate(getTodayDateStr());
    setEndDate("");
    setStatus("1");
  };

  const handleStartEdit = (rc) => {
    setEditingRecord(rc);
    setConfirmDeleteId(null);
    const { transportType: rcTransType } = extractVehicleMeta(rc.vehicle || {});
    setTransportType(rcTransType && rcTransType !== "—" ? rcTransType : "");
    setTransportId(rc.transport_id ? String(rc.transport_id) : "");
    setStartDate(rc.start_date ? String(rc.start_date).slice(0, 10) : "");
    setEndDate(rc.end_date ? String(rc.end_date).slice(0, 10) : "");
    setStatus(rc.status !== undefined ? String(rc.status) : "1");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reserveId) return;

    if (!transportId) {
      toast.error("Please select a replacement vehicle.");
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      toast.error("End date cannot be earlier than start date.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        company_reserve_id: reserveId,
        transport_id: Number(transportId),
        start_date: startDate || null,
        end_date: endDate || null,
        status: Number(status),
      };

      if (editingRecord?.id) {
        const res = await dispatch(
          updateReplaceCar({ id: editingRecord.id, ...payload })
        );
        if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
          toast.success("Replacement car updated successfully!");
          resetForm();
          await Promise.all([loadReserveAndHistory(), loadAvailableVehicles()]);
        } else {
          toast.error(
            res?.payload?.message || "Failed to update replacement car."
          );
        }
      } else {
        const res = await dispatch(createReplaceCar(payload));
        if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
          toast.success(
            `Replacement car assigned for FB-${String(reserveId).padStart(4, "0")}!`
          );
          navigate("/fixedbooking");
        } else {
          toast.error(
            res?.payload?.message || "Failed to assign replacement car."
          );
        }
      }
    } catch (err) {
      console.error("Save replacement car error:", err);
      toast.error("An unexpected error occurred while saving replacement car.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (rc) => {
    if (!rc?.id || togglingId === rc.id) return;
    setTogglingId(rc.id);
    try {
      const res = await dispatch(toggleReplaceCarStatus(rc.id));
      if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
        const newStatus = res?.payload?.data?.status;
        toast.info(
          Number(newStatus) === 1
            ? "Replacement car activated!"
            : "Replacement car deactivated — original vehicle restored."
        );
        await Promise.all([loadReserveAndHistory(), loadAvailableVehicles()]);
      } else {
        toast.error(
          res?.payload?.message || "Failed to toggle replacement car status."
        );
      }
    } catch (err) {
      console.error("Toggle replacement status error:", err);
      toast.error("Failed to toggle replacement car status.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (rc) => {
    if (!rc?.id || deletingId === rc.id) return;
    setDeletingId(rc.id);
    try {
      const res = await dispatch(deleteReplaceCar(rc.id));
      if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
        toast.success("Replacement car record deleted.");
        setConfirmDeleteId(null);
        if (editingRecord?.id === rc.id) {
          resetForm();
        }
        await Promise.all([loadReserveAndHistory(), loadAvailableVehicles()]);
      } else {
        toast.error(
          res?.payload?.message || "Failed to delete replacement car record."
        );
      }
    } catch (err) {
      console.error("Delete replacement car error:", err);
      toast.error("Failed to delete replacement car record.");
    } finally {
      setDeletingId(null);
    }
  };

  const getRecordBadge = (rc) => {
    const today = getTodayDateStr();
    const isActive = Number(rc?.status) === 1;
    if (!isActive) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-500 border border-gray-200">
          Inactive
        </span>
      );
    }
    const start = rc?.start_date ? String(rc.start_date).slice(0, 10) : null;
    const end = rc?.end_date ? String(rc.end_date).slice(0, 10) : null;
    if (start && start > today) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <HiOutlineClock className="text-xs" />
          Scheduled
        </span>
      );
    }
    if (end && end < today) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
          Completed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-50 text-green-700 border border-green-200">
        <HiCheckCircle className="text-xs" />
        Active Replacement
      </span>
    );
  };

  if (loadingPage) {
    return (
      <div className="wrapper_area my-0 mx-auto p-10 rounded-xl bg-white shadow-sm border border-gray-100 flex flex-col items-center justify-center gap-3 min-h-[320px]">
        <Spinner size="lg" color="purple" />
        <p className="text-sm font-medium text-gray-500">
          Loading replacement car details...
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
  const originalVehicleNo = record.vehicle?.vehicle_no || record.vehicle_no || "—";
  const originalSeats = record.vehicle?.no_of_seat || record.no_of_seat || null;
  const { vehicleType: originalVehicleType } = extractVehicleMeta(record.vehicle);
  const driverName =
    record.driver?.driver_name || record.driver_name || "Not Assigned";
  const driverPhone = record.driver?.driver_phone || record.driver_phone || "";
  const isExpiredFixedBooking = isFixedBookingExpired(record);
  const isFixedBookingActive =
    Number(record.status) === 1 && !isExpiredFixedBooking;

  const currentRep = replacementState.latestReplacement;
  const currentRepVehMeta = currentRep?.vehicle
    ? extractVehicleMeta(currentRep.vehicle)
    : null;

  return (
    <div className="wrapper_area my-0 mx-auto p-6 rounded-xl bg-white shadow-sm border border-gray-100 space-y-6">
      {/* Top Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-purple-50 flex items-center justify-center text-[#7c3aed] shrink-0 border border-purple-200">
            <MdSwapHoriz className="text-2xl" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-2xl font-bold text-gray-800 leading-tight">
                Replace Car
              </h2>
              <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded bg-indigo-50 text-[#536EFF] border border-indigo-200">
                FB-{String(record.id).padStart(4, "0")}
              </span>
              {replacementState.hasActiveReplacement ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200">
                  <HiCheckCircle className="text-sm" />
                  Replacement Active
                </span>
              ) : replacementState.scheduledReplacement ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                  <HiOutlineClock className="text-sm" />
                  Replacement Scheduled
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                  Original Car Active
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Assign a temporary replacement vehicle when the reserved fixed booking vehicle is unavailable.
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

      {/* Fixed Booking Summary Card */}
      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
          Fixed Booking Details
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
              Original Reserved Car
            </span>
            <div className="flex items-center gap-1.5 flex-wrap mt-1">
              <span
                className={`text-xs font-mono font-bold px-2 py-0.5 rounded border uppercase ${
                  replacementState.hasActiveReplacement
                    ? "line-through bg-gray-100 text-gray-400 border-gray-200 opacity-75"
                    : "bg-white text-gray-800 border-slate-300"
                }`}
              >
                {originalVehicleNo}
              </span>
              {replacementState.hasActiveReplacement && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200">
                  <HiOutlineBan className="text-xs" />
                  Disabled
                </span>
              )}
            </div>
            <span className="text-[11px] text-gray-500 block mt-0.5">
              {originalVehicleType}
              {originalSeats ? ` • ${originalSeats} Seats` : ""}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
              <RiSteering2Fill className="text-xs text-emerald-600" />
              Assigned Driver
            </span>
            <span className="text-sm font-semibold text-gray-800 block mt-0.5 capitalize truncate">
              {driverName}
            </span>
            {driverPhone && (
              <span className="text-[11px] text-gray-500 block">
                {driverPhone}
              </span>
            )}
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
              <HiOutlineClock className="text-xs text-indigo-500" />
              Shift &amp; Contract Period
            </span>
            <span className="text-sm font-semibold text-gray-800 block mt-0.5">
              {formatTime12h(record.opening_time || record.openning_time)} –{" "}
              {formatTime12h(record.close_time)}
            </span>
            <span className="text-[11px] text-gray-500 block mt-0.5">
              {record.start_date
                ? formatDateDisplay(record.start_date)
                : "Immediate"}{" "}
              →{" "}
              {record.end_date
                ? formatDateDisplay(record.end_date)
                : "Ongoing"}
            </span>
          </div>
        </div>

        {/* Active / Scheduled Replacement Highlight */}
        {currentRep && (
          <div className="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <MdSwapHoriz className="text-xl text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-emerald-900">
                    {replacementState.hasActiveReplacement
                      ? "Active Replacement Vehicle:"
                      : "Scheduled Replacement Vehicle:"}
                  </span>
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-white text-emerald-800 border border-emerald-300 uppercase">
                    {currentRep.vehicle?.vehicle_no ||
                      `Vehicle #${currentRep.transport_id}`}
                  </span>
                  {getRecordBadge(currentRep)}
                </div>
                <p className="text-xs text-emerald-800 mt-1">
                  {currentRepVehMeta?.vehicleType &&
                  currentRepVehMeta.vehicleType !== "—"
                    ? `${currentRepVehMeta.vehicleType}`
                    : "Replacement Vehicle"}
                  {currentRep.vehicle?.no_of_seat
                    ? ` • ${currentRep.vehicle.no_of_seat} Seats`
                    : ""}{" "}
                  • Period:{" "}
                  <strong>
                    {currentRep.start_date
                      ? formatDateDisplay(currentRep.start_date)
                      : "Immediate"}
                  </strong>{" "}
                  to{" "}
                  <strong>
                    {currentRep.end_date
                      ? formatDateDisplay(currentRep.end_date)
                      : "Ongoing"}
                  </strong>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleToggleStatus(currentRep)}
              disabled={togglingId === currentRep.id}
              className="px-3 py-1.5 rounded-md text-xs font-semibold bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-600 hover:text-white transition cursor-pointer shrink-0 disabled:opacity-60"
            >
              {togglingId === currentRep.id
                ? "Updating..."
                : "Restore Original Car"}
            </button>
          </div>
        )}
      </div>

      {!isFixedBookingActive && (
        <div className="flex items-start gap-2 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-xs">
          <AiOutlineExclamationCircle className="text-base shrink-0 mt-0.5 text-amber-600" />
          <span>
            <strong>Notice:</strong> This fixed booking is currently{" "}
            <em>{isExpiredFixedBooking ? "Expired" : "Inactive"}</em>.{" "}
            {isExpiredFixedBooking
              ? "Extend its end date and activate it"
              : "Activate the fixed booking"}{" "}
            before assigning an active replacement vehicle.
          </span>
        </div>
      )}

      {/* Replace Car Form */}
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="p-5 rounded-xl border border-gray-200 bg-gray-50/50 space-y-5">
          <div className="flex items-center justify-between pb-2.5 border-b border-gray-200/80">
            <h3 className="text-base font-bold text-gray-800 flex items-center gap-2">
              <MdSwapHoriz className="text-[#7c3aed] text-xl" />
              {editingRecord
                ? `Edit Replacement Car (#${editingRecord.id})`
                : "Assign Replacement Car"}
            </h3>
            {editingRecord && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-gray-500 hover:text-gray-800 underline cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            {/* Start Date */}
            <div className="md:col-span-3">
              <div className="mb-1.5 flex items-center justify-between">
                <Label
                  htmlFor="rc_start_date"
                  value="Start Date"
                  className="font-semibold text-gray-700 text-xs"
                />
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
                id="rc_start_date"
                type="date"
                icon={HiOutlineCalendar}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            {/* End Date */}
            <div className="md:col-span-3">
              <div className="mb-1.5 flex items-center justify-between">
                <Label
                  htmlFor="rc_end_date"
                  value="End Date (Optional)"
                  className="font-semibold text-gray-700 text-xs"
                />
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
                id="rc_end_date"
                type="date"
                icon={HiOutlineCalendar}
                min={startDate || undefined}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            {/* Transport Type Filter */}
            <div className="md:col-span-2">
              <div className="mb-1.5 flex items-center justify-between">
                <Label
                  htmlFor="rc_transport_type"
                  value="Transport Type"
                  className="font-semibold text-gray-700 text-xs"
                />
              </div>
              <Select
                id="rc_transport_type"
                value={transportType}
                onChange={(e) => setTransportType(e.target.value)}
              >
                <option value="">All Types</option>
                {transportTypeOptions.map((t) => (
                  <option key={t.id} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </div>

            {/* Replacement Vehicle */}
            <div className="md:col-span-4">
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <Label
                    htmlFor="rc_transport_id"
                    value="Replacement Vehicle"
                    className="font-semibold text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
                  {loadingVehicles && <Spinner size="xs" color="purple" />}
                </div>
                <span className="text-[10px] text-gray-400">
                  ({filteredVehicles.length} available)
                </span>
              </div>
              <Select
                id="rc_transport_id"
                value={transportId}
                onChange={(e) => setTransportId(e.target.value)}
              >
                <option value="">
                  {loadingVehicles
                    ? "Loading available vehicles..."
                    : filteredVehicles.length === 0
                    ? "No available vehicles"
                    : "Choose Replacement Vehicle"}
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
                  No exact &quot;{transportType}&quot; vehicles available — showing all available vehicles.
                </p>
              )}
            </div>

            {/* Status */}
            <div className="md:col-span-3">
              <div className="mb-1.5 block">
                <Label
                  htmlFor="rc_status"
                  value="Replacement Status"
                  className="font-semibold text-gray-700 text-xs"
                />
              </div>
              <Select
                id="rc_status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-200/70">
            <Button
              type="button"
              color="gray"
              size="sm"
              onClick={() =>
                editingRecord ? resetForm() : navigate("/fixedbooking")
              }
              disabled={submitting}
              className="cursor-pointer"
            >
              {editingRecord ? "Cancel Edit" : "Cancel"}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={submitting || (!isFixedBookingActive && status === "1")}
              className="bg-[#7c3aed] hover:bg-[#6d28d9] text-white font-semibold cursor-pointer shadow-sm"
            >
              {submitting ? (
                <span className="flex items-center gap-2">
                  <Spinner size="xs" color="white" />
                  {editingRecord ? "Updating..." : "Replacing Car..."}
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <MdSwapHoriz className="text-base" />
                  {editingRecord ? "Update Replacement" : "Confirm Replace Car"}
                </span>
              )}
            </Button>
          </div>
        </div>
      </form>

      {/* Replacement History List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wider">
            Replacement Car History ({replaceHistory.length})
          </h3>
        </div>

        {replaceHistory.length === 0 ? (
          <div className="p-6 rounded-xl border border-dashed border-gray-200 bg-gray-50/60 text-center text-xs text-gray-500">
            No replacement cars assigned to this fixed booking yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {replaceHistory.map((rc) => {
              const veh = rc.vehicle || {};
              const { vehicleType: rcVehType, transportType: rcTransType } =
                extractVehicleMeta(veh);
              const isActive = Number(rc.status) === 1;

              return (
                <div
                  key={rc.id}
                  className="p-4 rounded-xl border border-gray-200 bg-white hover:border-purple-200 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <MdDirectionsCar className="text-[#7c3aed] text-base shrink-0" />
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-900 border border-slate-300 uppercase">
                        {veh.vehicle_no || `Vehicle #${rc.transport_id}`}
                      </span>
                      {getRecordBadge(rc)}
                      {rcTransType && rcTransType !== "—" && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-indigo-50 text-[#536EFF] border border-indigo-100">
                          {rcTransType}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
                      <span>
                        {rcVehType && rcVehType !== "—" ? rcVehType : "Vehicle"}
                      </span>
                      {veh.no_of_seat && (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-gray-700">
                          <MdAirlineSeatReclineExtra className="text-xs text-[#536EFF]" />
                          {veh.no_of_seat} Seats
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-gray-500">
                        <HiOutlineCalendar className="text-xs text-purple-600" />
                        {rc.start_date
                          ? formatDateDisplay(rc.start_date)
                          : "Immediate"}{" "}
                        →{" "}
                        {rc.end_date
                          ? formatDateDisplay(rc.end_date)
                          : "Ongoing"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(rc)}
                      disabled={togglingId === rc.id}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition cursor-pointer disabled:opacity-60 ${
                        isActive
                          ? "border-amber-500 text-amber-700 bg-white hover:bg-amber-500 hover:text-white"
                          : "border-green-600 text-green-700 bg-white hover:bg-green-600 hover:text-white"
                      }`}
                    >
                      {togglingId === rc.id
                        ? "..."
                        : isActive
                        ? "Deactivate"
                        : "Activate"}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStartEdit(rc)}
                      title="Edit Replacement"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-[#536EFF] text-[#536EFF] bg-white hover:bg-[#536EFF] hover:text-white transition cursor-pointer"
                    >
                      <BiSolidMessageSquareEdit className="text-sm" />
                      Edit
                    </button>

                    {confirmDeleteId === rc.id ? (
                      <div className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded-md px-2 py-0.5">
                        <span className="text-[11px] font-bold text-red-700">
                          Delete?
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDelete(rc)}
                          disabled={deletingId === rc.id}
                          className="px-2 py-0.5 rounded bg-[#bf0300] text-white text-[11px] font-bold hover:bg-[#a01618] cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === rc.id ? "..." : "Yes"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={deletingId === rc.id}
                          className="px-2 py-0.5 rounded bg-white border border-gray-300 text-gray-600 text-[11px] font-semibold hover:bg-gray-100 cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(rc.id)}
                        title="Delete Replacement"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-[#bf0300] text-[#bf0300] bg-white hover:bg-[#bf0300] hover:text-white transition cursor-pointer"
                      >
                        <MdDelete className="text-sm" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default FixedBookingReplaceCar;
