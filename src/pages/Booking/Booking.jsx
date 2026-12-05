import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { Button, Select, TextInput } from "flowbite-react";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { AgGridReact } from "ag-grid-react";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";

import { CgAdd } from "react-icons/cg";
import {
  HiOutlineSearch,
  HiOutlineUser,
  HiOutlineMail,
  HiOutlinePhone,
  HiOutlineCalendar,
  HiOutlineLocationMarker,
  HiOutlineClipboardCheck,
  HiOutlineClock,
  HiOutlineOfficeBuilding,
} from "react-icons/hi";
import {
  MdAirlineSeatReclineExtra,
  MdDelete,
  MdCheckCircle,
  MdDirectionsCar,
} from "react-icons/md";
import { RiSteering2Fill } from "react-icons/ri";
import { BiSolidMessageSquareEdit } from "react-icons/bi";
import { FaBookBookmark } from "react-icons/fa6";

import { useDispatch, useSelector } from "react-redux";
import {
  getAllBookings,
  deleteBooking,
} from "../../Reducer/BookingSlice";
import nodeApi from "../../store/nodeApi";

import CreateBookingModal from "./CreateBookingModal";
import EditBookingModal from "./EditBookingModal";
import DeleteBookingModal from "./DeleteBookingModal";
import BookingStatusToggle from "./BookingStatusToggle";

const Booking = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { bookings } = useSelector((state) => state?.booking || {});

  const gridRef = useRef(null);
  const [quickFilterText, setQuickFilterText] = useState("");
  const [companies, setCompanies] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");

  // Modals state
  const [openCreateModal, setOpenCreateModal] = useState(false);
  const [openEditModal, setOpenEditModal] = useState(false);
  const [openDeleteModal, setOpenDeleteModal] = useState(false);

  // Assigned transports map keyed by booking_id (array of active allotted rows per booking)
  const [allotmentsMap, setAllotmentsMap] = useState({});
  // Floating popover state for viewing all allotted vehicles & drivers
  const [allotmentPopover, setAllotmentPopover] = useState(null);

  // Selected booking for actions
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Fetch all assigned transports from backend (only active allotted rows status === 1)
  const fetchAllotments = useCallback(async () => {
    try {
      const res = await nodeApi.get("/booking-assign/get", {
        params: { status: 1 },
      });
      const list = Array.isArray(res?.data?.data) ? res.data.data : [];
      const map = {};
      list.forEach((assignment) => {
        if (
          assignment &&
          assignment.booking_id !== undefined &&
          assignment.booking_id !== null &&
          Number(assignment.status) === 1
        ) {
          if (!map[assignment.booking_id]) {
            map[assignment.booking_id] = [];
          }
          map[assignment.booking_id].push(assignment);
        }
      });
      setAllotmentsMap(map);
    } catch (err) {
      console.error("Error fetching assigned transports:", err);
    }
  }, []);

  const fetchBookings = useCallback(
    (companyIdOverride = selectedCompanyId) => {
      const params = { limit: 100 };
      if (companyIdOverride) {
        params.company_id = companyIdOverride;
      }
      dispatch(getAllBookings(params));
    },
    [dispatch, selectedCompanyId]
  );

  // Fetch companies for filter dropdown on mount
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
        console.error("Error fetching companies in Booking:", err);
      }
    };
    fetchCompanies();
    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch all bookings and allotments
  useEffect(() => {
    fetchBookings();
    fetchAllotments();
  }, [fetchBookings, fetchAllotments]);

  // Close allotment details popover on Escape, scroll, or resize
  useEffect(() => {
    if (!allotmentPopover) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setAllotmentPopover(null);
    };
    const handleScrollOrResize = () => setAllotmentPopover(null);

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [allotmentPopover]);

  const handleShowAllotmentPopup = useCallback((e, bookingRow, items) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const popoverWidth = 340;
    const popoverHeight = Math.min(90 + items.length * 64 + 45, 360);

    let left = rect.left;
    if (left + popoverWidth > window.innerWidth - 12) {
      left = window.innerWidth - popoverWidth - 12;
    }
    if (left < 12) left = 12;

    let top = rect.bottom + 6;
    if (top + popoverHeight > window.innerHeight - 12) {
      top = rect.top - popoverHeight - 6;
    }

    setAllotmentPopover({
      booking: bookingRow,
      items,
      top,
      left,
    });
  }, []);

  // Action handlers
  const handleOpenCreate = useCallback(() => {
    setOpenCreateModal(true);
  }, []);

  const handleOpenEdit = useCallback((item) => {
    setSelectedBooking(item);
    setOpenEditModal(true);
  }, []);

  const handleOpenDelete = useCallback((item) => {
    setSelectedBooking(item);
    setOpenDeleteModal(true);
  }, []);

  const handleAllotment = useCallback(
    (item) => {
      if (!item?.id) return;
      navigate(`/booking/allotment/${item.id}`, {
        state: { booking: item },
      });
    },
    [navigate]
  );

  const handleConfirmDelete = async () => {
    if (!selectedBooking?.id) return;
    setDeleteLoading(true);
    try {
      const res = await dispatch(deleteBooking(selectedBooking.id));
      if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
        toast.success(
          `Booking ${selectedBooking.booking_id || `#${selectedBooking.id}`} deleted successfully!`
        );
        setOpenDeleteModal(false);
        setSelectedBooking(null);
        fetchAllotments();
      } else {
        toast.error("Failed to delete booking.");
      }
    } catch (err) {
      console.error("Delete booking error:", err);
      toast.error("Failed to delete booking. Please try again.");
    } finally {
      setDeleteLoading(false);
    }
  };

  // Metrics for summary cards
  const stats = useMemo(() => {
    const list = Array.isArray(bookings) ? bookings : [];
    const total = list.length;
    const active = list.filter((b) => Number(b.status) !== 0).length;
    return { total, active };
  }, [bookings]);

  // Prepare AG Grid Row Data
  const rowData = useMemo(() => {
    if (!Array.isArray(bookings)) return [];
    return bookings.map((b) => {
      const companyObj = b.company || {};
      const guestObj = b.guest || {};
      const vehicleTypeObj = b.vehicleType || b.carType || {};
      const transportTypeObj = b.transportType || {};

      const companyId = b.company_id ?? companyObj.id ?? null;
      const companyName = companyObj.company_name || b.company_name || "—";
      const companyEmail = companyObj.company_email || b.company_email || "";

      const guestName =
        guestObj.guest_name || b.guest_name || "—";
      const mobile = guestObj.mobile || b.mobile || "—";
      const email = guestObj.email || b.email || "—";
      const vehicleTypeName =
        vehicleTypeObj.category_name ||
        b.vehicle_type_name ||
        b.car_type_name ||
        (typeof b.vehicle_type === "string" && isNaN(Number(b.vehicle_type)) ? b.vehicle_type : null) ||
        (typeof b.car_type === "string" && isNaN(Number(b.car_type)) ? b.car_type : null) ||
        "—";
      const transportTypeName =
        transportTypeObj.category_name ||
        b.transport_type_name ||
        (typeof b.transport_type === "string" && isNaN(Number(b.transport_type)) ? b.transport_type : null) ||
        "—";

      const allottedList = Array.isArray(allotmentsMap[b.id])
        ? allotmentsMap[b.id]
        : b.allotment
        ? Array.isArray(b.allotment)
          ? b.allotment
          : [b.allotment]
        : [];
      const isAllotted =
        allottedList.length > 0 ||
        Number(b.is_allot) === 1 ||
        b.is_allot === true;

      const allotmentItems = allottedList.map((a) => {
        const activeDriverAssign =
          (Array.isArray(a?.driverAssignments) &&
            (a.driverAssignments.find((da) => Number(da.status) !== 0) ||
              a.driverAssignments[0])) ||
          null;
        const driverObj = activeDriverAssign?.driver || a?.driver || null;
        const driverIdVal =
          activeDriverAssign?.driver_id ?? driverObj?.id ?? a?.driver_id ?? null;
        const driverName =
          driverObj?.driver_name ||
          driverObj?.name ||
          driverObj?.full_name ||
          (driverIdVal ? `Driver #${driverIdVal}` : "Not Assigned");
        const driverPhone =
          driverObj?.driver_phone ||
          driverObj?.phone ||
          driverObj?.mobile ||
          driverObj?.phone_number ||
          "";
        const vehicleNo =
          a?.vehicle?.vehicle_no ||
          a?.vehicle_no ||
          (a?.transport_id ? `Vehicle #${a.transport_id}` : "—");
        const transportLabel =
          a?.transport_type || a?.transport_type_name || "";

        return {
          id: a?.id,
          vehicleNo,
          transportLabel,
          driverName,
          driverPhone,
        };
      });

      const allotmentSummaryText =
        isAllotted && allotmentItems.length > 0
          ? `${allotmentItems.length} ${
              allotmentItems.length === 1 ? "Vehicle" : "Vehicles"
            }: ${allotmentItems
              .map((item) => `${item.vehicleNo} (${item.driverName})`)
              .join(", ")}`
          : isAllotted
          ? "Allotted"
          : "N/A";

      return {
        id: b.id,
        booking_id: b.booking_id || `BK-${b.id}`,
        company_id: companyId,
        company_name: companyName,
        company_email: companyEmail,
        company: companyObj,
        guest_id: b.guest_id || guestObj.id || b.id,
        guest_name: guestName,
        mobile,
        email,
        pickup_place: b.pickup_place || "—",
        date: b.date || "—",
        seat_require: b.seat_require || 1,
        vehicle_type: vehicleTypeName,
        vehicle_type_id: b.vehicle_type || b.car_type || vehicleTypeObj.id,
        car_type: vehicleTypeName,
        car_type_id: b.vehicle_type || b.car_type || vehicleTypeObj.id,
        transport_type: transportTypeName,
        transport_type_id: b.transport_type || transportTypeObj.id,
        is_allot: isAllotted,
        allotment_status: isAllotted ? "Allotted" : "Not Allotted",
        allotment_data: allottedList,
        allotment_items: allotmentItems,
        allotment_summary_text: allotmentSummaryText,
        status: Number(b.status) !== 0,
        raw: {
          ...b,
          company_id: companyId,
          company_name: companyName,
          company_email: companyEmail,
          company: companyObj,
          guest_name: guestName,
          mobile,
          email,
          vehicle_type: b.vehicle_type || b.car_type || vehicleTypeObj.id || vehicleTypeName,
          vehicle_type_id: b.vehicle_type || b.car_type || vehicleTypeObj.id,
          vehicle_type_name: vehicleTypeName,
          car_type: b.vehicle_type || b.car_type || vehicleTypeObj.id || vehicleTypeName,
          car_type_id: b.vehicle_type || b.car_type || vehicleTypeObj.id,
          car_type_name: vehicleTypeName,
          transport_type: b.transport_type || transportTypeObj.id || transportTypeName,
          transport_type_id: b.transport_type || transportTypeObj.id,
          transport_type_name: transportTypeName,
          vehicleType: vehicleTypeObj,
          transportType: transportTypeObj,
          allotment: allottedList,
          is_allot: isAllotted ? 1 : 0,
        },
      };
    });
  }, [bookings, allotmentsMap]);

  // Column Definitions
  const columnDefs = useMemo(
    () => [
      // 1. Guest Name
      {
        field: "guest_name",
        headerName: "GUEST NAME",
        sortable: true,
        filter: true,
        minWidth: 160,
        flex: 1.05,
        cellStyle: { paddingLeft: "12px", paddingRight: "8px" },
        cellRenderer: (params) => {
          const name = params?.value || "—";
          const initials = name
            .split(" ")
            .map((p) => p[0])
            .slice(0, 2)
            .join("")
            .toUpperCase();
          return (
            <div className="flex items-center gap-2.5 h-full py-1">
              <div className="w-8 h-8 rounded-full bg-red-50 text-[#bf0300] font-bold text-xs flex items-center justify-center shrink-0 border border-red-100 shadow-2xs">
                {initials || <HiOutlineUser />}
              </div>
              <span className="text-gray-800 font-semibold truncate capitalize text-sm">
                {name}
              </span>
            </div>
          );
        },
      },

      // 1.5 Company Name
      {
        field: "company_name",
        headerName: "COMPANY",
        sortable: true,
        filter: true,
        minWidth: 155,
        flex: 1.0,
        cellStyle: { paddingLeft: "10px", paddingRight: "8px" },
        cellRenderer: (params) => {
          const companyName = params?.value || "—";
          if (!companyName || companyName === "—") {
            return <span className="text-gray-400 font-medium">—</span>;
          }
          return (
            <div className="flex items-center gap-1.5 h-full py-1">
              <HiOutlineOfficeBuilding className="text-[#536EFF] text-sm shrink-0" />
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

      // 2. Phone Number (Separate column)
      {
        field: "mobile",
        headerName: "PHONE",
        sortable: true,
        filter: true,
        minWidth: 145,
        flex: 0.95,
        cellStyle: { paddingLeft: "10px", paddingRight: "8px" },
        cellRenderer: (params) => {
          const mobile = params?.value;
          if (!mobile || mobile === "—") {
            return <span className="text-gray-400 font-medium">—</span>;
          }
          return (
            <div className="flex items-center gap-1.5 h-full py-1">
              <HiOutlinePhone className="text-emerald-600 text-sm shrink-0" />
              <a
                href={`tel:${mobile}`}
                className="text-gray-800 hover:text-[#536EFF] text-xs font-semibold truncate hover:underline"
                title={`Call ${mobile}`}
              >
                {mobile}
              </a>
            </div>
          );
        },
      },

      // 3. Email (Separate column)
      {
        field: "email",
        headerName: "EMAIL",
        sortable: true,
        filter: true,
        minWidth: 175,
        flex: 1.15,
        cellStyle: { paddingLeft: "10px", paddingRight: "8px" },
        cellRenderer: (params) => {
          const email = params?.value;
          if (!email || email === "—") {
            return <span className="text-gray-400 font-medium">—</span>;
          }
          return (
            <div className="flex items-center gap-1.5 h-full py-1">
              <HiOutlineMail className="text-indigo-500 text-sm shrink-0" />
              <a
                href={`mailto:${email}`}
                className="text-gray-700 hover:text-[#536EFF] text-xs font-normal truncate hover:underline"
                title={`Send email to ${email}`}
              >
                {email}
              </a>
            </div>
          );
        },
      },

      // 4. Pickup Place
      {
        field: "pickup_place",
        headerName: "PICKUP PLACE",
        sortable: true,
        filter: true,
        minWidth: 175,
        flex: 1.15,
        cellStyle: { paddingLeft: "10px", paddingRight: "8px" },
        cellRenderer: (params) => {
          const place = params?.value || "—";
          return (
            <div className="flex items-center gap-1.5 h-full py-1">
              <HiOutlineLocationMarker className="text-[#bf0300] text-base shrink-0" />
              <span
                className="text-gray-700 text-xs font-medium truncate"
                title={place}
              >
                {place}
              </span>
            </div>
          );
        },
      },

      // 5. Travel Date
      {
        field: "date",
        headerName: "DATE",
        sortable: true,
        filter: true,
        minWidth: 120,
        flex: 0.8,
        cellStyle: { paddingLeft: "10px", paddingRight: "8px" },
        cellRenderer: (params) => {
          const raw = params?.value;
          let formatted = raw || "—";
          try {
            if (raw && raw !== "—") {
              const d = new Date(raw);
              if (!isNaN(d.getTime())) {
                formatted = d.toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                });
              }
            }
          } catch {
            formatted = raw;
          }
          return (
            <div className="flex items-center gap-1.5 h-full py-1">
              <HiOutlineCalendar className="text-gray-400 text-sm shrink-0" />
              <span className="text-gray-800 text-xs font-semibold whitespace-nowrap">
                {formatted}
              </span>
            </div>
          );
        },
      },

      // 6. Vehicle Type
      {
        field: "vehicle_type",
        headerName: "VEHICLE TYPE",
        sortable: true,
        filter: true,
        minWidth: 135,
        flex: 1.0,
        cellStyle: { paddingLeft: "10px", paddingRight: "8px" },
        cellRenderer: (params) => {
          const vehicle =
            params?.value ||
            params?.data?.vehicle_type ||
            params?.data?.car_type ||
            "—";
          return (
            <div className="flex items-center h-full py-1">
              <span
                className="text-xs font-medium text-gray-800 truncate"
                title={vehicle}
              >
                {vehicle}
              </span>
            </div>
          );
        },
      },

      // 7. Seat No
      {
        field: "seat_require",
        headerName: "SEAT NO",
        sortable: true,
        filter: true,
        minWidth: 105,
        flex: 0.75,
        cellStyle: { paddingLeft: "10px", paddingRight: "8px" },
        cellRenderer: (params) => {
          const seats = params?.value ?? 1;
          return (
            <div className="flex items-center gap-1 h-full py-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-slate-100 text-slate-800 border border-slate-300 shadow-2xs shrink-0">
                <MdAirlineSeatReclineExtra className="text-xs text-[#536EFF]" />
                {seats} {Number(seats) === 1 ? "Seat" : "Seats"}
              </span>
            </div>
          );
        },
      },

      // 8. Transport Type
      {
        field: "transport_type",
        headerName: "TRANSPORT TYPE",
        sortable: true,
        filter: true,
        minWidth: 130,
        flex: 0.9,
        cellStyle: { paddingLeft: "10px", paddingRight: "8px" },
        cellRenderer: (params) => {
          const type = params?.value || "—";
          return (
            <div className="flex items-center h-full py-1">
              <span
                className="text-xs font-medium text-gray-700 truncate"
                title={type}
              >
                {type}
              </span>
            </div>
          );
        },
      },

      // 9. Allotment Status
      {
        field: "allotment_status",
        headerName: "ALLOTMENT",
        sortable: true,
        filter: true,
        minWidth: 140,
        flex: 0.95,
        cellStyle: { paddingLeft: "10px", paddingRight: "8px" },
        cellRenderer: (params) => {
          const isAllotted = Boolean(params?.data?.is_allot);
          const allotData = params?.data?.allotment_data;
          const allotList = Array.isArray(allotData)
            ? allotData
            : allotData
            ? [allotData]
            : [];
          const detailText = allotList
            .map((a) => {
              const vehicleNo = a?.vehicle?.vehicle_no;
              const transLabel = a?.transport_type || a?.transport_type_name;
              const driverName = a?.driverAssignments?.[0]?.driver?.driver_name;
              return [vehicleNo, transLabel, driverName]
                .filter(Boolean)
                .join(" • ");
            })
            .filter(Boolean)
            .join(" | ");
          const tooltip = isAllotted && detailText
            ? `Allotted: ${detailText}`
            : isAllotted
            ? "Allotted"
            : "Not allotted yet";

          return (
            <div className="flex items-center h-full py-1" title={tooltip}>
              {isAllotted ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-50 text-green-700 border border-green-200 whitespace-nowrap">
                  <MdCheckCircle className="text-xs shrink-0" />
                  {allotList.length > 1
                    ? `Allotted (${allotList.length})`
                    : "Allotted"}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap">
                  <HiOutlineClock className="text-xs shrink-0" />
                  Not Allotted
                </span>
              )}
            </div>
          );
        },
      },

      // 9.5 Allotted Vehicles & Drivers Details
      {
        field: "allotment_summary_text",
        headerName: "ALLOTTED DETAILS",
        sortable: true,
        filter: true,
        minWidth: 255,
        flex: 1.55,
        cellStyle: {
          paddingLeft: "10px",
          paddingRight: "8px",
          lineHeight: "normal",
          display: "flex",
          alignItems: "center",
        },
        cellRenderer: (params) => {
          const row = params?.data;
          const isAllotted = Boolean(row?.is_allot);
          const items = Array.isArray(row?.allotment_items)
            ? row.allotment_items
            : [];

          if (!isAllotted || items.length === 0) {
            return (
              <div className="flex items-center h-full leading-none">
                <span className="inline-flex items-center bg-gray-100 text-gray-500 font-semibold text-[11px] leading-none px-2.5 py-1 rounded border border-gray-200">
                  N/A
                </span>
              </div>
            );
          }

          const firstItem = items[0];
          const vehicleCount = items.length;
          const tooltip = items
            .map(
              (item, idx) =>
                `${idx + 1}. ${item.vehicleNo}${
                  item.transportLabel ? ` (${item.transportLabel})` : ""
                } — Driver: ${item.driverName}${
                  item.driverPhone ? ` (${item.driverPhone})` : ""
                }`
            )
            .join("\n");

          return (
            <div
              className="flex flex-col justify-center w-full gap-1 leading-tight min-w-0"
              title={tooltip}
            >
              <div className="flex items-center gap-1.5 min-w-0 leading-none">
                <button
                  type="button"
                  onClick={(e) => handleShowAllotmentPopup(e, row, items)}
                  title="Click to view allotted vehicle & driver details"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] leading-none font-bold bg-indigo-50 text-[#536EFF] border border-indigo-200 hover:bg-[#536EFF] hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <MdDirectionsCar className="text-xs shrink-0" />
                  <span>
                    {vehicleCount} {vehicleCount === 1 ? "Car" : "Cars"}
                  </span>
                </button>
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] leading-none font-mono font-bold bg-slate-100 text-slate-800 border border-slate-300 uppercase truncate max-w-[115px]">
                  {firstItem.vehicleNo}
                </span>
                {vehicleCount > 1 && (
                  <button
                    type="button"
                    onClick={(e) => handleShowAllotmentPopup(e, row, items)}
                    title={`Click to view all ${vehicleCount} allotted vehicles & drivers`}
                    className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] leading-none font-bold bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-500 hover:text-white transition-colors cursor-pointer shrink-0"
                  >
                    +{vehicleCount - 1} more
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 text-xs leading-tight text-gray-700 min-w-0">
                <RiSteering2Fill className="text-emerald-600 text-xs shrink-0" />
                <span className="font-semibold text-gray-800 truncate capitalize">
                  {firstItem.driverName}
                </span>
                {vehicleCount === 1 && firstItem.driverPhone && (
                  <span className="text-[11px] text-gray-500 truncate shrink-0">
                    ({firstItem.driverPhone})
                  </span>
                )}
              </div>
            </div>
          );
        },
      },

      // 10. Status
      {
        field: "status",
        headerName: "STATUS",
        sortable: true,
        filter: false,
        minWidth: 135,
        flex: 0.8,
        cellStyle: { paddingLeft: "10px", paddingRight: "8px" },
        cellRenderer: BookingStatusToggle,
      },

      // 10. Actions
      {
        headerName: "ACTIONS",
        field: "actions",
        minWidth: 265,
        flex: 1.35,
        sortable: false,
        filter: false,
        cellStyle: { paddingLeft: "8px", paddingRight: "10px" },
        cellRenderer: (params) => {
          const item = params?.data?.raw
            ? { ...params.data, ...params.data.raw }
            : params?.data;
          return (
            <div className="flex items-center gap-1.5 h-full py-1 whitespace-nowrap">
              {/* Booking Allotment */}
              <button
                type="button"
                onClick={() => handleAllotment(item)}
                title="Booking Allotment"
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md border border-amber-500 text-amber-600 bg-white hover:bg-amber-500 hover:text-white transition-colors duration-150 cursor-pointer shadow-2xs shrink-0"
              >
                <HiOutlineClipboardCheck className="text-sm" />
                Allotment
              </button>

              {/* Edit Booking */}
              <button
                type="button"
                onClick={() => handleOpenEdit(item)}
                title="Edit Booking"
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md border border-[#16a34a] text-[#16a34a] bg-white hover:bg-[#16a34a] hover:text-white transition-colors duration-150 cursor-pointer shadow-2xs shrink-0"
              >
                <BiSolidMessageSquareEdit className="text-sm" />
                Edit
              </button>

              {/* Delete Booking */}
              <button
                type="button"
                onClick={() => handleOpenDelete(item)}
                title="Delete Booking"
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
    [handleOpenEdit, handleOpenDelete, handleAllotment, handleShowAllotmentPopup]
  );

  return (
    <div>
      <ToastContainer position="top-right" autoClose={3000} />

      {/* Main Card */}
      <div className="wrapper_area my-0 mx-auto p-6 rounded-xl bg-white shadow-sm border border-gray-100">
        <div className="h-full">
          {/* Header Row */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-5">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center text-[#bf0300] shrink-0 border border-red-100">
                  <FaBookBookmark className="text-base" />
                </div>
                <h2 className="text-2xl font-semibold text-gray-800">
                  Booking Management
                </h2>
              </div>
              <p className="text-sm text-gray-500 mt-1">
                Manage guest bookings, schedules, and transport requirements
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <div className="w-44 sm:w-52">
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

              <div className="w-56 sm:w-64">
                <TextInput
                  type="text"
                  icon={HiOutlineSearch}
                  placeholder="Quick search bookings..."
                  value={quickFilterText}
                  onChange={(e) => setQuickFilterText(e.target.value)}
                  sizing="sm"
                />
              </div>

              {/* + Create Booking Button */}
              <Button
                onClick={handleOpenCreate}
                className="bg-[#bf0300] hover:bg-[#a01618] px-4 py-1 text-white hover:text-white text-base font-semibold flex justify-center items-center rounded-md transition-colors duration-200 shadow-sm shrink-0 cursor-pointer"
              >
                <CgAdd className="text-[18px] mr-1.5" />
                Create Booking
              </Button>
            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
              <span className="text-[11px] font-semibold uppercase text-gray-400 block tracking-wider">
                Total Bookings
              </span>
              <span className="text-xl font-bold text-gray-800">
                {stats.total}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-green-50/60 border border-green-200/80">
              <span className="text-[11px] font-semibold uppercase text-green-700 block tracking-wider flex items-center gap-1">
                <MdCheckCircle className="text-xs" />
                Active
              </span>
              <span className="text-xl font-bold text-green-700">
                {stats.active}
              </span>
            </div>
          </div>

          {/* AG Grid Table */}
          <div
            className="ag-theme-alpine"
            style={{ width: "100%" }}
          >
            <AgGridReact
              ref={gridRef}
              rowData={rowData}
              columnDefs={columnDefs}
              quickFilterText={quickFilterText}
              pagination={true}
              paginationPageSize={10}
              domLayout="autoHeight"
              rowHeight={60}
              defaultColDef={{
                resizable: true,
              }}
              overlayNoRowsTemplate={
                '<span class="ag-overlay-no-rows-center font-medium text-gray-500">No Bookings Found. Click "+ Create Booking" to add one.</span>'
              }
            />
          </div>
        </div>
      </div>

      {/* 1. Create Booking Modal */}
      {openCreateModal && (
        <CreateBookingModal
          isOpen={openCreateModal}
          onClose={() => setOpenCreateModal(false)}
          onBookingCreated={() => {
            fetchBookings();
            fetchAllotments();
          }}
        />
      )}

      {/* 2. Edit Booking Modal */}
      {openEditModal && (
        <EditBookingModal
          isOpen={openEditModal}
          onClose={() => {
            setOpenEditModal(false);
            setSelectedBooking(null);
          }}
          booking={selectedBooking}
          onBookingUpdated={() => {
            fetchBookings();
            fetchAllotments();
          }}
        />
      )}

      {/* 3. Delete Booking Modal */}
      {openDeleteModal && (
        <DeleteBookingModal
          isOpen={openDeleteModal}
          onClose={() => {
            setOpenDeleteModal(false);
            setSelectedBooking(null);
          }}
          booking={selectedBooking}
          onConfirm={handleConfirmDelete}
          loading={deleteLoading}
        />
      )}

      {/* 4. Floating Popover for All Allotted Vehicles & Drivers */}
      {allotmentPopover &&
        createPortal(
          <div
            className="fixed inset-0 z-50 pointer-events-auto"
            onClick={() => setAllotmentPopover(null)}
          >
            <div
              className="absolute bg-white rounded-xl shadow-2xl border border-gray-200 p-3.5 min-w-[310px] max-w-[360px] z-50 text-left"
              style={{
                top: allotmentPopover.top,
                left: allotmentPopover.left,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-md bg-indigo-50 flex items-center justify-center text-[#536EFF]">
                    <MdDirectionsCar className="text-base" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-gray-800 block leading-tight">
                      Allotted Vehicles &amp; Drivers ({allotmentPopover.items.length})
                    </span>
                    <span className="text-[11px] text-gray-500 capitalize block truncate max-w-[210px]">
                      {allotmentPopover.booking?.booking_id} •{" "}
                      {allotmentPopover.booking?.guest_name || "—"}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAllotmentPopover(null)}
                  className="text-gray-400 hover:text-gray-600 rounded-md p-1 cursor-pointer text-xs font-bold leading-none hover:bg-gray-100 transition"
                >
                  ✕
                </button>
              </div>

              <div className="flex flex-col gap-2 max-h-60 overflow-y-auto pr-1">
                {allotmentPopover.items.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-bold bg-white text-slate-900 border border-slate-300 shadow-2xs uppercase">
                        {item.vehicleNo}
                      </span>
                      {item.transportLabel && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-[#536EFF] border border-indigo-100">
                          {item.transportLabel}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-gray-700 pt-0.5">
                      <RiSteering2Fill className="text-emerald-600 text-sm shrink-0" />
                      <span className="font-semibold capitalize truncate">
                        {item.driverName}
                      </span>
                      {item.driverPhone && (
                        <span className="text-[11px] text-gray-400 shrink-0">
                          ({item.driverPhone})
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2.5 mt-2.5 border-t border-gray-100 flex items-center justify-between">
                <span className="text-[11px] text-gray-400 font-medium">
                  Total Vehicles: {allotmentPopover.items.length}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const target = allotmentPopover.booking?.raw
                      ? {
                          ...allotmentPopover.booking,
                          ...allotmentPopover.booking.raw,
                        }
                      : allotmentPopover.booking;
                    setAllotmentPopover(null);
                    handleAllotment(target);
                  }}
                  className="text-xs font-semibold text-[#536EFF] hover:text-[#3e56db] hover:underline cursor-pointer flex items-center gap-1"
                >
                  Manage Allotment →
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default Booking;
