import React, { useState, useRef, useMemo, useEffect, useCallback } from "react";
import { Button, TextInput } from "flowbite-react";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { AgGridReact } from "ag-grid-react";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";
import { BiSolidMessageSquareEdit, BiUserPin } from "react-icons/bi";
import { MdDelete } from "react-icons/md";
import { CgAdd } from "react-icons/cg";
import {
  HiOutlineSearch,
  HiOutlinePhone,
  HiOutlineIdentification,
  HiOutlineCreditCard,
  HiOutlineUser,
} from "react-icons/hi";

import AddDriverModal from "./AddDriverModal";
import EditDriverModal from "./EditDriverModal";
import DeleteDriverModal from "./DeleteDriverModal";
import StatusToggleRendererDriver from "./StatusToggleRendererDriver";

// Default mock static data for initial display
const DEFAULT_DRIVERS = [
  {
    id: 1,
    name: "Rahul Sharma",
    phone_number: "9830123456",
    driving_licence_number: "WB-02-2018-0045612",
    adhaar_card_number: "4589 1234 5678",
    status: 1,
  },
  {
    id: 2,
    name: "Subrata Mondal",
    phone_number: "9831234567",
    driving_licence_number: "WB-04-2019-0078910",
    adhaar_card_number: "6721 9845 2310",
    status: 1,
  },
  {
    id: 3,
    name: "Amit Kumar Ghosh",
    phone_number: "9874561230",
    driving_licence_number: "WB-01-2020-0012345",
    adhaar_card_number: "8912 3456 7890",
    status: 1,
  },
  {
    id: 4,
    name: "Rajesh Das",
    phone_number: "9432109876",
    driving_licence_number: "WB-19-2021-0098765",
    adhaar_card_number: "3456 7890 1234",
    status: 0,
  },
];

const LOCAL_STORAGE_KEY = "boroma_drivers_list";

const Driver = () => {
  const gridRef = useRef(null);

  // Initialize drivers from localStorage or default mock data
  const [drivers, setDrivers] = useState(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn("Error reading drivers from localStorage:", e);
    }
    return DEFAULT_DRIVERS;
  });

  const [quickFilterText, setQuickFilterText] = useState("");

  // Modal controls
  const [openAddModal, setOpenAddModal] = useState(false);
  const [openEditModal, setOpenEditModal] = useState(false);
  const [openDeleteModal, setOpenDeleteModal] = useState(false);

  // Selected driver for edit/delete
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Save to localStorage whenever drivers list changes
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(drivers));
    } catch (e) {
      console.warn("Error saving drivers to localStorage:", e);
    }
  }, [drivers]);

  // Handlers for Add, Edit, Delete, Toggle Status
  const handleDriverAdded = (newDriver) => {
    const nextId =
      drivers.length > 0
        ? Math.max(...drivers.map((d) => Number(d.id) || 0)) + 1
        : 1;

    const created = {
      ...newDriver,
      id: nextId,
    };

    setDrivers((prev) => [created, ...prev]);
  };

  const handleDriverUpdated = (updatedDriver) => {
    setDrivers((prev) =>
      prev.map((d) => (d.id === updatedDriver.id ? updatedDriver : d))
    );
  };

  const handleOpenEdit = useCallback((driver) => {
    setSelectedDriver(driver);
    setOpenEditModal(true);
  }, []);

  const handleOpenDelete = useCallback((driver) => {
    setSelectedDriver(driver);
    setOpenDeleteModal(true);
  }, []);

  const handleConfirmDelete = async () => {
    if (!selectedDriver) return;
    setDeleteLoading(true);

    try {
      const deletedName = selectedDriver.name;
      setDrivers((prev) => prev.filter((d) => d.id !== selectedDriver.id));
      toast.success(`Driver "${deletedName}" deleted successfully!`);
      setOpenDeleteModal(false);
      setSelectedDriver(null);
    } catch (err) {
      console.error("Delete driver error:", err);
      toast.error("Failed to delete driver.");
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleStatusToggle = useCallback((driverId, newStatus) => {
    setDrivers((prev) =>
      prev.map((d) => (d.id === driverId ? { ...d, status: newStatus } : d))
    );
  }, []);

  // AG Grid Row Data
  const rowData = useMemo(() => {
    return drivers.map((driver, index) => ({
      sl: index + 1,
      id: driver.id,
      name: driver.name || "—",
      phone_number: driver.phone_number || "—",
      driving_licence_number: driver.driving_licence_number || "—",
      adhaar_card_number: driver.adhaar_card_number || "—",
      status: driver.status ?? 1,
      onStatusToggle: handleStatusToggle,
      raw: driver,
    }));
  }, [drivers, handleStatusToggle]);

  // AG Grid Column Definitions
  const columnDefs = useMemo(
    () => [
      {
        field: "sl",
        headerName: "#",
        width: 70,
        sortable: true,
        filter: false,
        cellRenderer: (params) => (
          <div className="flex items-center justify-center h-full">
            <span className="text-xs font-semibold text-gray-500">
              {params.value}
            </span>
          </div>
        ),
      },
      {
        field: "name",
        headerName: "DRIVER NAME",
        sortable: true,
        filter: true,
        minWidth: 200,
        flex: 1.3,
        cellRenderer: (params) => {
          const item = params?.data?.raw || params?.data;
          const name = item?.name || "—";
          return (
            <div className="flex items-center gap-3 h-full py-1">
              <div className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-[#536EFF] shrink-0">
                <HiOutlineUser className="text-base" />
              </div>
              <div className="min-w-0">
                <span className="font-bold text-gray-800 text-sm block leading-tight truncate">
                  {name}
                </span>
                <span className="text-[11px] text-gray-400">
                  ID: #{item?.id}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        field: "phone_number",
        headerName: "PHONE NUMBER",
        sortable: true,
        filter: true,
        minWidth: 160,
        flex: 1,
        cellRenderer: (params) => {
          const phone = params?.value;
          if (!phone || phone === "—") {
            return <span className="text-gray-400 font-medium">—</span>;
          }
          return (
            <div className="flex items-center gap-2 h-full py-1">
              <HiOutlinePhone className="text-gray-400 text-base shrink-0" />
              <a
                href={`tel:${phone}`}
                className="text-gray-700 hover:text-[#536EFF] hover:underline font-medium text-sm font-mono tracking-tight"
                title={`Call ${phone}`}
              >
                {phone}
              </a>
            </div>
          );
        },
      },
      {
        field: "driving_licence_number",
        headerName: "DRIVING LICENCE NO",
        sortable: true,
        filter: true,
        minWidth: 200,
        flex: 1.2,
        cellRenderer: (params) => {
          const dl = params?.value;
          if (!dl || dl === "—") {
            return <span className="text-gray-400 font-medium">—</span>;
          }
          return (
            <div className="flex items-center gap-2 h-full py-1">
              <HiOutlineIdentification className="text-gray-400 text-base shrink-0" />
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-bold bg-slate-100 text-slate-800 border border-slate-300 uppercase tracking-wide">
                {dl}
              </span>
            </div>
          );
        },
      },
      {
        field: "adhaar_card_number",
        headerName: "AADHAAR CARD NO",
        sortable: true,
        filter: true,
        minWidth: 180,
        flex: 1.1,
        cellRenderer: (params) => {
          const aadhar = params?.value;
          if (!aadhar || aadhar === "—") {
            return <span className="text-gray-400 font-medium">—</span>;
          }
          return (
            <div className="flex items-center gap-2 h-full py-1">
              <HiOutlineCreditCard className="text-gray-400 text-base shrink-0" />
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-semibold bg-gray-50 text-gray-700 border border-gray-200 tracking-wider">
                {aadhar}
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
        minWidth: 140,
        flex: 0.8,
        cellRenderer: StatusToggleRendererDriver,
      },
      {
        headerName: "ACTIONS",
        field: "actions",
        minWidth: 180,
        flex: 1,
        sortable: false,
        filter: false,
        cellRenderer: (params) => {
          const item = params?.data?.raw || params?.data;
          return (
            <div className="flex items-center gap-2.5 h-full py-1 pr-4">
              <button
                type="button"
                onClick={() => handleOpenEdit(item)}
                title="Edit Driver"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border border-[#536EFF] text-[#536EFF] bg-white hover:bg-[#536EFF] hover:text-white transition-colors duration-150 cursor-pointer shadow-2xs shrink-0"
              >
                <BiSolidMessageSquareEdit className="text-base" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => handleOpenDelete(item)}
                title="Delete Driver"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border border-[#bf0300] text-[#bf0300] bg-white hover:bg-[#bf0300] hover:text-white transition-colors duration-150 cursor-pointer shadow-2xs shrink-0"
              >
                <MdDelete className="text-base" />
                Delete
              </button>
            </div>
          );
        },
      },
    ],
    [handleOpenEdit, handleOpenDelete]
  );

  const activeCount = useMemo(
    () => drivers.filter((d) => d.status === 1 || d.status === true).length,
    [drivers]
  );

  return (
    <div>
      <ToastContainer position="top-right" autoClose={3000} />

      {/* Main Table Card */}
      <div className="wrapper_area my-0 mx-auto p-6 rounded-xl bg-white shadow-sm border border-gray-100">
        <div className="h-full">
          {/* Header Row: Title on Left, Search + Add Driver Button on Right */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-5">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-2xl font-semibold text-gray-800">
                  Driver Management
                </h2>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-red-50 text-[#bf0300] border border-red-100">
                  {drivers.length} Total
                </span>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-100">
                  {activeCount} Active
                </span>
              </div>
              <p className="text-sm text-gray-500 mt-1">
                Manage registered drivers, licences, phone numbers, and Aadhaar verification
              </p>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="w-56 sm:w-64">
                <TextInput
                  type="text"
                  icon={HiOutlineSearch}
                  placeholder="Quick search drivers..."
                  value={quickFilterText}
                  onChange={(e) => setQuickFilterText(e.target.value)}
                  sizing="sm"
                />
              </div>

              <Button
                onClick={() => setOpenAddModal(true)}
                className="bg-[#bf0300] hover:bg-[#a01618] px-4 py-1 text-white hover:text-white text-base font-semibold flex justify-center items-center rounded-md transition-colors duration-200 shadow-sm shrink-0"
              >
                <CgAdd className="text-[18px] mr-1" />
                Add Driver
              </Button>
            </div>
          </div>

          {/* AG Grid Table */}
          <div
            className="ag-theme-alpine"
            style={{ height: 550, width: "100%" }}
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
                '<span class="ag-overlay-no-rows-center font-medium text-gray-500">No Drivers Found</span>'
              }
            />
          </div>
        </div>
      </div>

      {/* 1. Add Driver Modal */}
      {openAddModal && (
        <AddDriverModal
          isOpen={openAddModal}
          onClose={() => setOpenAddModal(false)}
          onDriverAdded={handleDriverAdded}
        />
      )}

      {/* 2. Edit Driver Modal */}
      {openEditModal && (
        <EditDriverModal
          isOpen={openEditModal}
          onClose={() => {
            setOpenEditModal(false);
            setSelectedDriver(null);
          }}
          driver={selectedDriver}
          onDriverUpdated={handleDriverUpdated}
        />
      )}

      {/* 3. Delete Driver Modal */}
      {openDeleteModal && (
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
      )}
    </div>
  );
};

export default Driver;

