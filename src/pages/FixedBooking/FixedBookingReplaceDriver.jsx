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
  HiOutlinePhone,
  HiOutlineUser,
} from "react-icons/hi";
import {
  MdArrowBack,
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
  createReplaceDriver,
  deleteReplaceDriver,
  toggleReplaceDriverStatus,
  updateReplaceDriver,
} from "../../Reducer/FixedBookingSlice";
import {
  extractVehicleMeta,
  formatDateDisplay,
  formatDriverOptionLabel,
  formatTime12h,
  getReplacementRecordStatus,
  getReplacementState,
  getTodayDateStr,
  isFixedBookingExpired,
} from "./fixedBookingHelpers";

const FixedBookingReplaceDriver = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const reserveId = Number(id);

  const [record, setRecord] = useState(location.state?.fixedBooking || null);
  const [replaceHistory, setReplaceHistory] = useState([]);
  const [loadingPage, setLoadingPage] = useState(true);
  const [loadingDrivers, setLoadingDrivers] = useState(false);

  const [availableDrivers, setAvailableDrivers] = useState([]);

  // Form state
  const [editingRecord, setEditingRecord] = useState(null);
  const [driverId, setDriverId] = useState("");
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
      const [recRes, histRes] = await Promise.allSettled([
        nodeApi.get(`/company-reserve-cars/get/${reserveId}`),
        nodeApi.get(`/replace-driver/reserve/${reserveId}`),
      ]);

      let fetchedRecord = location.state?.fixedBooking || null;
      if (recRes.status === "fulfilled" && recRes.value?.data?.data) {
        fetchedRecord = recRes.value.data.data;
      }
      setRecord(fetchedRecord);

      if (histRes.status === "fulfilled" && Array.isArray(histRes.value?.data?.data)) {
        setReplaceHistory(histRes.value.data.data);
      } else if (Array.isArray(fetchedRecord?.replaceDrivers)) {
        setReplaceHistory(fetchedRecord.replaceDrivers);
      } else {
        setReplaceHistory([]);
      }
    } catch (err) {
      console.error("Error loading replace driver page:", err);
      toast.error("Failed to load fixed booking driver replacement details.");
    } finally {
      setLoadingPage(false);
    }
  }, [reserveId, location.state?.fixedBooking]);

  useEffect(() => {
    loadReserveAndHistory();
  }, [loadReserveAndHistory]);

  // Fetch available replacement drivers whenever dates or editingRecord change
  const loadAvailableDrivers = useCallback(async () => {
    if (!reserveId) return;
    if (startDate && endDate && endDate < startDate) {
      setAvailableDrivers([]);
      return;
    }

    setLoadingDrivers(true);
    try {
      const params = {
        company_reserve_id: reserveId,
      };
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      if (editingRecord?.id) params.exclude_id = editingRecord.id;

      const res = await nodeApi.get("/replace-driver/available-drivers", { params });
      const list = Array.isArray(res?.data?.data) ? res.data.data : [];
      setAvailableDrivers(list);
    } catch (err) {
      console.error("Error fetching available replacement drivers:", err);
      setAvailableDrivers([]);
    } finally {
      setLoadingDrivers(false);
    }
  }, [reserveId, startDate, endDate, editingRecord?.id]);

  useEffect(() => {
    loadAvailableDrivers();
  }, [loadAvailableDrivers]);

  const mergedDrivers = useMemo(() => {
    const list = [...availableDrivers];
    if (
      editingRecord?.driver_id &&
      !list.some((d) => String(d.id) === String(editingRecord.driver_id))
    ) {
      const drv = editingRecord.driver || {};
      list.unshift({
        id: editingRecord.driver_id,
        driver_name: drv.driver_name || `Driver #${editingRecord.driver_id}`,
        driver_phone: drv.driver_phone || "",
      });
    }
    return list;
  }, [availableDrivers, editingRecord]);

  const replacementState = useMemo(
    () => getReplacementState(replaceHistory),
    [replaceHistory]
  );

  const resetForm = () => {
    setEditingRecord(null);
    setDriverId("");
    setStartDate(getTodayDateStr());
    setEndDate("");
    setStatus("1");
  };

  const handleStartEdit = (rd) => {
    setEditingRecord(rd);
    setConfirmDeleteId(null);
    setDriverId(rd.driver_id ? String(rd.driver_id) : "");
    setStartDate(rd.start_date ? String(rd.start_date).slice(0, 10) : "");
    setEndDate(rd.end_date ? String(rd.end_date).slice(0, 10) : "");
    setStatus(rd.status !== undefined ? String(rd.status) : "1");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reserveId) return;

    if (!startDate) {
      toast.error("Please select a start date for the replacement driver.");
      return;
    }
    if (!endDate) {
      toast.error("Please select an end date so the original driver can auto-resume.");
      return;
    }
    if (endDate < startDate) {
      toast.error("End date cannot be earlier than start date.");
      return;
    }
    if (Number(status) === 1 && endDate < getTodayDateStr()) {
      toast.error("End date cannot be in the past for an active replacement driver.");
      return;
    }
    if (!driverId) {
      toast.error("Please select a replacement driver.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        company_reserve_id: reserveId,
        driver_id: Number(driverId),
        start_date: startDate,
        end_date: endDate,
        status: Number(status),
      };

      if (editingRecord?.id) {
        const res = await dispatch(
          updateReplaceDriver({ id: editingRecord.id, ...payload })
        );
        if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
          toast.success("Replacement driver updated successfully!");
          resetForm();
          await Promise.all([loadReserveAndHistory(), loadAvailableDrivers()]);
        } else {
          toast.error(
            res?.payload?.message || "Failed to update replacement driver."
          );
        }
      } else {
        const res = await dispatch(createReplaceDriver(payload));
        if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
          toast.success(
            `Replacement driver assigned for FB-${String(reserveId).padStart(4, "0")}!`
          );
          navigate("/fixedbooking");
        } else {
          toast.error(
            res?.payload?.message || "Failed to assign replacement driver."
          );
        }
      }
    } catch (err) {
      console.error("Save replacement driver error:", err);
      toast.error("An unexpected error occurred while saving replacement driver.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (rd) => {
    if (!rd?.id || togglingId === rd.id) return;
    setTogglingId(rd.id);
    try {
      const res = await dispatch(toggleReplaceDriverStatus(rd.id));
      if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
        const newStatus = res?.payload?.data?.status;
        toast.info(
          Number(newStatus) === 1
            ? "Replacement driver activated!"
            : "Replacement driver deactivated — original driver restored."
        );
        await Promise.all([loadReserveAndHistory(), loadAvailableDrivers()]);
      } else {
        toast.error(
          res?.payload?.message || "Failed to toggle replacement driver status."
        );
      }
    } catch (err) {
      console.error("Toggle replacement driver status error:", err);
      toast.error("Failed to toggle replacement driver status.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (rd) => {
    if (!rd?.id || deletingId === rd.id) return;
    setDeletingId(rd.id);
    try {
      const res = await dispatch(deleteReplaceDriver(rd.id));
      if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
        toast.success("Replacement driver record deleted.");
        setConfirmDeleteId(null);
        if (editingRecord?.id === rd.id) {
          resetForm();
        }
        await Promise.all([loadReserveAndHistory(), loadAvailableDrivers()]);
      } else {
        toast.error(
          res?.payload?.message || "Failed to delete replacement driver record."
        );
      }
    } catch (err) {
      console.error("Delete replacement driver error:", err);
      toast.error("Failed to delete replacement driver record.");
    } finally {
      setDeletingId(null);
    }
  };

  const getRecordBadge = (rd) => {
    const recStatus = getReplacementRecordStatus(rd);
    if (recStatus === "completed") {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
          Completed
        </span>
      );
    }
    if (recStatus === "inactive") {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-500 border border-gray-200">
          Inactive
        </span>
      );
    }
    if (recStatus === "scheduled") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <HiOutlineClock className="text-xs" />
          Scheduled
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
        <Spinner size="lg" color="info" />
        <p className="text-sm font-medium text-gray-500">
          Loading replacement driver details...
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
  const originalDriverId = record.driver_id ?? record.driver?.id ?? null;
  const originalDriverName =
    record.driver?.driver_name || record.driver_name || "Not Assigned";
  const originalDriverPhone =
    record.driver?.driver_phone || record.driver_phone || "";
  const isExpiredFixedBooking = isFixedBookingExpired(record);
  const isFixedBookingActive =
    Number(record.status) === 1 && !isExpiredFixedBooking;

  const currentRep = replacementState.latestReplacement;

  return (
    <div className="wrapper_area my-0 mx-auto p-6 rounded-xl bg-white shadow-sm border border-gray-100 space-y-6">
      {/* Top Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-teal-50 flex items-center justify-center text-[#0d9488] shrink-0 border border-teal-200">
            <MdSwapHoriz className="text-2xl" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-2xl font-bold text-gray-800 leading-tight">
                Replace Driver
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
                  Original Driver Active
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Assign a temporary replacement driver when the assigned driver is off duty. The original driver automatically resumes once the end date passes.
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
              Reserved Car
            </span>
            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded border bg-white text-gray-800 border-slate-300 uppercase inline-block mt-1">
              {originalVehicleNo}
            </span>
            <span className="text-[11px] text-gray-500 block mt-0.5">
              {originalVehicleType}
              {originalSeats ? ` • ${originalSeats} Seats` : ""}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
              <RiSteering2Fill className="text-xs text-emerald-600" />
              Original Assigned Driver
            </span>
            {originalDriverId ? (
              <>
                <div className="flex items-center gap-1.5 flex-wrap mt-1">
                  <span
                    className={`text-sm font-semibold capitalize ${
                      replacementState.hasActiveReplacement
                        ? "line-through text-gray-400"
                        : "text-gray-800"
                    }`}
                  >
                    {originalDriverName}
                  </span>
                  {replacementState.hasActiveReplacement && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200">
                      <HiOutlineBan className="text-xs" />
                      Disabled
                    </span>
                  )}
                </div>
                {originalDriverPhone && (
                  <span
                    className={`text-[11px] block ${
                      replacementState.hasActiveReplacement
                        ? "text-gray-400"
                        : "text-gray-500"
                    }`}
                  >
                    {originalDriverPhone}
                  </span>
                )}
              </>
            ) : (
              <span className="inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                <HiOutlineUser className="text-xs" />
                Not Assigned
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
                      ? "Active Replacement Driver:"
                      : "Scheduled Replacement Driver:"}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-white text-emerald-800 border border-emerald-300 capitalize">
                    {currentRep.driver?.driver_name ||
                      `Driver #${currentRep.driver_id}`}
                  </span>
                  {getRecordBadge(currentRep)}
                </div>
                <p className="text-xs text-emerald-800 mt-1">
                  {currentRep.driver?.driver_phone
                    ? `Phone: ${currentRep.driver.driver_phone} • `
                    : ""}
                  Period:{" "}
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
                : "Restore Original Driver"}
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
            before assigning an active replacement driver.
          </span>
        </div>
      )}

      {!originalDriverId && (
        <div className="flex items-start gap-2 p-3.5 bg-sky-50 border border-sky-200 rounded-lg text-sky-800 text-xs">
          <AiOutlineExclamationCircle className="text-base shrink-0 mt-0.5 text-sky-600" />
          <span>
            <strong>Note:</strong> No original driver is currently assigned to this fixed booking. You can still manage replacement driver entries or assign a permanent driver from{" "}
            <button
              type="button"
              onClick={() =>
                navigate(`/fixedbooking/allotment/${record.id}`, {
                  state: { fixedBooking: record },
                })
              }
              className="underline font-bold cursor-pointer"
            >
              Allotment
            </button>
            .
          </span>
        </div>
      )}

      {/* Replace Driver Form */}
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="p-5 rounded-xl border border-gray-200 bg-gray-50/50 space-y-5">
          <div className="flex items-center justify-between pb-2.5 border-b border-gray-200/80">
            <h3 className="text-base font-bold text-gray-800 flex items-center gap-2">
              <MdSwapHoriz className="text-[#0d9488] text-xl" />
              {editingRecord
                ? `Edit Replacement Driver (#${editingRecord.id})`
                : "Assign Replacement Driver"}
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
                <div className="flex items-center gap-1">
                  <Label
                    htmlFor="rd_start_date"
                    value="Start Date"
                    className="font-semibold text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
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
                id="rd_start_date"
                type="date"
                icon={HiOutlineCalendar}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            {/* End Date */}
            <div className="md:col-span-3">
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <Label
                    htmlFor="rd_end_date"
                    value="End Date"
                    className="font-semibold text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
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
                id="rd_end_date"
                type="date"
                icon={HiOutlineCalendar}
                min={startDate || getTodayDateStr()}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            {/* Replacement Driver */}
            <div className="md:col-span-4">
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <Label
                    htmlFor="rd_driver_id"
                    value="Replacement Driver"
                    className="font-semibold text-gray-700 text-xs"
                  />
                  <span className="text-red-500">*</span>
                  {loadingDrivers && <Spinner size="xs" color="info" />}
                </div>
                <span className="text-[10px] text-gray-400">
                  ({mergedDrivers.length} available)
                </span>
              </div>
              <Select
                id="rd_driver_id"
                value={driverId}
                onChange={(e) => setDriverId(e.target.value)}
              >
                <option value="">
                  {loadingDrivers
                    ? "Loading available drivers..."
                    : mergedDrivers.length === 0
                    ? "No available drivers"
                    : "Choose Replacement Driver"}
                </option>
                {mergedDrivers.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {formatDriverOptionLabel(d)}
                  </option>
                ))}
              </Select>
            </div>

            {/* Status */}
            <div className="md:col-span-2">
              <div className="mb-1.5 block">
                <Label
                  htmlFor="rd_status"
                  value="Status"
                  className="font-semibold text-gray-700 text-xs"
                />
              </div>
              <Select
                id="rd_status"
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
              className="bg-[#0d9488] hover:bg-[#0f766e] text-white font-semibold cursor-pointer shadow-sm"
            >
              {submitting ? (
                <span className="flex items-center gap-2">
                  <Spinner size="xs" color="white" />
                  {editingRecord ? "Updating..." : "Replacing Driver..."}
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <MdSwapHoriz className="text-base" />
                  {editingRecord ? "Update Replacement" : "Confirm Replace Driver"}
                </span>
              )}
            </Button>
          </div>
        </div>
      </form>

      {/* Replacement Driver History List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wider">
            Replacement Driver History ({replaceHistory.length})
          </h3>
        </div>

        {replaceHistory.length === 0 ? (
          <div className="p-6 rounded-xl border border-dashed border-gray-200 bg-gray-50/60 text-center text-xs text-gray-500">
            No replacement drivers assigned to this fixed booking yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {replaceHistory.map((rd) => {
              const drv = rd.driver || {};
              const recStatus = getReplacementRecordStatus(rd);
              const isActive = Number(rd.status) === 1;
              const isExpiredRec = recStatus === "completed";

              return (
                <div
                  key={rd.id}
                  className="p-4 rounded-xl border border-gray-200 bg-white hover:border-teal-200 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <RiSteering2Fill className="text-[#0d9488] text-base shrink-0" />
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-900 border border-slate-300 capitalize">
                        {drv.driver_name || `Driver #${rd.driver_id}`}
                      </span>
                      {getRecordBadge(rd)}
                      {originalDriverId && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-indigo-50 text-[#536EFF] border border-indigo-100 capitalize">
                          Replaced: {originalDriverName}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
                      {drv.driver_phone && (
                        <span className="inline-flex items-center gap-1 font-medium text-gray-700">
                          <HiOutlinePhone className="text-xs text-[#0d9488]" />
                          {drv.driver_phone}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-gray-500 font-medium">
                        <HiOutlineCalendar className="text-xs text-[#0d9488]" />
                        {rd.start_date
                          ? formatDateDisplay(rd.start_date)
                          : "Immediate"}{" "}
                        →{" "}
                        {rd.end_date
                          ? formatDateDisplay(rd.end_date)
                          : "Ongoing"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!isExpiredRec && (
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(rd)}
                        disabled={togglingId === rd.id}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition cursor-pointer disabled:opacity-60 ${
                          isActive
                            ? "border-amber-500 text-amber-700 bg-white hover:bg-amber-500 hover:text-white"
                            : "border-green-600 text-green-700 bg-white hover:bg-green-600 hover:text-white"
                        }`}
                      >
                        {togglingId === rd.id
                          ? "..."
                          : isActive
                          ? "Deactivate"
                          : "Activate"}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleStartEdit(rd)}
                      title="Edit Replacement"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-[#536EFF] text-[#536EFF] bg-white hover:bg-[#536EFF] hover:text-white transition cursor-pointer"
                    >
                      <BiSolidMessageSquareEdit className="text-sm" />
                      Edit
                    </button>

                    {confirmDeleteId === rd.id ? (
                      <div className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded-md px-2 py-0.5">
                        <span className="text-[11px] font-bold text-red-700">
                          Delete?
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDelete(rd)}
                          disabled={deletingId === rd.id}
                          className="px-2 py-0.5 rounded bg-[#bf0300] text-white text-[11px] font-bold hover:bg-[#a01618] cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === rd.id ? "..." : "Yes"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={deletingId === rd.id}
                          className="px-2 py-0.5 rounded bg-white border border-gray-300 text-gray-600 text-[11px] font-semibold hover:bg-gray-100 cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(rd.id)}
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

export default FixedBookingReplaceDriver;
