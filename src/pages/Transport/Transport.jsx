import React, { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { Button, TextInput, Select } from "flowbite-react";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { AgGridReact } from "ag-grid-react";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";
import { BiSolidMessageSquareEdit } from "react-icons/bi";
import {
  MdDelete,
  MdCloudUpload,
  MdDirectionsCar,
  MdViewModule,
  MdViewList,
  MdRefresh,
} from "react-icons/md";
import { CgAdd } from "react-icons/cg";
import { BsEye } from "react-icons/bs";
import { HiOutlineSearch, HiOutlineDocumentReport } from "react-icons/hi";
import { useDispatch, useSelector } from "react-redux";

import {
  getAllVehicleInfo,
  deleteVehicleInfo,
  toggleVehicleInfoStatus,
  getVehiclesDocumentsSummary,
} from "../../Reducer/VehicleInfoSlice";
import { getCategory } from "../../Reducer/CategorySlice";

import AddVehicleModal from "./AddVehicleModal";
import EditVehicleModal from "./EditVehicleModal";
import DeleteVehicleModal from "./DeleteVehicleModal";
import ViewVehicleImagesModal from "./ViewVehicleImagesModal";
import StatusToggleRenderVehicle from "./StatusToggleRenderVehicle";
import VehicleDetailsModal from "./VehicleDetailsModal";
import VehicleDocumentsList from "./VehicleDocumentsList";

const baseURL = import.meta.env.VITE_NODE_API_BASE_URL
  ? import.meta.env.VITE_NODE_API_BASE_URL.replace(/\/api\/?$/, "")
  : "http://localhost:5000";

const getFirstImageUrl = (images) => {
  if (!Array.isArray(images) || images.length === 0) return null;
  const first = images[0];
  if (!first) return null;
  if (typeof first === "string") {
    if (first.startsWith("http://") || first.startsWith("https://")) return first;
    const clean = first.replace(/^.*[/\\]/, "");
    return `${baseURL}/uploads/${clean}`;
  }
  if (first.image_url) return first.image_url;
  if (first.image) {
    if (first.image.startsWith("http://") || first.image.startsWith("https://")) return first.image;
    const clean = first.image.replace(/^.*[/\\]/, "");
    return `${baseURL}/uploads/${clean}`;
  }
  return null;
};

const PlateRenderer = ({ vehicleNo }) => (
  <div className="inline-flex items-stretch border-2 border-gray-900 bg-white rounded shadow-2xs overflow-hidden select-none font-mono">
    <div className="bg-[#003893] text-white px-1.5 py-0.5 flex flex-col items-center justify-center">
      <span className="text-[5px] font-black text-amber-300 leading-none">●</span>
      <span className="text-[6px] font-black tracking-tighter leading-none mt-0.5">IND</span>
    </div>
    <div className="px-2 py-0.5 bg-gradient-to-b from-white via-gray-50 to-gray-100 flex items-center justify-center">
      <span className="font-black text-gray-900 text-xs tracking-wider uppercase">
        {vehicleNo || "—"}
      </span>
    </div>
  </div>
);

const TRANSPORT_KEYS = ["bus", "car"];
const VEHICLE_TYPE_KEYS = [
  "sedan",
  "suv",
  "prem-sed",
  "prem-suv",
  "10-15 seater",
  "15-17 seater",
  "17-26 seater",
  "26-33 seater",
  "33-41 seater",
  "41-55 seater",
];
const VEHICLE_MODEL_KEYS = [
  "swift",
  "dzire",
  "wagon-r",
  "innova",
  "bharat-benz",
  "royal-cruiser",
];
const FUEL_TYPE_KEYS = ["petrol", "diesel", "cng", "ev"];

const extractVehicleTypes = (item) => {
  const rawCats = Array.isArray(item?.categories) ? item.categories : [];

  const findCat = (groupKeys, legacyKeys) => {
    return rawCats.find((c) => {
      const s = (c.short_name || "").toLowerCase().trim();
      const n = (c.category_name || "").toLowerCase().trim();
      return (
        groupKeys.includes(s) ||
        legacyKeys.includes(s) ||
        legacyKeys.some((k) => n === k || n.includes(k) || k.includes(n))
      );
    });
  };

  const transportCat = findCat(["transport_type"], TRANSPORT_KEYS);
  const vehicleTypeCat = findCat(["car_type", "bus_type"], VEHICLE_TYPE_KEYS);
  const vehicleModelCat = findCat(["car_model", "bus_model"], VEHICLE_MODEL_KEYS);
  const fuelTypeCat = findCat(["fuel_type"], FUEL_TYPE_KEYS);

  const isBus =
    transportCat?.short_name?.toLowerCase() === "bus" ||
    (transportCat?.category_name || "").toLowerCase() === "bus" ||
    (item?.transport_type || "").toLowerCase() === "bus" ||
    (item?.category_name || "").toLowerCase().includes("bus") ||
    rawCats.some((c) => {
      const s = (c.short_name || "").toLowerCase();
      const n = (c.category_name || "").toLowerCase();
      return (
        s === "bus_type" ||
        s === "bus_model" ||
        s.includes("seater") ||
        s.includes("benz") ||
        s.includes("cruiser") ||
        s === "bus" ||
        n.includes("seater") ||
        n.includes("benz") ||
        n.includes("cruiser") ||
        n === "bus"
      );
    }) ||
    Number(item?.no_of_seat) > 8;

  const transport_type =
    item?.transport_type ||
    (transportCat ? transportCat.category_name || "Bus" : isBus ? "Bus" : "Car");

  const vehicle_type =
    item?.vehicle_type ||
    (vehicleTypeCat
      ? vehicleTypeCat.category_name || vehicleTypeCat.short_name
      : "");

  const vehicle_model =
    item?.vehicle_model ||
    (vehicleModelCat
      ? vehicleModelCat.category_name || vehicleModelCat.short_name
      : "");

  const fuel_type =
    item?.fuel_type ||
    (fuelTypeCat ? fuelTypeCat.category_name || fuelTypeCat.short_name : "");

  return { transport_type, vehicle_type, vehicle_model, fuel_type };
};

const Transport = () => {
  const dispatch = useDispatch();
  const { vehicleInfoList, loading } = useSelector(
    (state) => state?.vehicleInfo || {}
  );
  const { categoryList } = useSelector((state) => state?.category || {});

  const categories = useMemo(() => {
    const list =
      categoryList?.data ||
      categoryList?.categories ||
      categoryList?.res ||
      categoryList?.result ||
      (Array.isArray(categoryList) ? categoryList : []);
    return Array.isArray(list) ? list : [];
  }, [categoryList]);

  // Local state for vehicles
  const [vehicles, setVehicles] = useState([]);

  // View mode: "cards" (default) or "table"
  const [viewMode, setViewMode] = useState("cards");

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Pagination for cards view
  const [currentPage, setCurrentPage] = useState(1);
  const cardsPerPage = 8;

  // Modal states
  const [openAddModal, setOpenAddModal] = useState(false);
  const [openEditModal, setOpenEditModal] = useState(false);
  const [openDeleteModal, setOpenDeleteModal] = useState(false);
  const [openViewImagesModal, setOpenViewImagesModal] = useState(false);
  const [openDetailsModal, setOpenDetailsModal] = useState(false);

  // Selected item for edit/delete/images/details
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [viewImagesVehicle, setViewImagesVehicle] = useState(null);
  const [uploadImagesVehicle, setUploadImagesVehicle] = useState(null);
  const [selectedVehicleDetails, setSelectedVehicleDetails] = useState(null);
  const [openUploadImagesModal, setOpenUploadImagesModal] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const hasFetchedRef = useRef(false);

  /**
   * 1. Fetch vehicle info and categories on component mount
   */
  useEffect(() => {
    if (!hasFetchedRef.current) {
      hasFetchedRef.current = true;
      dispatch(getAllVehicleInfo());
      dispatch(getCategory());
    }
  }, [dispatch]);

  /**
   * 2. Sync with Redux / Backend API response
   */
  useEffect(() => {
    const apiData =
      vehicleInfoList?.data ||
      vehicleInfoList?.res ||
      vehicleInfoList?.vehicles ||
      vehicleInfoList?.result ||
      (Array.isArray(vehicleInfoList) ? vehicleInfoList : null);

    if (Array.isArray(apiData)) {
      const mapped = apiData.map((item, index) => {
        const types = extractVehicleTypes(item);

        const catId =
          item.category_id ||
          (Array.isArray(item.categories) && item.categories.length > 0
            ? item.categories[0].id
            : item.category?.id) ||
          null;

        return {
          id: item.id || item._id || index + 1,
          category_id: catId,
          category_name: types.transport_type,
          transport_type: types.transport_type,
          vehicle_type: types.vehicle_type,
          vehicle_model: types.vehicle_model,
          fuel_type: types.fuel_type,
          vehicle_no: item.vehicle_no || item.vehicleNo || item.vehicleno || "",
          no_of_seat:
            item.no_of_seat !== undefined && item.no_of_seat !== null
              ? item.no_of_seat
              : item.no_of_seats !== undefined && item.no_of_seats !== null
                ? item.no_of_seats
                : "NA",
          images: Array.isArray(item.images) ? item.images : [],
          status:
            item.status === 1 ||
              item.status === true ||
              item.status === "1" ||
              item.isActive === true
              ? 1
              : 0,
          raw: {
            ...item,
            ...types,
            category_id: catId,
            category_name: types.transport_type,
            images: Array.isArray(item.images) ? item.images : [],
          },
        };
      });
      setVehicles(mapped);
    }
  }, [vehicleInfoList, categories]);

  // Handler for opening edit modal
  const handleOpenEdit = useCallback((vehicle) => {
    setSelectedVehicle(vehicle);
    setOpenEditModal(true);
  }, []);

  // Handler for opening vehicle details & compliance modal
  const handleOpenDetails = useCallback((vehicle) => {
    setSelectedVehicleDetails(vehicle);
    setOpenDetailsModal(true);
  }, []);

  // Handler for row/cell click in table view
  const handleCellClicked = useCallback(
    (params) => {
      const colId = params.column?.getColId();
      if (colId === "status" || colId === "actions" || colId === "images") {
        return;
      }
      const item = params.data?.raw || params.data;
      if (item) {
        setSelectedVehicleDetails(item);
        setOpenDetailsModal(true);
      }
    },
    []
  );

  // Handler for opening delete modal
  const handleOpenDelete = useCallback((vehicle) => {
    setSelectedVehicle(vehicle);
    setOpenDeleteModal(true);
  }, []);

  // Handler for opening upload images modal
  const handleOpenUploadImages = useCallback((vehicle) => {
    setUploadImagesVehicle(vehicle);
    setOpenUploadImagesModal(true);
  }, []);

  // Handler for toggling status in card view
  const handleToggleStatus = async (vehicle) => {
    const vId = vehicle.id;
    const currentStatus = vehicle.status === 1 || vehicle.status === true;
    const newStatus = !currentStatus;
    const numericStatus = newStatus ? 1 : 0;

    // Optimistically update local state
    setVehicles((prev) =>
      prev.map((v) =>
        v.id === vId
          ? {
            ...v,
            status: numericStatus,
            raw: { ...v.raw, status: numericStatus },
          }
          : v
      )
    );

    try {
      const res = await dispatch(
        toggleVehicleInfoStatus({
          id: vId,
          status: numericStatus,
        })
      );

      if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
        toast.info(
          `Vehicle "${vehicle.vehicle_no || ""}" status set to ${newStatus ? "Active" : "Inactive"
          }`
        );
      } else {
        toast.error("Failed to update status");
        // Revert
        setVehicles((prev) =>
          prev.map((v) =>
            v.id === vId
              ? {
                ...v,
                status: currentStatus ? 1 : 0,
                raw: { ...v.raw, status: currentStatus ? 1 : 0 },
              }
              : v
          )
        );
      }
    } catch (err) {
      console.error("Toggle vehicle status error:", err);
      // Revert
      setVehicles((prev) =>
        prev.map((v) =>
          v.id === vId
            ? {
              ...v,
              status: currentStatus ? 1 : 0,
              raw: { ...v.raw, status: currentStatus ? 1 : 0 },
            }
            : v
        )
      );
    }
  };

  // Handler for confirming delete
  const handleConfirmDelete = async () => {
    if (!selectedVehicle?.id) return;
    setDeleteLoading(true);

    try {
      const res = await dispatch(deleteVehicleInfo(selectedVehicle.id));
      if (
        res?.meta?.requestStatus === "fulfilled" ||
        res?.payload?.success ||
        res?.payload?.status_code === 200
      ) {
        toast.success(
          `Vehicle "${selectedVehicle.vehicle_no}" deleted successfully!`
        );
      } else {
        toast.info(`Vehicle "${selectedVehicle.vehicle_no}" removed.`);
      }

      setVehicles((prev) => prev.filter((v) => v.id !== selectedVehicle.id));
      setOpenDeleteModal(false);
      setSelectedVehicle(null);

      dispatch(getAllVehicleInfo());
    } catch (err) {
      console.error("Delete vehicle error:", err);
      toast.error("Failed to delete vehicle.");
    } finally {
      setDeleteLoading(false);
    }
  };

  // Optimistic handler for added vehicle
  const handleVehicleAdded = (newVehicle) => {
    setVehicles((prev) => [
      ...prev,
      {
        id:
          newVehicle.id ||
          (prev.length > 0 ? Math.max(...prev.map((v) => Number(v.id) || 0)) + 1 : 1),
        category_id: newVehicle.category_id || null,
        category_name: newVehicle.category_name || "—",
        vehicle_no: newVehicle.vehicle_no,
        no_of_seat: newVehicle.no_of_seat || "NA",
        images: newVehicle.images || [],
        status: newVehicle.status ?? 1,
        raw: newVehicle,
      },
    ]);
  };

  // Optimistic handler for updated vehicle
  const handleVehicleUpdated = (updated) => {
    setVehicles((prev) =>
      prev.map((v) =>
        v.id === updated.id
          ? {
            ...v,
            category_id:
              updated.category_id !== undefined
                ? updated.category_id
                : v.category_id,
            category_name:
              updated.category_name !== undefined
                ? updated.category_name
                : v.category_name,
            vehicle_no: updated.vehicle_no,
            no_of_seat: updated.no_of_seat || "NA",
            status: updated.status,
          }
          : v
      )
    );
  };

  // Filtered vehicles based on search and filters
  const filteredVehicles = useMemo(() => {
    return vehicles.filter((v) => {
      // Search text
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const vNo = (v.vehicle_no || "").toLowerCase();
        const cat = (v.category_name || "").toLowerCase();
        const seats = String(v.no_of_seat || "").toLowerCase();
        if (!vNo.includes(query) && !cat.includes(query) && !seats.includes(query)) {
          return false;
        }
      }

      // Status filter
      if (statusFilter === "active" && v.status !== 1) return false;
      if (statusFilter === "inactive" && v.status !== 0) return false;

      // Category filter
      if (categoryFilter !== "all") {
        if (
          String(v.category_name).toLowerCase() !==
          String(categoryFilter).toLowerCase()
        ) {
          return false;
        }
      }

      return true;
    });
  }, [vehicles, searchQuery, statusFilter, categoryFilter]);

  // Pagination for Cards
  const totalPages = Math.ceil(filteredVehicles.length / cardsPerPage) || 1;
  const paginatedCards = useMemo(() => {
    const startIndex = (currentPage - 1) * cardsPerPage;
    return filteredVehicles.slice(startIndex, startIndex + cardsPerPage);
  }, [filteredVehicles, currentPage]);

  const activeCount = useMemo(
    () => vehicles.filter((v) => v.status === 1 || v.status === true).length,
    [vehicles]
  );

  // Distinct category list for filter dropdown
  const uniqueCategories = useMemo(() => {
    const set = new Set();
    vehicles.forEach((v) => {
      if (v.category_name && v.category_name !== "—" && v.category_name !== "NA") {
        set.add(v.category_name);
      }
    });
    return Array.from(set);
  }, [vehicles]);

  /**
   * Row Data for AG Grid (Table View fallback)
   */
  const rowData = useMemo(() => {
    return filteredVehicles.map((v) => ({
      id: v.id,
      category_name: v.category_name || "—",
      vehicle_no: v.vehicle_no,
      no_of_seats: v.no_of_seat,
      images: v.images || [],
      status: v.status === 1,
      raw: v,
    }));
  }, [filteredVehicles]);

  /**
   * Column Definitions for AG Grid (Table View fallback)
   */
  const columnDefs = useMemo(
    () => [
      {
        field: "category_name",
        headerName: "TRANSPORT TYPE",
        sortable: true,
        filter: true,
        minWidth: 160,
        cellClass: "cursor-pointer",
        cellRenderer: (params) => {
          const raw = params?.data?.raw || params?.data;
          const tType = raw?.transport_type || params?.value || "Car";
          const vType = raw?.vehicle_type;
          return (
            <div className="flex flex-col justify-center h-full py-1">
              <span className="font-bold text-gray-800 text-xs">
                {tType === "Bus" ? "🚌 Bus" : "🚗 Car"}
              </span>
              {vType && (
                <span className="text-[10px] text-gray-500 font-medium">
                  {vType}
                </span>
              )}
            </div>
          );
        },
      },
      {
        field: "vehicle_no",
        headerName: "VEHICLE NUMBER",
        sortable: true,
        filter: true,
        minWidth: 190,
        flex: 1,
        cellClass: "cursor-pointer",
        cellRenderer: (params) => {
          const val = params?.value;
          if (!val || val === "—") {
            return <span className="text-gray-400 font-medium">—</span>;
          }
          return (
            <div
              className="flex items-center h-full py-1"
              title="Click to view vehicle details & compliance documents"
            >
              <PlateRenderer vehicleNo={val} />
            </div>
          );
        },
      },
      {
        field: "no_of_seats",
        headerName: "NUMBER OF SEATS",
        sortable: true,
        filter: true,
        minWidth: 160,
        cellClass: "cursor-pointer",
        cellRenderer: (params) => (
          <span
            className="text-gray-700 font-medium hover:text-[#536EFF] transition-colors"
            title="Click to view vehicle details"
          >
            {params?.value !== undefined &&
              params?.value !== null &&
              params?.value !== "NA"
              ? `${params.value} Seats`
              : "NA"}
          </span>
        ),
      },
      {
        field: "images",
        headerName: "IMAGES",
        sortable: false,
        filter: false,
        minWidth: 120,
        cellRenderer: (params) => {
          const item = params?.data?.raw || params?.data;
          const images = Array.isArray(item?.images) ? item.images : [];
          const count = images.length;

          if (count === 0) {
            return (
              <div className="flex items-center h-full py-1">
                <span className="text-xs font-semibold text-gray-400 px-2">
                  NA
                </span>
              </div>
            );
          }

          const firstUrl = getFirstImageUrl(images);

          return (
            <div className="flex items-center h-full py-1">
              <button
                type="button"
                onClick={() => {
                  setViewImagesVehicle(item);
                  setOpenViewImagesModal(true);
                }}
                title="Click to view vehicle images"
                className="group relative inline-flex items-center justify-center rounded-lg border border-gray-200 hover:border-[#536EFF] hover:shadow-md transition-all duration-150 cursor-pointer bg-white overflow-hidden"
              >
                {firstUrl ? (
                  <img
                    src={firstUrl}
                    alt="Vehicle Thumbnail"
                    className="w-11 h-11 rounded-lg object-cover"
                    onError={(e) => {
                      e.target.style.display = "none";
                      if (e.target.nextSibling) {
                        e.target.nextSibling.style.display = "flex";
                      }
                    }}
                  />
                ) : null}
                <div
                  className={`w-11 h-11 rounded-lg bg-indigo-50 text-[#536EFF] items-center justify-center ${firstUrl ? "hidden" : "flex"
                    }`}
                >
                  <MdDirectionsCar className="text-xl" />
                </div>
                <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 rounded-lg flex items-center justify-center transition-opacity text-white text-base">
                  <BsEye />
                </div>
              </button>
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
        cellRenderer: StatusToggleRenderVehicle,
      },
      {
        headerName: "ACTIONS",
        field: "actions",
        minWidth: 420,
        flex: 1.8,
        sortable: false,
        filter: false,
        cellRenderer: (params) => {
          const item = params?.data?.raw || params?.data;
          return (
            <div className="flex items-center gap-2.5 h-full py-1 pr-6">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenDetails(item);
                }}
                title="View Vehicle Details & Compliance Documents"
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md border border-[#0284c7] text-[#0284c7] bg-white hover:bg-[#0284c7] hover:text-white transition-colors duration-150 cursor-pointer shadow-xs shrink-0"
              >
                <BsEye className="text-base" />
                View
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenUploadImages(item);
                }}
                title="Upload Images"
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md border border-[#16a34a] text-[#16a34a] bg-white hover:bg-[#16a34a] hover:text-white transition-colors duration-150 cursor-pointer shadow-xs shrink-0"
              >
                <MdCloudUpload className="text-base" />
                Upload Image
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenEdit(item);
                }}
                title="Edit Vehicle"
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md border border-[#536EFF] text-[#536EFF] bg-white hover:bg-[#536EFF] hover:text-white transition-colors duration-150 cursor-pointer shadow-xs shrink-0"
              >
                <BiSolidMessageSquareEdit className="text-base" />
                Edit
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenDelete(item);
                }}
                title="Delete Vehicle"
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
    [handleOpenEdit, handleOpenDelete, handleOpenUploadImages, handleOpenDetails]
  );

  return (
    <div>
      <ToastContainer position="top-right" autoClose={3000} />

      {/* Main Container */}
      <div className="wrapper_area my-0 mx-auto p-6 rounded-2xl bg-white shadow-sm border border-gray-100">
        <div className="h-full">
          {/* Header Row: Title & Stats on Left, Add Vehicle & View Switcher on Right */}
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6 pb-5 border-b border-gray-100">
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-2xl font-bold text-gray-800 tracking-tight">
                  Transport
                </h2>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-red-50 text-[#bf0300] border border-red-100">
                  {vehicles.length} Vehicles
                </span>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-100">
                  {activeCount} Active
                </span>
              </div>
              <p className="text-sm text-gray-500 mt-1">
                Manage vehicle fleet, seats, photos, compliance documents and active status
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
              {/* View Switcher (Cards vs Table vs Documents List) */}
              <div className="inline-flex items-center p-1 bg-gray-100 rounded-lg border border-gray-200">
                <button
                  type="button"
                  onClick={() => setViewMode("cards")}
                  title="Card Grid View"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer ${viewMode === "cards"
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
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer ${viewMode === "table"
                      ? "bg-white text-gray-900 shadow-xs"
                      : "text-gray-500 hover:text-gray-800"
                    }`}
                >
                  <MdViewList className="text-base" />
                  Table
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("documents")}
                  title="Complete Vehicle Papers & Compliance Listing"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer ${viewMode === "documents"
                      ? "bg-[#0a2351] text-white shadow-xs"
                      : "text-gray-600 hover:text-gray-900"
                    }`}
                >
                  <HiOutlineDocumentReport className="text-base" />
                  Documents List
                </button>
              </div>

              {/* Refresh button */}
              <button
                type="button"
                onClick={() => {
                  dispatch(getAllVehicleInfo());
                  if (viewMode === "documents") {
                    dispatch(getVehiclesDocumentsSummary());
                  }
                }}
                title="Refresh fleet list"
                className="p-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer"
              >
                <MdRefresh className="text-lg" />
              </button>

              {/* Add Vehicle Button */}
              <Button
                onClick={() => setOpenAddModal(true)}
                className="bg-[#bf0300] hover:bg-[#a01618] px-4 py-1 text-white hover:text-white text-sm font-semibold flex justify-center items-center rounded-lg transition-colors duration-200 shadow-xs shrink-0 cursor-pointer"
              >
                <CgAdd className="text-lg mr-1.5" />
                Add Vehicle
              </Button>
            </div>
          </div>

          {/* Search & Filter Bar (for Cards & Table views) */}
          {viewMode !== "documents" && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-6 bg-gray-50/70 p-3 rounded-xl border border-gray-100">
            <div className="flex-1 max-w-md">
              <TextInput
                type="text"
                icon={HiOutlineSearch}
                sizing="sm"
                placeholder="Search by plate number, category, or seats..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Category Filter */}
              {uniqueCategories.length > 0 && (
                <Select
                  sizing="sm"
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="text-xs"
                >
                  <option value="all">All Categories</option>
                  {uniqueCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </Select>
              )}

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
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </Select>

              {/* Clear filters if active */}
              {(searchQuery || statusFilter !== "all" || categoryFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("all");
                    setCategoryFilter("all");
                    setCurrentPage(1);
                  }}
                  className="text-xs text-red-600 hover:text-red-800 font-semibold underline px-2 cursor-pointer"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>
          )}

          {/* VIEW 1: CARDS GRID VIEW (Default as requested by user) */}
          {viewMode === "cards" && (
            <div>
              {paginatedCards.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center bg-gray-50/50 rounded-2xl border-2 border-dashed border-gray-200">
                  <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 mb-3">
                    <MdDirectionsCar className="text-3xl" />
                  </div>
                  <h3 className="text-base font-bold text-gray-800">
                    No Vehicles Found
                  </h3>
                  <p className="text-xs text-gray-400 mt-1 max-w-sm">
                    {searchQuery || statusFilter !== "all" || categoryFilter !== "all"
                      ? "No vehicles match the selected filters. Try clearing your search query."
                      : "Start by clicking '+ Add Vehicle' above to register your first vehicle into the fleet."}
                  </p>
                  <Button
                    onClick={() => setOpenAddModal(true)}
                    className="mt-4 bg-[#bf0300] hover:bg-[#a01618] text-xs font-semibold px-4 py-1"
                  >
                    + Add Vehicle
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {paginatedCards.map((v) => {
                    const images = Array.isArray(v.images) ? v.images : [];
                    const firstUrl = getFirstImageUrl(images);
                    const catName = v.category_name || "—";
                    const seats = v.no_of_seat;
                    const isActive = v.status === 1 || v.status === true;

                    return (
                      <div
                        key={v.id}
                        className="group bg-white rounded-2xl border border-gray-200/90 shadow-sm hover:shadow-xl hover:border-indigo-200 transition-all duration-200 flex flex-col overflow-hidden"
                      >
                        {/* Card Top: Image / Banner Area */}
                        <div className="relative h-44 w-full bg-gradient-to-br from-slate-100 via-gray-100 to-slate-200 overflow-hidden">
                          {firstUrl ? (
                            <img
                              src={firstUrl}
                              alt={v.vehicle_no}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 cursor-pointer"
                              onClick={() => {
                                setViewImagesVehicle(v.raw || v);
                                setOpenViewImagesModal(true);
                              }}
                            />
                          ) : (
                            <div
                              className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-1.5 cursor-pointer hover:bg-slate-200/60 transition-colors"
                              onClick={() => handleOpenUploadImages(v.raw || v)}
                              title="Click to upload vehicle photo"
                            >
                              <div className="w-14 h-14 rounded-full bg-white/90 shadow-xs flex items-center justify-center text-[#536EFF]">
                                <MdDirectionsCar className="text-3xl" />
                              </div>
                              <span className="text-xs font-semibold text-slate-500">
                                No Photo Uploaded
                              </span>
                            </div>
                          )}

                          {/* Top Badges: Transport Type (Bus / Car) on Left, Status Toggle on Right */}
                          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between pointer-events-none">
                            <span className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-white/95 text-gray-800 shadow-sm backdrop-blur-xs border border-gray-100 uppercase tracking-wide">
                              {v.transport_type === "Bus" ? "🚌 Bus" : "🚗 Car"}
                            </span>

                            {/* Interactive Status Switch */}
                            <div className="pointer-events-auto bg-white/95 px-2 py-0.5 rounded-full shadow-sm backdrop-blur-xs flex items-center gap-1.5 border border-gray-100">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleStatus(v);
                                }}
                                title={isActive ? "Click to Deactivate" : "Click to Activate"}
                                className={`w-8 h-4.5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${isActive ? "bg-green-500" : "bg-gray-300"
                                  }`}
                              >
                                <div
                                  className={`bg-white w-3.5 h-3.5 rounded-full shadow-xs transform transition-transform ${isActive ? "translate-x-3.5" : "translate-x-0"
                                    }`}
                                />
                              </button>
                              <span
                                className={`text-[10px] font-bold ${isActive ? "text-green-700" : "text-gray-500"
                                  }`}
                              >
                                {isActive ? "Active" : "Inactive"}
                              </span>
                            </div>
                          </div>

                          {/* Photos Count Badge */}
                          {images.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setViewImagesVehicle(v.raw || v);
                                setOpenViewImagesModal(true);
                              }}
                              className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/60 hover:bg-black/80 text-white text-[11px] font-semibold backdrop-blur-xs flex items-center gap-1 shadow-sm transition cursor-pointer"
                            >
                              <BsEye className="text-xs" />
                              <span>
                                {images.length} {images.length === 1 ? "Photo" : "Photos"}
                              </span>
                            </button>
                          )}
                        </div>

                        {/* Card Details Body */}
                        <div className="p-4 flex-1 flex flex-col justify-between">
                          <div className="mb-3">
                            <div className="flex items-center justify-between gap-2">
                              <PlateRenderer vehicleNo={v.vehicle_no} />
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-gray-700 bg-gray-100 px-2.5 py-1 rounded-md">
                                💺 {seats !== "NA" && seats !== "—" ? `${seats} Seats` : "Seat info: N/A"}
                              </span>
                            </div>
                            {(v.vehicle_type || v.vehicle_model || v.fuel_type) && (
                              <div className="flex flex-wrap items-center gap-1 mt-2.5">
                                {v.vehicle_type && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-100">
                                    {v.vehicle_type}
                                  </span>
                                )}
                                {v.vehicle_model && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-100">
                                    {v.vehicle_model}
                                  </span>
                                )}
                                {v.fuel_type && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-100 capitalize">
                                    ⛽ {v.fuel_type}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Card Action Buttons: View, Upload, Edit, Delete */}
                          <div className="pt-3 border-t border-gray-100 grid grid-cols-4 gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenDetails(v.raw || v)}
                              title="View Vehicle Details & Compliance Documents"
                              className="flex flex-col items-center justify-center py-2 px-1 rounded-lg border border-sky-200 bg-sky-50/50 text-sky-700 hover:bg-sky-600 hover:text-white hover:border-sky-600 transition-all cursor-pointer text-xs font-semibold gap-0.5 shadow-2xs"
                            >
                              <BsEye className="text-base" />
                              <span className="text-[10px] leading-none">View</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenUploadImages(v.raw || v)}
                              title="Upload Vehicle Images"
                              className="flex flex-col items-center justify-center py-2 px-1 rounded-lg border border-green-200 bg-green-50/50 text-green-700 hover:bg-green-600 hover:text-white hover:border-green-600 transition-all cursor-pointer text-xs font-semibold gap-0.5 shadow-2xs"
                            >
                              <MdCloudUpload className="text-base" />
                              <span className="text-[10px] leading-none">Photos</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenEdit(v.raw || v)}
                              title="Edit Vehicle"
                              className="flex flex-col items-center justify-center py-2 px-1 rounded-lg border border-indigo-200 bg-indigo-50/50 text-[#536EFF] hover:bg-[#536EFF] hover:text-white hover:border-[#536EFF] transition-all cursor-pointer text-xs font-semibold gap-0.5 shadow-2xs"
                            >
                              <BiSolidMessageSquareEdit className="text-base" />
                              <span className="text-[10px] leading-none">Edit</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenDelete(v.raw || v)}
                              title="Delete Vehicle"
                              className="flex flex-col items-center justify-center py-2 px-1 rounded-lg border border-red-200 bg-red-50/50 text-[#bf0300] hover:bg-[#bf0300] hover:text-white hover:border-[#bf0300] transition-all cursor-pointer text-xs font-semibold gap-0.5 shadow-2xs"
                            >
                              <MdDelete className="text-base" />
                              <span className="text-[10px] leading-none">Delete</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Cards Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-6 pt-4 border-t border-gray-100">
                  <span className="text-xs text-gray-500 font-medium">
                    Showing{" "}
                    <strong>
                      {(currentPage - 1) * cardsPerPage + 1} -{" "}
                      {Math.min(currentPage * cardsPerPage, filteredVehicles.length)}
                    </strong>{" "}
                    of <strong>{filteredVehicles.length}</strong> vehicles
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                      className="px-3 py-1 text-xs font-semibold rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                    >
                      Previous
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                      <button
                        key={page}
                        type="button"
                        onClick={() => setCurrentPage(page)}
                        className={`w-7 h-7 text-xs font-bold rounded-md transition cursor-pointer ${currentPage === page
                            ? "bg-[#bf0300] text-white shadow-2xs"
                            : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-100"
                          }`}
                      >
                        {page}
                      </button>
                    ))}

                    <button
                      type="button"
                      disabled={currentPage === totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                      className="px-3 py-1 text-xs font-semibold rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VIEW 2: TABLE VIEW (Toggleable fallback) */}
          {viewMode === "table" && (
            <div className="ag-theme-alpine" style={{ height: 600, width: "100%" }}>
              <AgGridReact
                rowData={rowData}
                columnDefs={columnDefs}
                pagination={true}
                paginationPageSize={10}
                domLayout="autoHeight"
                rowHeight={60}
                onCellClicked={handleCellClicked}
                defaultColDef={{
                  resizable: true,
                }}
                overlayNoRowsTemplate={
                  '<span class="ag-overlay-no-rows-center">No Rows To Show</span>'
                }
              />
            </div>
          )}

          {/* VIEW 3: COMPLETE VEHICLE DOCUMENTS COMPLIANCE LISTING */}
          {viewMode === "documents" && <VehicleDocumentsList />}
        </div>
      </div>

      {/* 1. Add Vehicle Modal */}
      {openAddModal && (
        <AddVehicleModal
          isOpen={openAddModal}
          onClose={() => setOpenAddModal(false)}
          onVehicleAdded={handleVehicleAdded}
        />
      )}

      {/* 2. Edit Vehicle Modal */}
      {openEditModal && (
        <EditVehicleModal
          isOpen={openEditModal}
          onClose={() => {
            setOpenEditModal(false);
            setSelectedVehicle(null);
          }}
          vehicle={selectedVehicle}
          onVehicleUpdated={handleVehicleUpdated}
        />
      )}

      {/* 3. Delete Vehicle Modal */}
      {openDeleteModal && (
        <DeleteVehicleModal
          isOpen={openDeleteModal}
          onClose={() => {
            setOpenDeleteModal(false);
            setSelectedVehicle(null);
          }}
          vehicle={selectedVehicle}
          onConfirm={handleConfirmDelete}
          loading={deleteLoading}
        />
      )}

      {/* 4. View Vehicle Images Modal */}
      {openViewImagesModal && (
        <ViewVehicleImagesModal
          isOpen={openViewImagesModal}
          onClose={() => {
            setOpenViewImagesModal(false);
            setViewImagesVehicle(null);
          }}
          vehicle={viewImagesVehicle}
          onImagesUpdated={() => dispatch(getAllVehicleInfo())}
          uploadMode={false}
        />
      )}

      {/* 5. Upload Vehicle Images Modal */}
      {openUploadImagesModal && (
        <ViewVehicleImagesModal
          isOpen={openUploadImagesModal}
          onClose={() => {
            setOpenUploadImagesModal(false);
            setUploadImagesVehicle(null);
            dispatch(getAllVehicleInfo());
          }}
          vehicle={uploadImagesVehicle}
          onImagesUpdated={() => {
            dispatch(getAllVehicleInfo());
            dispatch(getAllVehicleInfo()).then((res) => {
              const apiData =
                res?.payload?.data ||
                res?.payload?.res ||
                res?.payload?.vehicles ||
                res?.payload?.result ||
                (Array.isArray(res?.payload) ? res.payload : null);
              if (Array.isArray(apiData)) {
                const updated = apiData.find((v) => v.id === uploadImagesVehicle?.id);
                if (updated && Array.isArray(updated.images)) {
                  setVehicles((prev) =>
                    prev.map((v) =>
                      v.id === uploadImagesVehicle.id
                        ? {
                          ...v,
                          images: updated.images,
                          raw: { ...v.raw, images: updated.images },
                        }
                        : v
                    )
                  );
                }
              }
            });
          }}
          uploadMode={true}
        />
      )}

      {/* 6. Vehicle Details & Compliance Modal */}
      {openDetailsModal && (
        <VehicleDetailsModal
          isOpen={openDetailsModal}
          onClose={() => {
            setOpenDetailsModal(false);
            setSelectedVehicleDetails(null);
          }}
          vehicle={selectedVehicleDetails}
        />
      )}
    </div>
  );
};

export default Transport;
