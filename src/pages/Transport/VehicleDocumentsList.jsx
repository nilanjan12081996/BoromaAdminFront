import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { TextInput, Select } from "flowbite-react";
import {
  MdCheckCircle,
  MdCancel,
  MdRefresh,
  MdDownload,
  MdOutlineWarningAmber,
  MdDirectionsCar,
  MdOpenInNew,
} from "react-icons/md";
import { HiOutlineSearch, HiOutlineDocumentReport } from "react-icons/hi";
import { getVehiclesDocumentsSummary } from "../../Reducer/VehicleInfoSlice";
import VehicleDetailsModal from "./VehicleDetailsModal";

const DOC_COLUMNS = [
  { key: "rc", header: "RC", subHeader: "(Lifetime)", shortName: "RC" },
  { key: "fitness", header: "Fitness", subHeader: "", shortName: "Fitness" },
  { key: "insurance", header: "Insurance", subHeader: "", shortName: "Insurance" },
  { key: "pollution", header: "PUC", subHeader: "", shortName: "PUC" },
  { key: "permit", header: "Permit", subHeader: "", shortName: "Permit" },
  { key: "tax", header: "Road Tax", subHeader: "", shortName: "Road Tax" },
];

const formatDateShort = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const escapeCsvValue = (val) => {
  const str = String(val ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const VehicleDocumentsList = ({ vehicleStatusFilter = "all" }) => {
  const dispatch = useDispatch();
  const {
    documentsSummaryList,
    documentsSummaryMeta,
    documentsSummaryLoading,
  } = useSelector((state) => state?.vehicleInfo || {});

  const [searchQuery, setSearchQuery] = useState("");
  const [complianceFilter, setComplianceFilter] = useState("all"); // all | required | complete
  const [docTypeFilter, setDocTypeFilter] = useState("all"); // all | rc | fitness | insurance | pollution | permit | tax
  const [activeStatusFilter, setActiveStatusFilter] = useState(vehicleStatusFilter);
  const [pageSize, setPageSize] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);

  // Modal state to view/upload/update documents directly from listing
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [openDetailsModal, setOpenDetailsModal] = useState(false);

  const loadDocumentsSummary = useCallback(() => {
    dispatch(getVehiclesDocumentsSummary());
  }, [dispatch]);

  useEffect(() => {
    loadDocumentsSummary();
  }, [loadDocumentsSummary]);

  useEffect(() => {
    setActiveStatusFilter(vehicleStatusFilter);
  }, [vehicleStatusFilter]);

  const vehicles = useMemo(
    () => (Array.isArray(documentsSummaryList) ? documentsSummaryList : []),
    [documentsSummaryList]
  );

  // Compute live summary metrics from current vehicle status slice
  const statusScopedVehicles = useMemo(() => {
    if (activeStatusFilter === "active") {
      return vehicles.filter((v) => v.status === 1 || v.status === true);
    }
    if (activeStatusFilter === "inactive") {
      return vehicles.filter((v) => v.status === 0 || v.status === false);
    }
    return vehicles;
  }, [vehicles, activeStatusFilter]);

  const summaryStats = useMemo(() => {
    const missingCounts = {
      rc: 0,
      fitness: 0,
      insurance: 0,
      pollution: 0,
      permit: 0,
      tax: 0,
    };
    let requiringDocs = 0;
    let allOk = 0;
    let expiringSoonCount = 0;

    statusScopedVehicles.forEach((v) => {
      if (v.needs_documents) requiringDocs += 1;
      else allOk += 1;

      let hasExpiringSoon = false;
      DOC_COLUMNS.forEach((col) => {
        const doc = v.documents?.[col.key];
        if (!doc?.is_ok) {
          missingCounts[col.key] += 1;
        } else if (doc?.status === "Expiring Soon") {
          hasExpiringSoon = true;
        }
      });
      if (hasExpiringSoon) expiringSoonCount += 1;
    });

    return {
      total: statusScopedVehicles.length,
      requiringDocs,
      allOk,
      expiringSoonCount,
      missingCounts:
        activeStatusFilter === "all" && documentsSummaryMeta?.missing_counts
          ? documentsSummaryMeta.missing_counts
          : missingCounts,
    };
  }, [statusScopedVehicles, activeStatusFilter, documentsSummaryMeta]);

  const filteredRows = useMemo(() => {
    return statusScopedVehicles.filter((v) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const vNo = (v.vehicle_no || "").toLowerCase();
        const reqText = (v.required_documents_text || "").toLowerCase();
        if (!vNo.includes(q) && !reqText.includes(q)) return false;
      }

      if (complianceFilter === "required" && !v.needs_documents) return false;
      if (complianceFilter === "complete" && v.needs_documents) return false;

      if (docTypeFilter !== "all") {
        const doc = v.documents?.[docTypeFilter];
        if (doc?.is_ok) return false;
      }

      return true;
    });
  }, [statusScopedVehicles, searchQuery, complianceFilter, docTypeFilter]);

  const effectivePageSize = pageSize === "all" ? Math.max(filteredRows.length, 1) : Number(pageSize);
  const totalPages = Math.ceil(filteredRows.length / effectivePageSize) || 1;
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedRows = useMemo(() => {
    if (pageSize === "all") return filteredRows;
    const start = (safeCurrentPage - 1) * effectivePageSize;
    return filteredRows.slice(start, start + effectivePageSize);
  }, [filteredRows, pageSize, safeCurrentPage, effectivePageSize]);

  const handleOpenVehicleDocs = (vehicleRow) => {
    setSelectedVehicle(vehicleRow);
    setOpenDetailsModal(true);
  };

  const handleExportCsv = () => {
    const headers = [
      "Sl. No.",
      "Vehicle No.",
      "RC (Lifetime)",
      "Fitness",
      "Fitness Expiry",
      "Insurance",
      "Insurance Expiry",
      "PUC",
      "PUC Expiry",
      "Permit",
      "Permit Expiry",
      "Road Tax",
      "Road Tax Expiry",
      "Required Documents",
    ];

    const csvRows = [headers.map(escapeCsvValue).join(",")];

    filteredRows.forEach((row, index) => {
      const d = row.documents || {};
      const line = [
        `${index + 1}.`,
        row.vehicle_no || "",
        d.rc?.is_ok ? "OK" : `Need (${d.rc?.status || "Missing"})`,
        d.fitness?.is_ok ? "OK" : `Need (${d.fitness?.status || "Missing"})`,
        d.fitness?.exp_date || "",
        d.insurance?.is_ok ? "OK" : `Need (${d.insurance?.status || "Missing"})`,
        d.insurance?.exp_date || "",
        d.pollution?.is_ok ? "OK" : `Need (${d.pollution?.status || "Missing"})`,
        d.pollution?.exp_date || "",
        d.permit?.is_ok ? "OK" : `Need (${d.permit?.status || "Missing"})`,
        d.permit?.exp_date || "",
        d.tax?.is_ok ? "OK" : `Need (${d.tax?.status || "Missing"})`,
        d.tax?.exp_date || "",
        row.required_documents_text || "All OK",
      ];
      csvRows.push(line.map(escapeCsvValue).join(","));
    });

    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `vehicle-documents-listing-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderDocCell = (doc, vehicleRow) => {
    const isOk = !!doc?.is_ok;
    const status = doc?.status || (isOk ? "Valid" : "Missing");
    const isExpiringSoon = isOk && status === "Expiring Soon";

    const tooltipParts = [status];
    if (doc?.exp_date) {
      tooltipParts.push(`Expiry: ${formatDateShort(doc.exp_date)}`);
    }
    if (typeof doc?.days_left === "number") {
      if (doc.days_left < 0) {
        tooltipParts.push(`Expired ${Math.abs(doc.days_left)} day(s) ago`);
      } else {
        tooltipParts.push(`${doc.days_left} day(s) left`);
      }
    }
    const tooltip = `${tooltipParts.join(" | ")} — Click to view or update`;

    return (
      <button
        type="button"
        onClick={() => handleOpenVehicleDocs(vehicleRow)}
        title={tooltip}
        className="w-full flex flex-col items-center justify-center py-1 px-1.5 rounded hover:bg-indigo-50/70 transition-colors cursor-pointer group"
      >
        {isOk ? (
          <div className="inline-flex items-center gap-1">
            <MdCheckCircle
              className={`text-base shrink-0 ${
                isExpiringSoon ? "text-amber-500" : "text-[#16a34a]"
              }`}
            />
            <span className="font-bold text-gray-800 text-xs">OK</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1">
            <MdCancel className="text-base text-[#dc2626] shrink-0" />
            <span className="font-bold text-[#dc2626] text-xs underline decoration-[#dc2626]/70 underline-offset-2">
              Need
            </span>
          </div>
        )}

        {/* Subtle detail hint */}
        {isExpiringSoon && (
          <span className="text-[9px] font-semibold text-amber-600 leading-tight mt-0.5">
            {doc.days_left === 0 ? "Exp Today" : `${doc.days_left}d left`}
          </span>
        )}
        {!isOk && status !== "Missing" && (
          <span className="text-[9px] font-medium text-red-500/90 leading-tight mt-0.5">
            {status}
          </span>
        )}
        {isOk && !isExpiringSoon && doc?.exp_date && (
          <span className="text-[9px] text-gray-400 leading-tight mt-0.5 hidden xl:block">
            {formatDateShort(doc.exp_date)}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            setComplianceFilter("all");
            setDocTypeFilter("all");
            setCurrentPage(1);
          }}
          className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
            complianceFilter === "all" && docTypeFilter === "all"
              ? "bg-[#0a2351] text-white border-[#0a2351] shadow-sm"
              : "bg-white text-gray-800 border-gray-200 hover:border-gray-300"
          }`}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider opacity-80">
            Total Vehicles
          </div>
          <div className="text-2xl font-extrabold mt-0.5">{summaryStats.total}</div>
          <div className="text-[10px] opacity-75 mt-0.5">Complete fleet listing</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setComplianceFilter("required");
            setDocTypeFilter("all");
            setCurrentPage(1);
          }}
          className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
            complianceFilter === "required"
              ? "bg-red-600 text-white border-red-600 shadow-sm"
              : "bg-red-50/60 text-red-900 border-red-200 hover:border-red-300"
          }`}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider opacity-85">
            Requiring Documents
          </div>
          <div className="text-2xl font-extrabold mt-0.5">{summaryStats.requiringDocs}</div>
          <div className="text-[10px] opacity-80 mt-0.5">Have 1 or more missing/expired papers</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setComplianceFilter("complete");
            setDocTypeFilter("all");
            setCurrentPage(1);
          }}
          className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
            complianceFilter === "complete"
              ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
              : "bg-emerald-50/60 text-emerald-900 border-emerald-200 hover:border-emerald-300"
          }`}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider opacity-85">
            All Papers OK
          </div>
          <div className="text-2xl font-extrabold mt-0.5">{summaryStats.allOk}</div>
          <div className="text-[10px] opacity-80 mt-0.5">Fully compliant (6 / 6 valid)</div>
        </button>

        <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/60 text-amber-900">
          <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider">
            <MdOutlineWarningAmber className="text-sm text-amber-600" />
            Expiring Soon (≤7d)
          </div>
          <div className="text-2xl font-extrabold mt-0.5">{summaryStats.expiringSoonCount}</div>
          <div className="text-[10px] opacity-80 mt-0.5">Vehicles with upcoming renewals</div>
        </div>
      </div>

      {/* Per-Document Need Breakdown Chips */}
      <div className="flex flex-wrap items-center gap-2 bg-gray-50/80 px-3.5 py-2.5 rounded-xl border border-gray-200">
        <span className="text-[11px] font-bold text-gray-600 uppercase tracking-wide mr-1">
          Papers Needed Breakdown:
        </span>
        {DOC_COLUMNS.map((col) => {
          const count = summaryStats.missingCounts?.[col.key] ?? 0;
          const isSelected = docTypeFilter === col.key;
          return (
            <button
              key={col.key}
              type="button"
              onClick={() => {
                setDocTypeFilter((prev) => (prev === col.key ? "all" : col.key));
                setCurrentPage(1);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                isSelected
                  ? "bg-[#bf0300] text-white border-[#bf0300] shadow-xs"
                  : count > 0
                  ? "bg-white text-gray-800 border-red-200 hover:border-red-400"
                  : "bg-white text-gray-500 border-gray-200 hover:border-gray-300"
              }`}
              title={`Filter vehicles needing ${col.header}`}
            >
              <span>{col.header}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  isSelected
                    ? "bg-white/20 text-white"
                    : count > 0
                    ? "bg-red-100 text-red-700"
                    : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search, Filter & Export Toolbar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-gray-50/70 p-3 rounded-xl border border-gray-200">
        <div className="flex-1 max-w-md">
          <TextInput
            type="text"
            icon={HiOutlineSearch}
            sizing="sm"
            placeholder="Search by vehicle number or required document..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            sizing="sm"
            value={complianceFilter}
            onChange={(e) => {
              setComplianceFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="text-xs"
          >
            <option value="all">Show: All Vehicles</option>
            <option value="required">Show: Requiring Documents Only</option>
            <option value="complete">Show: All Documents OK</option>
          </Select>

          <Select
            sizing="sm"
            value={docTypeFilter}
            onChange={(e) => {
              setDocTypeFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="text-xs"
          >
            <option value="all">Paper: All Types</option>
            {DOC_COLUMNS.map((c) => (
              <option key={c.key} value={c.key}>
                Need: {c.header}
              </option>
            ))}
          </Select>

          <Select
            sizing="sm"
            value={activeStatusFilter}
            onChange={(e) => {
              setActiveStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="text-xs"
          >
            <option value="all">Vehicle: All Status</option>
            <option value="active">Vehicle: Active Only</option>
            <option value="inactive">Vehicle: Inactive Only</option>
          </Select>

          <button
            type="button"
            onClick={loadDocumentsSummary}
            disabled={documentsSummaryLoading}
            title="Refresh documents listing"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 text-xs font-semibold transition cursor-pointer"
          >
            <MdRefresh
              className={`text-sm ${documentsSummaryLoading ? "animate-spin text-[#bf0300]" : ""}`}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRows.length === 0}
            title="Export this listing to CSV / Excel"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0a2351] hover:bg-[#133675] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            <MdDownload className="text-sm" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Main Matrix Table (Modeled after Client Reference Sheet) */}
      <div className="rounded-xl overflow-hidden border border-gray-300 shadow-sm bg-white">
        {/* Navy Banner Title */}
        <div className="bg-[#072146] text-white px-5 py-3.5 text-center border-b border-[#0c3166]">
          <div className="flex items-center justify-center gap-2">
            <HiOutlineDocumentReport className="text-xl text-amber-300 shrink-0" />
            <h3 className="text-base sm:text-lg font-extrabold tracking-wide">
              Vehicles Requiring Documents – Complete List
            </h3>
          </div>
          <p className="text-[11px] text-blue-100/90 mt-0.5">
            {complianceFilter === "required"
              ? `Showing ${filteredRows.length} vehicle(s) requiring documents`
              : complianceFilter === "complete"
              ? `Showing ${filteredRows.length} fully compliant vehicle(s)`
              : `Showing ${filteredRows.length} of ${summaryStats.total} vehicle(s) — Click any row or status to view or upload documents`}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-[#0b2a57] text-white text-xs font-bold tracking-wide">
                <th className="py-2.5 px-3 border-r border-blue-900/60 text-center w-16 whitespace-nowrap">
                  Sl. No.
                </th>
                <th className="py-2.5 px-4 border-r border-blue-900/60 whitespace-nowrap min-w-[170px]">
                  Vehicle No.
                </th>
                {DOC_COLUMNS.map((col) => (
                  <th
                    key={col.key}
                    className="py-2 px-2.5 border-r border-blue-900/60 text-center whitespace-nowrap min-w-[95px]"
                  >
                    <div className="leading-tight">{col.header}</div>
                    {col.subHeader && (
                      <div className="text-[10px] font-medium text-blue-200 leading-tight">
                        {col.subHeader}
                      </div>
                    )}
                  </th>
                ))}
                <th className="py-2.5 px-4 border-r border-blue-900/60 whitespace-nowrap min-w-[180px]">
                  Required Documents
                </th>
                <th className="py-2.5 px-3 text-center whitespace-nowrap w-24">
                  Manage
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-200 text-xs">
              {documentsSummaryLoading && vehicles.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-gray-500">
                    <div className="flex items-center justify-center gap-2.5">
                      <div className="w-5 h-5 border-2 border-[#0a2351] border-t-transparent rounded-full animate-spin" />
                      <span className="font-semibold text-gray-600">
                        Loading vehicle compliance documents...
                      </span>
                    </div>
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-gray-500">
                    <div className="flex flex-col items-center justify-center gap-1.5">
                      <MdDirectionsCar className="text-3xl text-gray-300" />
                      <span className="font-bold text-gray-700">
                        No vehicles match the selected filters
                      </span>
                      <span className="text-[11px] text-gray-400">
                        Try clearing your search or switching the filter above.
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row, index) => {
                  const serialNo =
                    pageSize === "all"
                      ? index + 1
                      : (safeCurrentPage - 1) * effectivePageSize + index + 1;
                  const docs = row.documents || {};
                  const isRowEven = index % 2 === 1;

                  return (
                    <tr
                      key={row.id || serialNo}
                      className={`${
                        isRowEven ? "bg-slate-50/70" : "bg-white"
                      } hover:bg-blue-50/50 transition-colors`}
                    >
                      {/* Sl. No. */}
                      <td className="py-2 px-3 border-r border-gray-200 text-center font-bold text-gray-800 whitespace-nowrap">
                        {serialNo}.
                      </td>

                      {/* Vehicle No. */}
                      <td className="py-2 px-4 border-r border-gray-200 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenVehicleDocs(row)}
                          className="text-left font-extrabold text-gray-900 hover:text-[#0a2351] hover:underline cursor-pointer flex items-center gap-2"
                          title="Click to open vehicle compliance details"
                        >
                          <span className="uppercase tracking-wide">
                            {row.vehicle_no || "—"}
                          </span>
                          {row.status === 0 && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-gray-200 text-gray-600">
                              Inactive
                            </span>
                          )}
                        </button>
                      </td>

                      {/* 6 Document Status Columns */}
                      {DOC_COLUMNS.map((col) => (
                        <td
                          key={col.key}
                          className="py-1 px-1.5 border-r border-gray-200 text-center align-middle"
                        >
                          {renderDocCell(docs[col.key], row)}
                        </td>
                      ))}

                      {/* Required Documents Summary Column */}
                      <td className="py-2 px-4 border-r border-gray-200">
                        {row.needs_documents ? (
                          <span className="font-bold text-gray-900">
                            {row.required_documents_text}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <MdCheckCircle className="text-xs" />
                            All OK
                          </span>
                        )}
                      </td>

                      {/* Manage Action */}
                      <td className="py-2 px-3 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenVehicleDocs(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold border border-[#0284c7] text-[#0284c7] bg-white hover:bg-[#0284c7] hover:text-white transition-colors cursor-pointer"
                        >
                          <MdOpenInNew className="text-xs" />
                          {row.needs_documents ? "Upload" : "View"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-gray-50 border-t border-gray-200 text-xs">
          <div className="flex items-center gap-3 text-gray-600">
            <span>
              Showing{" "}
              <strong>
                {filteredRows.length === 0
                  ? 0
                  : pageSize === "all"
                  ? 1
                  : (safeCurrentPage - 1) * effectivePageSize + 1}
              </strong>{" "}
              -{" "}
              <strong>
                {pageSize === "all"
                  ? filteredRows.length
                  : Math.min(safeCurrentPage * effectivePageSize, filteredRows.length)}
              </strong>{" "}
              of <strong>{filteredRows.length}</strong> vehicles
            </span>

            <div className="flex items-center gap-1.5">
              <span className="text-gray-500">Rows:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  const val = e.target.value;
                  setPageSize(val === "all" ? "all" : Number(val));
                  setCurrentPage(1);
                }}
                className="border border-gray-300 rounded px-2 py-0.5 text-xs bg-white text-gray-700"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value="all">All</option>
              </select>
            </div>
          </div>

          {pageSize !== "all" && totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeCurrentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <span className="px-2 font-semibold text-gray-700">
                Page {safeCurrentPage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={safeCurrentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Vehicle Details & Compliance Modal */}
      {openDetailsModal && (
        <VehicleDetailsModal
          isOpen={openDetailsModal}
          onClose={() => {
            setOpenDetailsModal(false);
            setSelectedVehicle(null);
          }}
          vehicle={selectedVehicle}
          onDocumentsUpdated={loadDocumentsSummary}
        />
      )}
    </div>
  );
};

export default VehicleDocumentsList;
