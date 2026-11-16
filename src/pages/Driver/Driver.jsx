import React, { useState, useRef, useMemo, useEffect, useCallback } from "react";
import { Button, TextInput, Select } from "flowbite-react";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { AgGridReact } from "ag-grid-react";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";
import { BiSolidMessageSquareEdit } from "react-icons/bi";
import {
  MdDelete,
  MdViewModule,
  MdViewList,
  MdRefresh,
  MdPhotoCamera,
} from "react-icons/md";
import { CgAdd } from "react-icons/cg";
import { BsEye } from "react-icons/bs";
import {
  HiOutlineSearch,
  HiOutlinePhone,
  HiOutlineMail,
  HiOutlineUser,
} from "react-icons/hi";
import { useDispatch, useSelector } from "react-redux";

import {
  getAllDrivers,
  deleteDriver,
  toggleDriverStatus,
} from "../../Reducer/DriverSlice";

import AddDriverModal from "./AddDriverModal";
import EditDriverModal from "./EditDriverModal";
import DeleteDriverModal from "./DeleteDriverModal";
import DriverDetailsModal from "./DriverDetailsModal";
import StatusToggleRendererDriver from "./StatusToggleRendererDriver";
import DriverPhotoModal from "./DriverPhotoModal";
import { getDriverPhoto } from "./driverPhotoHelper";

const Driver = () => {
  const dispatch = useDispatch();
  const { driverList, loading } = useSelector((state) => state.driver);

  const gridRef = useRef(null);
  const hasFetchedRef = useRef(false);

  // View mode switcher: 'cards' vs 'table' (Cards view by default)
  const [viewMode, setViewMode] = useState("cards");

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Pagination for Card View
  const [currentPage, setCurrentPage] = useState(1);
  const CARDS_PER_PAGE = 8;

  // Local drivers list synced with Redux store
  const [drivers, setDrivers] = useState([]);

  // Modal controls
  const [openAddModal, setOpenAddModal] = useState(false);
  const [openEditModal, setOpenEditModal] = useState(false);
  const [openDeleteModal, setOpenDeleteModal] = useState(false);
  const [openDetailsModal, setOpenDetailsModal] = useState(false);

  // Selected driver for view/edit/delete
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Driver Profile Photo Modal state
  const [openPhotoModal, setOpenPhotoModal] = useState(false);
  const [photoDriver, setPhotoDriver] = useState(null);
  const [photoVersion, setPhotoVersion] = useState(0);

  // Listen to photo storage events so UI updates instantly
  useEffect(() => {
    const handlePhotoChange = () => setPhotoVersion((v) => v + 1);
    window.addEventListener("boroma_driver_photo_updated", handlePhotoChange);
    window.addEventListener("boroma_driver_photo_deleted", handlePhotoChange);
    return () => {
      window.removeEventListener("boroma_driver_photo_updated", handlePhotoChange);
      window.removeEventListener("boroma_driver_photo_deleted", handlePhotoChange);
    };
  }, []);

  /**
   * 1. Initial Data Fetch
   */
  useEffect(() => {
    if (!hasFetchedRef.current) {
      hasFetchedRef.current = true;
      dispatch(getAllDrivers());
    }
  }, [dispatch]);

  /**
   * 2. Sync with Redux driverList
   */
  useEffect(() => {
    if (Array.isArray(driverList)) {
      setDrivers(driverList);
    }
  }, [driverList]);

  // Handlers for modal triggers
  const handleOpenDetails = useCallback((driver) => {
    setSelectedDriver(driver);
    setOpenDetailsModal(true);
  }, []);

  const handleOpenEdit = useCallback((driver) => {
    setSelectedDriver(driver);
    setOpenEditModal(true);
  }, []);

  const handleOpenDelete = useCallback((driver) => {
    setSelectedDriver(driver);
    setOpenDeleteModal(true);
  }, []);

  // Handler for status toggle (used by both cards and table view)
  const handleToggleStatus = useCallback(
    async (driver) => {
      const driverId = driver.id;
      const currentStatus = driver.status === 1 || driver.status === true;
      const newStatus = !currentStatus;
      const numericStatus = newStatus ? 1 : 0;

      // Optimistic update
      setDrivers((prev) =>
        prev.map((d) => (d.id === driverId ? { ...d, status: numericStatus } : d))
      );

      try {
        const res = await dispatch(toggleDriverStatus(driverId));
        if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.status === 200) {
          toast.info(
            `Driver "${driver.driver_name || driver.name}" status updated to ${
              newStatus ? "Active" : "Inactive"
            }`
          );
        } else {
          toast.error("Failed to update status");
          // Revert
          setDrivers((prev) =>
            prev.map((d) =>
              d.id === driverId ? { ...d, status: currentStatus ? 1 : 0 } : d
            )
          );
        }
      } catch (err) {
        console.error("Toggle driver status error:", err);
        // Revert
        setDrivers((prev) =>
          prev.map((d) =>
            d.id === driverId ? { ...d, status: currentStatus ? 1 : 0 } : d
          )
        );
      }
    },
    [dispatch]
  );

  // Confirm delete handler
  const handleConfirmDelete = async () => {
    if (!selectedDriver?.id) return;
    setDeleteLoading(true);

    try {
      const res = await dispatch(deleteDriver(selectedDriver.id));
      if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.status === 200) {
        toast.success(
          `Driver "${
            selectedDriver.driver_name || selectedDriver.name
          }" deleted successfully!`
        );
        setOpenDeleteModal(false);
        setSelectedDriver(null);
      } else {
        toast.error(res?.payload?.message || "Failed to delete driver.");
      }
    } catch (err) {
      console.error("Delete driver error:", err);
      toast.error("Failed to delete driver.");
    } finally {
      setDeleteLoading(false);
    }
  };

  /**
   * Filtered drivers list
   */
  const filteredDrivers = useMemo(() => {
    return drivers.filter((d) => {
      // Status filter
      if (statusFilter === "1") {
        if (d.status !== 1 && d.status !== true) return false;
      } else if (statusFilter === "0") {
        if (d.status !== 0 && d.status !== false) return false;
      }

      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const name = (d.driver_name || d.name || "").toLowerCase();
        const phone = (d.driver_phone || d.phone || d.phone_number || "").toLowerCase();
        const email = (d.driver_email || d.email || "").toLowerCase();
        if (
          !name.includes(q) &&
          !phone.includes(q) &&
          !email.includes(q)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [drivers, statusFilter, searchQuery]);

  // Active drivers count
  const activeCount = useMemo(() => {
    return drivers.filter((d) => d.status === 1 || d.status === true).length;
  }, [drivers]);

  // Paginated cards for card view
  const totalPages = Math.ceil(filteredDrivers.length / CARDS_PER_PAGE) || 1;
  const paginatedCards = useMemo(() => {
    const start = (currentPage - 1) * CARDS_PER_PAGE;
    return filteredDrivers.slice(start, start + CARDS_PER_PAGE);
  }, [filteredDrivers, currentPage]);

  /**
   * AG Grid Column Definitions
   */
  const columnDefs = useMemo(
    () => [
      {
        headerName: "#",
        valueGetter: (params) => (params.node?.rowIndex ?? 0) + 1,
        width: 70,
        minWidth: 60,
        maxWidth: 80,
        sortable: false,
        filter: false,
        cellClass: "font-semibold text-gray-500",
      },
      {
        field: "driver_name",
        headerName: "DRIVER NAME",
        sortable: true,
        filter: true,
        minWidth: 240,
        flex: 1.5,
        cellRenderer: (params) => {
          const item = params?.data?.raw || params?.data;
          const name = item?.driver_name || item?.name || "—";
          const initials =
            name
              .split(" ")
              .map((w) => w[0])
              .filter(Boolean)
              .slice(0, 2)
              .join("")
              .toUpperCase() || "D";
          const photo = getDriverPhoto(item);

          return (
            <div
              className="flex items-center gap-3 h-full py-1 cursor-pointer"
              onClick={() => handleOpenDetails(item)}
              title="Click to view driver details"
            >
              {photo ? (
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    setPhotoDriver(item);
                    setOpenPhotoModal(true);
                  }}
                  title="Click to view/change/delete driver photo"
                  className="w-11 h-11 rounded-full overflow-hidden border border-gray-200 shrink-0 shadow-2xs hover:ring-2 hover:ring-[#536EFF] transition cursor-pointer"
                >
                  <img
                    src={photo}
                    alt={name}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    setPhotoDriver(item);
                    setOpenPhotoModal(true);
                  }}
                  title="Click to upload driver photo"
                  className="w-11 h-11 rounded-full bg-gradient-to-br from-[#800a08] to-[#c7110e] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs hover:ring-2 hover:ring-red-400 transition cursor-pointer"
                >
                  {initials}
                </div>
              )}
              <div className="flex flex-col justify-center">
                <span className="font-bold text-gray-800 text-sm hover:text-[#bf0300] transition-colors leading-tight">
                  {name}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        field: "driver_phone",
        headerName: "PHONE NUMBER",
        sortable: true,
        filter: true,
        minWidth: 180,
        flex: 1.2,
        cellRenderer: (params) => {
          const item = params?.data?.raw || params?.data;
          const phone = item?.driver_phone || item?.phone || item?.phone_number;
          if (!phone) {
            return <span className="text-gray-400 font-medium">—</span>;
          }
          return (
            <div className="flex items-center gap-2 h-full py-1">
              <HiOutlinePhone className="text-green-600 text-base shrink-0" />
              <a
                href={`tel:${phone}`}
                className="font-mono text-gray-700 font-semibold hover:text-[#536EFF] hover:underline"
              >
                +91 {phone}
              </a>
            </div>
          );
        },
      },
      {
        field: "driver_email",
        headerName: "EMAIL",
        sortable: true,
        filter: true,
        minWidth: 220,
        flex: 1.3,
        cellRenderer: (params) => {
          const item = params?.data?.raw || params?.data;
          const email = item?.driver_email || item?.email;
          if (!email) {
            return <span className="text-gray-400 font-medium text-xs">Not provided</span>;
          }
          return (
            <div className="flex items-center gap-2 h-full py-1">
              <HiOutlineMail className="text-indigo-500 text-base shrink-0" />
              <a
                href={`mailto:${email}`}
                className="text-gray-700 text-xs font-medium hover:text-[#536EFF] hover:underline truncate max-w-[190px]"
                title={email}
              >
                {email}
              </a>
            </div>
          );
        },
      },
      {
        field: "status",
        headerName: "STATUS",
        sortable: true,
        filter: false,
        minWidth: 150,
        cellRenderer: StatusToggleRendererDriver,
      },
      {
        headerName: "ACTIONS",
        field: "actions",
        minWidth: 270,
        flex: 1.2,
        sortable: false,
        filter: false,
        cellRenderer: (params) => {
          const item = params?.data?.raw || params?.data;
          return (
            <div className="flex items-center gap-2 h-full py-1 pr-4">
              {/* View button */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenDetails(item);
                }}
                title="View Driver Details & Documents"
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md border border-[#0284c7] text-[#0284c7] bg-white hover:bg-[#0284c7] hover:text-white transition-colors duration-150 cursor-pointer shadow-xs shrink-0"
              >
                <BsEye className="text-[17px]" />
                View
              </button>

              {/* Edit button */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenEdit(item);
                }}
                title="Edit Driver"
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md border border-[#536EFF] text-[#536EFF] bg-white hover:bg-[#536EFF] hover:text-white transition-colors duration-150 cursor-pointer shadow-xs shrink-0"
              >
                <BiSolidMessageSquareEdit className="text-base" />
                Edit
              </button>

              {/* Delete button */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenDelete(item);
                }}
                title="Delete Driver"
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md border border-[#bf0300] text-[#bf0300] bg-white hover:bg-[#bf0300] hover:text-white transition-colors duration-150 cursor-pointer shadow-xs shrink-0"
              >
                <MdDelete className="text-base" />
                Delete
              </button>
            </div>
          );
        },
      },
    ],
    [handleOpenDetails, handleOpenEdit, handleOpenDelete, photoVersion]
  );

  // Table row data
  const rowData = useMemo(() => {
    return filteredDrivers.map((driver) => ({
      ...driver,
      onStatusToggle: () => handleToggleStatus(driver),
      raw: driver,
    }));
  }, [filteredDrivers, handleToggleStatus]);

  return (
    <div>
      <ToastContainer position="top-right" autoClose={3000} />

      {/* Main Container */}
      <div className="wrapper_area my-0 mx-auto p-6 rounded-2xl bg-white shadow-sm border border-gray-100">
        <div className="h-full">
          {/* Header Row: Title & Stats on Left, Add Driver & View Switcher on Right */}
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6 pb-5 border-b border-gray-100">
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-2xl font-bold text-gray-800 tracking-tight">
                  Driver Management
                </h2>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-red-50 text-[#bf0300] border border-red-100">
                  {drivers.length} Drivers
                </span>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-100">
                  {activeCount} Active
                </span>
              </div>
              <p className="text-sm text-gray-500 mt-1">
                Manage registered drivers, contact credentials, active status, and compliance documents
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
              {/* View Switcher (Cards vs Table) */}
              <div className="inline-flex items-center p-1 bg-gray-100 rounded-lg border border-gray-200">
                <button
                  type="button"
                  onClick={() => setViewMode("cards")}
                  title="Card Grid View"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer ${
                    viewMode === "cards"
                      ? "bg-white text-gray-900 shadow-xs"
                      : "text-gray-500 hover:text-gray-800"
                  }`}
                >
                  <MdViewModule className="text-base" />
                  Cards
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  title="Table View"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer ${
                    viewMode === "table"
                      ? "bg-white text-gray-900 shadow-xs"
                      : "text-gray-500 hover:text-gray-800"
                  }`}
                >
                  <MdViewList className="text-base" />
                  Table
                </button>
              </div>

              {/* Refresh button */}
              <button
                type="button"
                onClick={() => dispatch(getAllDrivers())}
                title="Refresh drivers list"
                className="p-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer"
              >
                <MdRefresh className="text-lg" />
              </button>

              {/* Add Driver Button */}
              <Button
                onClick={() => setOpenAddModal(true)}
                className="bg-[#bf0300] hover:bg-[#a01618] px-4 py-1 text-white hover:text-white text-sm font-semibold flex justify-center items-center rounded-lg transition-colors duration-200 shadow-xs shrink-0 cursor-pointer"
              >
                <CgAdd className="text-lg mr-1.5" />
                Add Driver
              </Button>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-6 bg-gray-50/70 p-3 rounded-xl border border-gray-100">
            <div className="flex-1 max-w-md">
              <TextInput
                type="text"
                icon={HiOutlineSearch}
                sizing="sm"
                placeholder="Search by name, phone, or email..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Status Filter */}
              <Select
                sizing="sm"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="text-xs"
              >
                <option value="all">All Status</option>
                <option value="1">Active Drivers</option>
                <option value="0">Inactive Drivers</option>
              </Select>
            </div>
          </div>

          {/* Content Area: Cards View OR Table View */}
          {viewMode === "cards" ? (
            <div>
              {loading && drivers.length === 0 ? (
                <div className="py-20 flex flex-col items-center justify-center text-gray-400">
                  <div className="w-10 h-10 border-3 border-red-200 border-t-[#bf0300] rounded-full animate-spin mb-3" />
                  <p className="text-sm font-semibold">Loading drivers...</p>
                </div>
              ) : filteredDrivers.length === 0 ? (
                <div className="py-20 border-2 border-dashed border-gray-200 rounded-2xl flex flex-col items-center justify-center text-center p-6 bg-gray-50/40">
                  <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center text-[#bf0300] mb-3">
                    <HiOutlineUser className="text-3xl" />
                  </div>
                  <h3 className="text-base font-bold text-gray-800">
                    No Drivers Found
                  </h3>
                  <p className="text-xs text-gray-400 mt-1 max-w-sm">
                    {searchQuery || statusFilter !== "all"
                      ? "No drivers match the selected filters. Try clearing your search query."
                      : "Start by clicking '+ Add Driver' above to register your first driver."}
                  </p>
                  <Button
                    onClick={() => setOpenAddModal(true)}
                    className="mt-4 bg-[#bf0300] hover:bg-[#a01618] text-xs font-semibold px-4 py-1"
                  >
                    + Add Driver
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {paginatedCards.map((d) => {
                    const isActive = d.status === 1 || d.status === true;
                    const driverName = d.driver_name || d.name || "—";
                    const driverPhone = d.driver_phone || d.phone || d.phone_number;
                    const driverEmail = d.driver_email || d.email;
                    const initials = driverName
                      .split(" ")
                      .map((w) => w[0])
                      .filter(Boolean)
                      .slice(0, 2)
                      .join("")
                      .toUpperCase() || "D";
                    const driverPhoto = getDriverPhoto(d);

                    return (
                      <div
                        key={d.id}
                        className="group bg-white rounded-2xl border border-gray-200/90 shadow-sm hover:shadow-xl hover:border-red-200 transition-all duration-200 flex flex-col overflow-hidden"
                      >
                        {/* Card Top: Boroma Theme Brand Gradient Banner & Avatar */}
                        <div className="relative h-36 w-full bg-gradient-to-r from-[#4f0605] via-[#780a08] to-[#9e100d] p-4 flex flex-col justify-between overflow-hidden">
                          {/* Decorative subtle circles matching brand */}
                          <div className="absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-white/10 pointer-events-none" />
                          <div className="absolute right-12 -top-6 w-20 h-20 rounded-full bg-white/5 pointer-events-none" />

                          {/* Top row: Status toggle switch on right */}
                          <div className="flex items-center justify-end z-10">
                            {/* Status switch */}
                            <div className="bg-white/95 px-2.5 py-0.5 rounded-full shadow-sm backdrop-blur-xs flex items-center gap-1.5 border border-gray-100">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleStatus(d);
                                }}
                                title={isActive ? "Click to Deactivate" : "Click to Activate"}
                                className={`w-8 h-4.5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${
                                  isActive ? "bg-green-500" : "bg-gray-300"
                                }`}
                              >
                                <div
                                  className={`bg-white w-3.5 h-3.5 rounded-full shadow-xs transform transition-transform ${
                                    isActive ? "translate-x-3.5" : "translate-x-0"
                                  }`}
                                />
                              </button>
                              <span
                                className={`text-[10px] font-bold ${
                                  isActive ? "text-green-700" : "text-gray-500"
                                }`}
                              >
                                {isActive ? "Active" : "Inactive"}
                              </span>
                            </div>
                          </div>

                          {/* Avatar positioned over the bottom edge - Clickable to Upload / Edit / Delete Profile Photo */}
                          <div className="flex items-center gap-3 z-10">
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                setPhotoDriver(d);
                                setOpenPhotoModal(true);
                              }}
                              title={
                                driverPhoto
                                  ? "Click to view, change, or remove driver photo"
                                  : "Click to upload driver profile photo"
                              }
                              className="group/avatar relative w-20 h-20 cursor-pointer shrink-0"
                            >
                              {/* Avatar Circle (Image or Initials - Clean, no text overlay) */}
                              <div className="w-20 h-20 rounded-full border-2 border-white shadow-md overflow-hidden bg-gradient-to-br from-[#800a08] to-[#c7110e] flex items-center justify-center text-white font-bold text-xl relative">
                                {driverPhoto ? (
                                  <img
                                    src={driverPhoto}
                                    alt={driverName}
                                    className="w-full h-full object-cover transition-transform duration-200 group-hover/avatar:scale-105"
                                  />
                                ) : (
                                  <span>{initials}</span>
                                )}
                              </div>

                              {/* Prominent Camera Badge (Click to open photo upload/edit/delete modal) */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPhotoDriver(d);
                                  setOpenPhotoModal(true);
                                }}
                                className={`absolute bottom-0 right-0 w-7 h-7 rounded-full flex items-center justify-center shadow-md border-2 border-white transition-all duration-200 z-20 cursor-pointer ${
                                  driverPhoto
                                    ? "bg-white text-[#bf0300] hover:bg-[#bf0300] hover:text-white"
                                    : "bg-white text-gray-800 hover:bg-[#bf0300] hover:text-white"
                                }`}
                                title={driverPhoto ? "Change profile photo" : "Upload profile photo"}
                              >
                                <MdPhotoCamera className="text-sm" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Card Details Body */}
                        <div className="p-4 pt-5 flex-1 flex flex-col justify-between">
                          <div>
                            {/* Driver Name (Fleet Driver subtitle removed per request) */}
                            <div className="mb-3">
                              <h3
                                onClick={() => handleOpenDetails(d)}
                                className="text-base font-bold text-gray-800 hover:text-[#536EFF] cursor-pointer transition-colors truncate"
                                title={driverName}
                              >
                                {driverName}
                              </h3>
                            </div>

                            {/* Contact Info List (Joined date removed per request) */}
                            <div className="space-y-2 text-xs border-t border-gray-100/80 pt-3">
                              {/* Phone */}
                              <div className="flex items-center gap-2 text-gray-600">
                                <HiOutlinePhone className="text-green-600 text-sm shrink-0" />
                                {driverPhone ? (
                                  <a
                                    href={`tel:${driverPhone}`}
                                    className="font-mono font-semibold text-gray-700 hover:text-[#536EFF] hover:underline"
                                  >
                                    +91 {driverPhone}
                                  </a>
                                ) : (
                                  <span className="text-gray-400">—</span>
                                )}
                              </div>

                              {/* Email */}
                              <div className="flex items-center gap-2 text-gray-600">
                                <HiOutlineMail className="text-indigo-500 text-sm shrink-0" />
                                {driverEmail ? (
                                  <a
                                    href={`mailto:${driverEmail}`}
                                    className="text-gray-700 truncate hover:text-[#536EFF] hover:underline max-w-[190px]"
                                    title={driverEmail}
                                  >
                                    {driverEmail}
                                  </a>
                                ) : (
                                  <span className="text-gray-400 italic">No email provided</span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Card Action Buttons: View, Edit, Delete (Vertical tile layout with prominent icons) */}
                          <div className="pt-4 mt-3 border-t border-gray-100 grid grid-cols-3 gap-2">
                            {/* View button */}
                            <button
                              type="button"
                              onClick={() => handleOpenDetails(d)}
                              title="View Driver Details & Compliance Documents"
                              className="flex flex-col items-center justify-center py-2.5 px-1 rounded-xl border border-sky-200 bg-sky-50/40 text-[#0284c7] hover:bg-[#0284c7] hover:text-white hover:border-[#0284c7] transition-all cursor-pointer shadow-2xs gap-1 group/btn"
                            >
                              <BsEye className="text-xl shrink-0 group-hover/btn:scale-110 transition-transform" />
                              <span className="text-xs font-bold leading-tight">View</span>
                            </button>

                            {/* Edit button */}
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(d)}
                              title="Edit Driver"
                              className="flex flex-col items-center justify-center py-2.5 px-1 rounded-xl border border-indigo-200 bg-indigo-50/40 text-[#536EFF] hover:bg-[#536EFF] hover:text-white hover:border-[#536EFF] transition-all cursor-pointer shadow-2xs gap-1 group/btn"
                            >
                              <BiSolidMessageSquareEdit className="text-xl shrink-0 group-hover/btn:scale-110 transition-transform" />
                              <span className="text-xs font-bold leading-tight">Edit</span>
                            </button>

                            {/* Delete button */}
                            <button
                              type="button"
                              onClick={() => handleOpenDelete(d)}
                              title="Delete Driver"
                              className="flex flex-col items-center justify-center py-2.5 px-1 rounded-xl border border-red-200 bg-red-50/40 text-[#bf0300] hover:bg-[#bf0300] hover:text-white hover:border-[#bf0300] transition-all cursor-pointer shadow-2xs gap-1 group/btn"
                            >
                              <MdDelete className="text-xl shrink-0 group-hover/btn:scale-110 transition-transform" />
                              <span className="text-xs font-bold leading-tight">Delete</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Cards Pagination */}
              {filteredDrivers.length > CARDS_PER_PAGE && (
                <div className="flex items-center justify-between border-t border-gray-100 mt-6 pt-4 text-xs text-gray-500">
                  <span>
                    Showing {(currentPage - 1) * CARDS_PER_PAGE + 1} to{" "}
                    {Math.min(currentPage * CARDS_PER_PAGE, filteredDrivers.length)} of{" "}
                    {filteredDrivers.length} drivers
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-md border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
                    >
                      Previous
                    </button>
                    <span className="font-semibold text-gray-800">
                      Page {currentPage} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="px-3 py-1.5 rounded-md border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Table View with AG Grid */
            <div
              className="ag-theme-alpine w-full rounded-xl overflow-hidden border border-gray-200"
              style={{ height: "540px", width: "100%" }}
            >
              <AgGridReact
                ref={gridRef}
                rowData={rowData}
                columnDefs={columnDefs}
                animateRows={true}
                pagination={true}
                paginationPageSize={10}
                paginationPageSizeSelector={[10, 20, 50]}
                rowHeight={60}
                headerHeight={45}
                suppressCellFocus={true}
              />
            </div>
          )}
        </div>
      </div>

      {/* Add Driver Modal */}
      <AddDriverModal
        isOpen={openAddModal}
        onClose={() => setOpenAddModal(false)}
        onDriverAdded={() => dispatch(getAllDrivers())}
      />

      {/* Edit Driver Modal */}
      <EditDriverModal
        isOpen={openEditModal}
        onClose={() => {
          setOpenEditModal(false);
          setSelectedDriver(null);
        }}
        driver={selectedDriver}
        onDriverUpdated={() => dispatch(getAllDrivers())}
      />

      {/* Delete Driver Modal */}
      <DeleteDriverModal
        isOpen={openDeleteModal}
        onClose={() => {
          setOpenDeleteModal(false);
          setSelectedDriver(null);
        }}
        driver={selectedDriver}
        onConfirm={handleConfirmDelete}
        loading={deleteLoading}
      />

      {/* Driver Details Modal */}
      <DriverDetailsModal
        isOpen={openDetailsModal}
        onClose={() => {
          setOpenDetailsModal(false);
          setSelectedDriver(null);
        }}
        driver={selectedDriver}
        onOpenEdit={(d) => {
          setSelectedDriver(d);
          setOpenEditModal(true);
        }}
        onOpenDelete={(d) => {
          setSelectedDriver(d);
          setOpenDeleteModal(true);
        }}
      />

      {/* Driver Profile Photo Modal (Add / Edit / Delete) */}
      <DriverPhotoModal
        isOpen={openPhotoModal}
        onClose={() => {
          setOpenPhotoModal(false);
          setPhotoDriver(null);
        }}
        driver={photoDriver}
        onPhotoUpdated={() => {
          setPhotoVersion((v) => v + 1);
          dispatch(getAllDrivers());
        }}
        onPhotoDeleted={() => {
          setPhotoVersion((v) => v + 1);
          dispatch(getAllDrivers());
        }}
      />
    </div>
  );
};

export default Driver;
