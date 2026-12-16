import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Select, TextInput } from "flowbite-react";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { AgGridReact } from "ag-grid-react";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";

import { CgAdd } from "react-icons/cg";
import {
  HiOutlineBan,
  HiOutlineCalendar,
  HiOutlineClipboardCheck,
  HiOutlineClock,
  HiOutlineOfficeBuilding,
  HiOutlinePhone,
  HiOutlineSearch,
  HiOutlineUser,
} from "react-icons/hi";
import {
  MdAirlineSeatReclineExtra,
  MdCheckCircle,
  MdDelete,
  MdDirectionsCar,
  MdSwapHoriz,
} from "react-icons/md";
import { RiSteering2Fill } from "react-icons/ri";
import { BiSolidMessageSquareEdit } from "react-icons/bi";
import { FaCalendarCheck } from "react-icons/fa";

import { useDispatch, useSelector } from "react-redux";
import {
  deleteFixedBooking,
  getAllFixedBookings,
} from "../../Reducer/FixedBookingSlice";
import nodeApi from "../../store/nodeApi";

import CreateFixedBookingModal from "./CreateFixedBookingModal";
import EditFixedBookingModal from "./EditFixedBookingModal";
import DeleteFixedBookingModal from "./DeleteFixedBookingModal";
import FixedBookingStatusToggle from "./FixedBookingStatusToggle";
import {
  extractVehicleMeta,
  formatDateDisplay,
  formatTime12h,
  getReplacementState,
  getTodayDateStr,
  isFixedBookingExpired,
  toDateInputValue,
} from "./fixedBookingHelpers";

const FixedBooking = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { fixedBookings } = useSelector((state) => state?.fixedBooking || {});

  const gridRef = useRef(null);
  const [quickFilterText, setQuickFilterText] = useState("");
  const [companies, setCompanies] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [openCreateModal, setOpenCreateModal] = useState(false);
  const [openEditModal, setOpenEditModal] = useState(false);
  const [openDeleteModal, setOpenDeleteModal] = useState(false);

  const [selectedFixedBooking, setSelectedFixedBooking] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchFixedBookings = useCallback(
    (
      companyIdOverride = selectedCompanyId,
      statusFilterOverride = statusFilter
    ) => {
      const params = {};
      if (companyIdOverride) {
        params.company_id = companyIdOverride;
      }
      if (statusFilterOverride === "active") {
        params.status = 1;
      } else if (statusFilterOverride === "inactive") {
        params.status = 0;
      } else if (statusFilterOverride === "current") {
        params.status = 1;
        params.current = "true";
      }
      dispatch(getAllFixedBookings(params));
    },
    [dispatch, selectedCompanyId, statusFilter]
  );

  useEffect(() => {
    let isMounted = true;
    const fetchCompanies = async () => {
      try {
        const res = await nodeApi.get("/company/get-all");
        if (!isMounted) return;
        const list =
          res?.data?.data ||
          res?.data?.companies ||
          res?.data?.result ||
          (Array.isArray(res?.data) ? res.data : []);
        setCompanies(Array.isArray(list) ? list : []);
      } catch (err) {
        console.error("Error fetching companies in FixedBooking:", err);
      }
    };
    fetchCompanies();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    fetchFixedBookings();
  }, [fetchFixedBookings]);

  const handleOpenCreate = useCallback(() => {
    setOpenCreateModal(true);
  }, []);

  const handleOpenEdit = useCallback((item) => {
    setSelectedFixedBooking(item);
    setOpenEditModal(true);
  }, []);

  const handleOpenDelete = useCallback((item) => {
    setSelectedFixedBooking(item);
    setOpenDeleteModal(true);
  }, []);

  const handleAllotment = useCallback(
    (item) => {
      if (!item?.id) return;
      navigate(`/fixedbooking/allotment/${item.id}`, {
        state: { fixedBooking: item.raw || item },
      });
    },
    [navigate]
  );

  const handleReplaceCar = useCallback(
    (item) => {
      if (!item?.id) return;
      navigate(`/fixedbooking/replace-car/${item.id}`, {
        state: { fixedBooking: item.raw || item },
      });
    },
    [navigate]
  );

  const handleReplaceDriver = useCallback(
    (item) => {
      if (!item?.id) return;
      navigate(`/fixedbooking/replace-driver/${item.id}`, {
        state: { fixedBooking: item.raw || item },
      });
    },
    [navigate]
  );

  const handleConfirmDelete = async () => {
    if (!selectedFixedBooking?.id) return;
    setDeleteLoading(true);
    try {
      const res = await dispatch(deleteFixedBooking(selectedFixedBooking.id));
      if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
        toast.success(
          `Fixed Booking ${selectedFixedBooking.fixed_booking_code || `#${selectedFixedBooking.id}`} deleted successfully!`
        );
        setOpenDeleteModal(false);
        setSelectedFixedBooking(null);
      } else {
        toast.error(
          res?.payload?.message || "Failed to delete fixed booking."
        );
      }
    } catch (err) {
      console.error("Delete fixed booking error:", err);
      toast.error("Failed to delete fixed booking. Please try again.");
    } finally {
      setDeleteLoading(false);
    }
  };

  const stats = useMemo(() => {
    const list = Array.isArray(fixedBookings) ? fixedBookings : [];
    const total = list.length;
    const active = list.filter((b) => Number(b.status) !== 0).length;
    const allotted = list.filter(
      (b) => Number(b.status) !== 0 && (b.driver_id || b.driver?.id)
    ).length;
    const replaced = list.filter(
      (b) => getReplacementState(b.replaceCars).hasActiveReplacement
    ).length;
    const replacedDrivers = list.filter(
      (b) => getReplacementState(b.replaceDrivers).hasActiveReplacement
    ).length;
    return { total, active, allotted, replaced, replacedDrivers };
  }, [fixedBookings]);

  const rowData = useMemo(() => {
    if (!Array.isArray(fixedBookings)) return [];
    return fixedBookings.map((b) => {
      const companyObj = b.company || {};
      const vehicleObj = b.vehicle || {};
      const driverObj = b.driver || {};
      const { transportType, vehicleType } = extractVehicleMeta(vehicleObj);

      const openingTime = b.opening_time || b.openning_time || null;
      const closeTime = b.close_time || null;
      const driverId = b.driver_id ?? driverObj.id ?? null;
      const driverName = driverObj.driver_name || "";
      const driverPhone = driverObj.driver_phone || "";
      const isActive = Number(b.status) !== 0;
      const isAllotted = isActive && Boolean(b.transport_id) && Boolean(driverId);

      const timingsText =
        openingTime || closeTime
          ? `${formatTime12h(openingTime)} - ${formatTime12h(closeTime)}`
          : "—";

      const todayStr = getTodayDateStr();
      const startDate = toDateInputValue(b.start_date) || null;
      const endDate = toDateInputValue(b.end_date) || null;
      const isExpired = isFixedBookingExpired(b, todayStr);
      const isScheduled = Boolean(isActive && startDate && startDate > todayStr);
      const startDateLabel = startDate ? formatDateDisplay(startDate) : "Immediate";
      const endDateLabel = endDate ? formatDateDisplay(endDate) : "Ongoing";
      const contractPeriodText = `${startDateLabel} - ${endDateLabel}`;

      const replacementState = getReplacementState(b.replaceCars);
      const repCar = replacementState.latestReplacement;
      const repVeh = repCar?.vehicle || {};
      const repMeta = extractVehicleMeta(repVeh);
      const repVehicleNo =
        repCar
          ? repVeh.vehicle_no || `Vehicle #${repCar.transport_id}`
          : "";
      const replaceCarText = replacementState.hasActiveReplacement
        ? `Active: ${repVehicleNo}`
        : replacementState.scheduledReplacement
        ? `Scheduled: ${repVehicleNo}`
        : "N/A";

      const driverReplacementState = getReplacementState(b.replaceDrivers);
      const repDrv = driverReplacementState.latestReplacement;
      const repDrvObj = repDrv?.driver || {};
      const repDrvName = repDrv
        ? repDrvObj.driver_name || `Driver #${repDrv.driver_id}`
        : "";
      const repDrvPhone = repDrvObj.driver_phone || "";
      const replaceDriverText = driverReplacementState.hasActiveReplacement
        ? `Active: ${repDrvName}`
        : driverReplacementState.scheduledReplacement
        ? `Scheduled: ${repDrvName}`
        : "N/A";

      return {
        id: b.id,
        fixed_booking_code: `FB-${String(b.id).padStart(4, "0")}`,
        company_id: b.company_id ?? companyObj.id ?? null,
        company_name: companyObj.company_name || "—",
        company_email: companyObj.company_email || "",
        transport_id: b.transport_id ?? vehicleObj.id ?? null,
        vehicle_no: vehicleObj.vehicle_no || "—",
        no_of_seat: vehicleObj.no_of_seat || null,
        vehicle_type: vehicleType,
        transport_type: transportType,
        has_active_replacement: replacementState.hasActiveReplacement,
        active_replacement: replacementState.activeReplacement,
        scheduled_replacement: replacementState.scheduledReplacement,
        replace_car_obj: repCar,
        replace_vehicle_no: repVehicleNo,
        replace_vehicle_type: repMeta.vehicleType,
        replace_vehicle_seats: repVeh.no_of_seat || null,
        replace_car_text: replaceCarText,
        driver_id: driverId,
        driver_name: driverName || "Not Assigned",
        driver_phone: driverPhone,
        has_active_driver_replacement: driverReplacementState.hasActiveReplacement,
        active_driver_replacement: driverReplacementState.activeReplacement,
        scheduled_driver_replacement: driverReplacementState.scheduledReplacement,
        replace_driver_obj: repDrv,
        replace_driver_name: repDrvName,
        replace_driver_phone: repDrvPhone,
        driver_replace_history_count: driverReplacementState.historyCount,
        replace_driver_text: replaceDriverText,
        opening_time: openingTime,
        close_time: closeTime,
        timings_text: timingsText,
        start_date: startDate,
        end_date: endDate,
        start_date_label: startDateLabel,
        end_date_label: endDateLabel,
        contract_period_text: contractPeriodText,
        is_expired: isExpired,
        is_scheduled: isScheduled,
        is_allotted: isAllotted,
        allotment_status: isAllotted
          ? "Allotted"
          : isActive
          ? "Pending Driver"
          : "Inactive",
        status: isActive,
        raw: b,
      };
    });
  }, [fixedBookings]);

  const columnDefs = useMemo(
    () => [
      {
        field: "fixed_booking_code",
        headerName: "BOOKING ID",
        sortable: true,
        filter: true,
        minWidth: 120,
        flex: 0.75,
        cellStyle: { paddingLeft: "12px", paddingRight: "8px" },
        cellRenderer: (params) => (
          <div className="flex items-center h-full py-1">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-bold bg-indigo-50 text-[#536EFF] border border-indigo-200">
              {params?.value || "—"}
            </span>
          </div>
        ),
      },
      {
        field: "company_name",
        headerName: "COMPANY",
        sortable: true,
        filter: true,
        minWidth: 170,
        flex: 1.1,
        cellStyle: { paddingLeft: "10px", paddingRight: "8px" },
        cellRenderer: (params) => {
          const companyName = params?.value || "—";
          return (
            <div className="flex items-center gap-2 h-full py-1">
              <div className="w-7 h-7 rounded-lg bg-red-50 flex items-center justify-center text-[#bf0300] shrink-0 border border-red-100">
                <HiOutlineOfficeBuilding className="text-sm" />
              </div>
              <span
                className="text-gray-800 text-xs font-semibold truncate capitalize"
                title={companyName}
              >
                {companyName}
              </span>
            </div>
          );
        },
      },
      {
        field: "vehicle_no",
        headerName: "RESERVED VEHICLE",
        sortable: true,
        filter: true,
        minWidth: 215,
        flex: 1.3,
        cellStyle: {
          paddingLeft: "10px",
          paddingRight: "8px",
          lineHeight: "normal",
          display: "flex",
          alignItems: "center",
        },
        cellRenderer: (params) => {
          const row = params?.data;
          const isReplaced = Boolean(row?.has_active_replacement);

          return (
            <div
              className="flex flex-col justify-center gap-1 min-w-0 leading-tight"
              title={
                isReplaced
                  ? `Original car ${row?.vehicle_no || "—"} is currently disabled (replaced)`
                  : row?.vehicle_no || "—"
              }
            >
              <div className="flex items-center gap-1.5 leading-none">
                <MdDirectionsCar
                  className={`text-sm shrink-0 ${
                    isReplaced ? "text-gray-400" : "text-[#536EFF]"
                  }`}
                />
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] leading-none font-mono font-bold border uppercase ${
                    isReplaced
                      ? "line-through bg-gray-100 text-gray-400 border-gray-200 opacity-75"
                      : "bg-slate-100 text-slate-800 border-slate-300"
                  }`}
                >
                  {row?.vehicle_no || "—"}
                </span>
                {isReplaced && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] leading-none font-bold bg-red-50 text-red-600 border border-red-200 shrink-0">
                    <HiOutlineBan className="text-[10px]" />
                    Disabled
                  </span>
                )}
              </div>
              <div
                className={`flex items-center gap-2 text-[11px] leading-tight ${
                  isReplaced ? "text-gray-400" : "text-gray-500"
                }`}
              >
                <span className="truncate">{row?.vehicle_type || "—"}</span>
                {row?.no_of_seat && (
                  <span
                    className={`inline-flex items-center gap-0.5 font-semibold shrink-0 ${
                      isReplaced ? "text-gray-400" : "text-gray-600"
                    }`}
                  >
                    <MdAirlineSeatReclineExtra
                      className={`text-xs ${
                        isReplaced ? "text-gray-400" : "text-[#536EFF]"
                      }`}
                    />
                    {row.no_of_seat}
                  </span>
                )}
              </div>
            </div>
          );
        },
      },
      {
        field: "replace_car_text",
        headerName: "REPLACE CAR",
        sortable: true,
        filter: true,
        minWidth: 235,
        flex: 1.4,
        cellStyle: {
          paddingLeft: "10px",
          paddingRight: "8px",
          lineHeight: "normal",
          display: "flex",
          alignItems: "center",
        },
        cellRenderer: (params) => {
          const row = params?.data;
          const rep = row?.replace_car_obj;
          const isActiveRep = Boolean(row?.active_replacement);
          const isScheduledRep = Boolean(row?.scheduled_replacement);

          if (!rep || (!isActiveRep && !isScheduledRep)) {
            return (
              <div className="flex items-center h-full leading-none">
                <span className="inline-flex items-center bg-gray-100 text-gray-500 font-semibold text-[11px] leading-none px-2.5 py-1 rounded border border-gray-200">
                  N/A
                </span>
              </div>
            );
          }

          const startLabel = rep.start_date
            ? formatDateDisplay(rep.start_date)
            : "Immediate";
          const endLabel = rep.end_date
            ? formatDateDisplay(rep.end_date)
            : "Ongoing";

          return (
            <div
              className="flex flex-col justify-center gap-1 min-w-0 leading-tight"
              title={`Replacement: ${row.replace_vehicle_no} (${startLabel} → ${endLabel})`}
            >
              <div className="flex items-center gap-1.5 leading-none">
                <MdSwapHoriz
                  className={`text-sm shrink-0 ${
                    isActiveRep ? "text-emerald-600" : "text-amber-600"
                  }`}
                />
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] leading-none font-mono font-bold border uppercase ${
                    isActiveRep
                      ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                      : "bg-amber-50 text-amber-800 border-amber-300"
                  }`}
                >
                  {row.replace_vehicle_no}
                </span>
                <span
                  className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] leading-none font-bold border shrink-0 ${
                    isActiveRep
                      ? "bg-green-50 text-green-700 border-green-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}
                >
                  {isActiveRep ? "Replaced" : "Scheduled"}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] leading-tight text-gray-600 min-w-0">
                <HiOutlineCalendar className="text-[11px] text-[#7c3aed] shrink-0" />
                <span className="truncate">
                  {startLabel} – {endLabel}
                </span>
                {row.replace_vehicle_seats && (
                  <span className="inline-flex items-center gap-0.5 font-semibold text-gray-600 shrink-0">
                    • {row.replace_vehicle_seats}S
                  </span>
                )}
              </div>
            </div>
          );
        },
      },
      {
        field: "transport_type",
        headerName: "TRANSPORT TYPE",
        sortable: true,
        filter: true,
        minWidth: 130,
        flex: 0.85,
        cellStyle: { paddingLeft: "10px", paddingRight: "8px" },
        cellRenderer: (params) => (
          <div className="flex items-center h-full py-1">
            <span className="text-xs font-medium text-gray-700 truncate">
              {params?.value || "—"}
            </span>
          </div>
        ),
      },
      {
        field: "driver_name",
        headerName: "ASSIGNED DRIVER",
        sortable: true,
        filter: true,
        minWidth: 205,
        flex: 1.25,
        cellStyle: {
          paddingLeft: "10px",
          paddingRight: "8px",
          lineHeight: "normal",
          display: "flex",
          alignItems: "center",
        },
        cellRenderer: (params) => {
          const row = params?.data;
          if (!row?.driver_id) {
            return (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                <HiOutlineUser className="text-xs" />
                Not Assigned
              </span>
            );
          }
          const isDriverReplaced = Boolean(row?.has_active_driver_replacement);
          return (
            <div
              className="flex flex-col justify-center gap-0.5 min-w-0 leading-tight"
              title={
                isDriverReplaced
                  ? `Original driver ${row.driver_name} is currently disabled / off-duty (replaced)`
                  : row.driver_name
              }
            >
              <div className="flex items-center gap-1.5 min-w-0 leading-none">
                <RiSteering2Fill
                  className={`text-sm shrink-0 ${
                    isDriverReplaced ? "text-gray-400" : "text-emerald-600"
                  }`}
                />
                <span
                  className={`text-xs font-semibold truncate capitalize ${
                    isDriverReplaced
                      ? "line-through text-gray-400"
                      : "text-gray-800"
                  }`}
                >
                  {row.driver_name}
                </span>
                {isDriverReplaced && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] leading-none font-bold bg-red-50 text-red-600 border border-red-200 shrink-0">
                    <HiOutlineBan className="text-[10px]" />
                    Disabled
                  </span>
                )}
              </div>
              {row.driver_phone && (
                <div
                  className={`flex items-center gap-1 text-[11px] leading-tight ${
                    isDriverReplaced ? "text-gray-400" : "text-gray-500"
                  }`}
                >
                  <HiOutlinePhone
                    className={`text-xs shrink-0 ${
                      isDriverReplaced ? "text-gray-400" : "text-emerald-600"
                    }`}
                  />
                  <span className="truncate">{row.driver_phone}</span>
                </div>
              )}
            </div>
          );
        },
      },
      {
        field: "replace_driver_text",
        headerName: "REPLACE DRIVER",
        sortable: true,
        filter: true,
        minWidth: 235,
        flex: 1.4,
        cellStyle: {
          paddingLeft: "10px",
          paddingRight: "8px",
          lineHeight: "normal",
          display: "flex",
          alignItems: "center",
        },
        cellRenderer: (params) => {
          const row = params?.data;
          const rep = row?.replace_driver_obj;
          const isActiveRep = Boolean(row?.active_driver_replacement);
          const isScheduledRep = Boolean(row?.scheduled_driver_replacement);
          const historyCount = Number(row?.driver_replace_history_count || 0);

          if (!rep || (!isActiveRep && !isScheduledRep)) {
            return (
              <div className="flex items-center gap-1.5 h-full leading-none">
                <span className="inline-flex items-center bg-gray-100 text-gray-500 font-semibold text-[11px] leading-none px-2.5 py-1 rounded border border-gray-200">
                  N/A
                </span>
                {historyCount > 0 && (
                  <button
                    type="button"
                    onClick={() => handleReplaceDriver(row)}
                    title={`View ${historyCount} driver replacement history record(s)`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] leading-none font-semibold bg-teal-50 text-[#0d9488] border border-teal-200 hover:bg-[#0d9488] hover:text-white transition cursor-pointer"
                  >
                    <HiOutlineCalendar className="text-[10px]" />
                    History ({historyCount})
                  </button>
                )}
              </div>
            );
          }

          const startLabel = rep.start_date
            ? formatDateDisplay(rep.start_date)
            : "Immediate";
          const endLabel = rep.end_date
            ? formatDateDisplay(rep.end_date)
            : "Ongoing";

          return (
            <div
              className="flex flex-col justify-center gap-1 min-w-0 leading-tight"
              title={`Replacement Driver: ${row.replace_driver_name} (${startLabel} → ${endLabel})`}
            >
              <div className="flex items-center gap-1.5 leading-none min-w-0">
                <MdSwapHoriz
                  className={`text-sm shrink-0 ${
                    isActiveRep ? "text-emerald-600" : "text-amber-600"
                  }`}
                />
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] leading-none font-bold border capitalize truncate max-w-[130px] ${
                    isActiveRep
                      ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                      : "bg-amber-50 text-amber-800 border-amber-300"
                  }`}
                >
                  {row.replace_driver_name}
                </span>
                <span
                  className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] leading-none font-bold border shrink-0 ${
                    isActiveRep
                      ? "bg-green-50 text-green-700 border-green-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}
                >
                  {isActiveRep ? "Replaced" : "Scheduled"}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] leading-tight text-gray-600 min-w-0">
                <HiOutlineCalendar className="text-[11px] text-[#0d9488] shrink-0" />
                <span className="truncate">
                  {startLabel} – {endLabel}
                </span>
                {row.replace_driver_phone && (
                  <span className="inline-flex items-center gap-0.5 font-medium text-gray-500 shrink-0">
                    • {row.replace_driver_phone}
                  </span>
                )}
              </div>
            </div>
          );
        },
      },
      {
        field: "timings_text",
        headerName: "SHIFT TIMINGS",
        sortable: true,
        filter: true,
        minWidth: 165,
        flex: 1.0,
        cellStyle: { paddingLeft: "10px", paddingRight: "8px" },
        cellRenderer: (params) => (
          <div className="flex items-center gap-1.5 h-full py-1">
            <HiOutlineClock className="text-indigo-500 text-sm shrink-0" />
            <span className="text-xs font-semibold text-gray-800 whitespace-nowrap">
              {params?.value || "—"}
            </span>
          </div>
        ),
      },
      {
        field: "contract_period_text",
        headerName: "CONTRACT PERIOD",
        sortable: true,
        filter: true,
        minWidth: 195,
        flex: 1.15,
        cellStyle: {
          paddingLeft: "10px",
          paddingRight: "8px",
          lineHeight: "normal",
          display: "flex",
          alignItems: "center",
        },
        cellRenderer: (params) => {
          const row = params?.data;
          return (
            <div className="flex flex-col justify-center gap-1 min-w-0 leading-tight">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-800 leading-none">
                <HiOutlineCalendar className="text-[#536EFF] text-xs shrink-0" />
                <span className="truncate">
                  {row?.start_date_label || "Immediate"} –{" "}
                  {row?.end_date_label || "Ongoing"}
                </span>
              </div>
              {row?.is_expired ? (
                <span className="inline-flex w-fit items-center px-1.5 py-0.5 rounded-full text-[10px] leading-none font-bold bg-red-50 text-red-600 border border-red-200">
                  Expired
                </span>
              ) : row?.is_scheduled ? (
                <span className="inline-flex w-fit items-center px-1.5 py-0.5 rounded-full text-[10px] leading-none font-bold bg-amber-50 text-amber-700 border border-amber-200">
                  Scheduled
                </span>
              ) : (
                <span className="text-[10px] leading-none text-gray-400">
                  {row?.end_date ? "Fixed Term" : "No End Date"}
                </span>
              )}
            </div>
          );
        },
      },
      {
        field: "allotment_status",
        headerName: "ALLOTMENT",
        sortable: true,
        filter: true,
        minWidth: 140,
        flex: 0.9,
        cellStyle: { paddingLeft: "10px", paddingRight: "8px" },
        cellRenderer: (params) => {
          const row = params?.data;
          if (row?.is_allotted) {
            return (
              <div className="flex items-center h-full py-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-50 text-green-700 border border-green-200 whitespace-nowrap">
                  <MdCheckCircle className="text-xs shrink-0" />
                  Allotted
                </span>
              </div>
            );
          }
          if (row?.status) {
            return (
              <div className="flex items-center h-full py-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap">
                  <HiOutlineClock className="text-xs shrink-0" />
                  Pending Driver
                </span>
              </div>
            );
          }
          return (
            <div className="flex items-center h-full py-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-500 border border-gray-200 whitespace-nowrap">
                Inactive
              </span>
            </div>
          );
        },
      },
      {
        field: "status",
        headerName: "STATUS",
        sortable: true,
        filter: false,
        minWidth: 145,
        flex: 0.85,
        cellStyle: { paddingLeft: "10px", paddingRight: "8px" },
        cellRenderer: FixedBookingStatusToggle,
      },
      {
        headerName: "ACTIONS",
        field: "actions",
        minWidth: 475,
        flex: 2.25,
        sortable: false,
        filter: false,
        cellStyle: { paddingLeft: "8px", paddingRight: "10px" },
        cellRenderer: (params) => {
          const row = params?.data;
          const item = row?.raw ? { ...row, ...row.raw } : row;
          const isReplaced = Boolean(row?.has_active_replacement);
          const isDriverReplaced = Boolean(row?.has_active_driver_replacement);
          return (
            <div className="flex items-center gap-1.5 h-full py-1 whitespace-nowrap">
              <button
                type="button"
                onClick={() => handleAllotment(row)}
                title="Fixed Booking Allotment"
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md border border-amber-500 text-amber-600 bg-white hover:bg-amber-500 hover:text-white transition-colors duration-150 cursor-pointer shadow-2xs shrink-0"
              >
                <HiOutlineClipboardCheck className="text-sm" />
                Allotment
              </button>

              <button
                type="button"
                onClick={() => handleReplaceCar(row)}
                title={
                  isReplaced
                    ? "Manage Replacement Car"
                    : "Replace Reserved Car"
                }
                className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md border transition-colors duration-150 cursor-pointer shadow-2xs shrink-0 ${
                  isReplaced
                    ? "border-[#7c3aed] bg-[#7c3aed] text-white hover:bg-[#6d28d9]"
                    : "border-[#7c3aed] text-[#7c3aed] bg-white hover:bg-[#7c3aed] hover:text-white"
                }`}
              >
                <MdSwapHoriz className="text-sm" />
                Replace Car
              </button>

              <button
                type="button"
                onClick={() => handleReplaceDriver(row)}
                title={
                  isDriverReplaced
                    ? "Manage Replacement Driver"
                    : "Replace Assigned Driver"
                }
                className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md border transition-colors duration-150 cursor-pointer shadow-2xs shrink-0 ${
                  isDriverReplaced
                    ? "border-[#0d9488] bg-[#0d9488] text-white hover:bg-[#0f766e]"
                    : "border-[#0d9488] text-[#0d9488] bg-white hover:bg-[#0d9488] hover:text-white"
                }`}
              >
                <MdSwapHoriz className="text-sm" />
                Replace Driver
              </button>

              <button
                type="button"
                onClick={() => handleOpenEdit(item)}
                title="Edit Fixed Booking"
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md border border-[#16a34a] text-[#16a34a] bg-white hover:bg-[#16a34a] hover:text-white transition-colors duration-150 cursor-pointer shadow-2xs shrink-0"
              >
                <BiSolidMessageSquareEdit className="text-sm" />
                Edit
              </button>

              <button
                type="button"
                onClick={() => handleOpenDelete(row)}
                title="Delete Fixed Booking"
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md border border-[#bf0300] text-[#bf0300] bg-white hover:bg-[#bf0300] hover:text-white transition-colors duration-150 cursor-pointer shadow-2xs shrink-0"
              >
                <MdDelete className="text-sm" />
                Delete
              </button>
            </div>
          );
        },
      },
    ],
    [
      handleAllotment,
      handleReplaceCar,
      handleReplaceDriver,
      handleOpenEdit,
      handleOpenDelete,
    ]
  );

  return (
    <div>
      <ToastContainer position="top-right" autoClose={3000} />

      <div className="wrapper_area my-0 mx-auto p-6 rounded-xl bg-white shadow-sm border border-gray-100">
        <div className="h-full">
          {/* Header Row */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-5">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center text-[#bf0300] shrink-0 border border-red-100">
                  <FaCalendarCheck className="text-base" />
                </div>
                <h2 className="text-2xl font-semibold text-gray-800">
                  Fixed Booking Management
                </h2>
              </div>
              <p className="text-sm text-gray-500 mt-1">
                Manage company-reserved cars, dedicated drivers, and fixed shift timings
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <div className="w-40 sm:w-48">
                <Select
                  sizing="sm"
                  value={selectedCompanyId}
                  onChange={(e) => setSelectedCompanyId(e.target.value)}
                  aria-label="Filter by Company"
                >
                  <option value="">All Companies</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.company_name || c.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="w-36 sm:w-44">
                <Select
                  sizing="sm"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by Status"
                >
                  <option value="">All Bookings</option>
                  <option value="current">Current Today</option>
                  <option value="active">Active Only</option>
                  <option value="inactive">Inactive / Expired</option>
                </Select>
              </div>

              <div className="w-56 sm:w-64">
                <TextInput
                  type="text"
                  icon={HiOutlineSearch}
                  placeholder="Quick search fixed bookings..."
                  value={quickFilterText}
                  onChange={(e) => setQuickFilterText(e.target.value)}
                  sizing="sm"
                />
              </div>

              <Button
                onClick={handleOpenCreate}
                className="bg-[#bf0300] hover:bg-[#a01618] px-4 py-1 text-white hover:text-white text-base font-semibold flex justify-center items-center rounded-md transition-colors duration-200 shadow-sm shrink-0 cursor-pointer"
              >
                <CgAdd className="text-[18px] mr-1.5" />
                Create Fixed Booking
              </Button>
            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-5">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
              <span className="text-[11px] font-semibold uppercase text-gray-400 block tracking-wider">
                Total Fixed Bookings
              </span>
              <span className="text-xl font-bold text-gray-800">
                {stats.total}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-green-50/60 border border-green-200/80">
              <span className="text-[11px] font-semibold uppercase text-green-700 tracking-wider flex items-center gap-1">
                <MdCheckCircle className="text-xs" />
                Active Reservations
              </span>
              <span className="text-xl font-bold text-green-700">
                {stats.active}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-indigo-50/60 border border-indigo-200/80">
              <span className="text-[11px] font-semibold uppercase text-[#536EFF] tracking-wider flex items-center gap-1">
                <RiSteering2Fill className="text-xs" />
                Car + Driver Allotted
              </span>
              <span className="text-xl font-bold text-[#536EFF]">
                {stats.allotted}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-purple-50/60 border border-purple-200/80">
              <span className="text-[11px] font-semibold uppercase text-[#7c3aed] tracking-wider flex items-center gap-1">
                <MdSwapHoriz className="text-sm" />
                Replaced Cars
              </span>
              <span className="text-xl font-bold text-[#7c3aed]">
                {stats.replaced}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-teal-50/60 border border-teal-200/80">
              <span className="text-[11px] font-semibold uppercase text-[#0d9488] tracking-wider flex items-center gap-1">
                <MdSwapHoriz className="text-sm" />
                Replaced Drivers
              </span>
              <span className="text-xl font-bold text-[#0d9488]">
                {stats.replacedDrivers}
              </span>
            </div>
          </div>

          {/* AG Grid Table */}
          <div className="ag-theme-alpine" style={{ width: "100%" }}>
            <AgGridReact
              ref={gridRef}
              rowData={rowData}
              columnDefs={columnDefs}
              quickFilterText={quickFilterText}
              pagination={true}
              paginationPageSize={10}
              domLayout="autoHeight"
              rowHeight={64}
              defaultColDef={{
                resizable: true,
              }}
              overlayNoRowsTemplate={
                '<span class="ag-overlay-no-rows-center font-medium text-gray-500">No Fixed Bookings Found. Click "+ Create Fixed Booking" to reserve a vehicle.</span>'
              }
            />
          </div>
        </div>
      </div>

      {openCreateModal && (
        <CreateFixedBookingModal
          isOpen={openCreateModal}
          onClose={() => setOpenCreateModal(false)}
          onCreated={() => fetchFixedBookings()}
        />
      )}

      {openEditModal && (
        <EditFixedBookingModal
          isOpen={openEditModal}
          onClose={() => {
            setOpenEditModal(false);
            setSelectedFixedBooking(null);
          }}
          fixedBooking={selectedFixedBooking}
          onUpdated={() => fetchFixedBookings()}
        />
      )}

      {openDeleteModal && (
        <DeleteFixedBookingModal
          isOpen={openDeleteModal}
          onClose={() => {
            setOpenDeleteModal(false);
            setSelectedFixedBooking(null);
          }}
          fixedBooking={selectedFixedBooking}
          onConfirm={handleConfirmDelete}
          loading={deleteLoading}
        />
      )}
    </div>
  );
};

export default FixedBooking;
