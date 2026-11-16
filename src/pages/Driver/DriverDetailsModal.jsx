import React, { useState, useEffect } from "react";
import { Modal, Button, TextInput, Label } from "flowbite-react";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import {
  getDriverDetails,
  saveDriverDetails,
  deleteDriverDetails,
} from "../../Reducer/DriverSlice";

const baseURL = import.meta.env.VITE_NODE_API_BASE_URL
  ? import.meta.env.VITE_NODE_API_BASE_URL.replace(/\/api\/?$/, "")
  : "http://localhost:5000";

const getFullDocUrl = (docUrl) => {
  if (!docUrl) return null;
  if (docUrl.startsWith("http://") || docUrl.startsWith("https://") || docUrl.startsWith("data:")) {
    return docUrl;
  }
  const clean = docUrl.replace(/^.*[/\\]/, "");
  return `${baseURL}/uploads/${clean}`;
};
import {
  HiOutlinePhone,
  HiOutlineMail,
} from "react-icons/hi";
import {
  BsEye,
  BsFileEarmarkPdf,
  BsFileEarmarkText,
  BsDownload,
} from "react-icons/bs";
import { BiSolidMessageSquareEdit, BiLoaderAlt } from "react-icons/bi";
import { MdDelete, MdClose, MdCheckCircle, MdOutlineWarningAmber, MdCloudUpload, MdAccountBalance } from "react-icons/md";
import { FaIdCard, FaAddressCard } from "react-icons/fa";
import { getDriverPhoto } from "./driverPhotoHelper";

// 3 Standard Driver Compliance Documents requested by user
const DRIVER_DOC_CONFIGS = [
  {
    key: "driving_licence",
    title: "Driving Licence",
    subType: "Commercial / Transport Driving Licence",
    icon: "licence",
    docType: "L",
  },
  {
    key: "aadhaar_card",
    title: "Aadhaar Card",
    subType: "Government UIDAI National Identity Card",
    icon: "aadhaar",
    docType: "A",
  },
  {
    key: "banking_details",
    title: "Banking Details",
    subType: "Bank Passbook / Cancelled Cheque",
    icon: "bank",
    docType: "BK",
  },
];

// Helper to calculate document validity
const calculateStatus = (expDate, isUploaded) => {
  if (!isUploaded) return "Pending";
  if (!expDate) return "Valid";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(expDate);
  if (isNaN(expiry.getTime())) return "Valid";

  const diffDays = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return "Expired";
  if (diffDays <= 15) return "Expiring Soon";
  return "Valid";
};

const DriverDetailsModal = ({
  isOpen,
  onClose,
  driver,
}) => {
  const dispatch = useDispatch();
  const driverId = driver?.id;
  const { driverDetailsList, detailsLoading } = useSelector(
    (state) => state.driver || {}
  );

  const [savingDoc, setSavingDoc] = useState(false);

  // Documents state (default structure)
  const [documents, setDocuments] = useState(() => {
    return DRIVER_DOC_CONFIGS.map((cfg) => ({
      key: cfg.key,
      title: cfg.title,
      subType: cfg.subType,
      id: null,
      expiryDate: "",
      fileUrl: null,
      fileName: "",
      isUploaded: false,
    }));
  });

  // Modals inside details
  const [viewingDoc, setViewingDoc] = useState(null);
  const [editingDoc, setEditingDoc] = useState(null);
  const [downloading, setDownloading] = useState(false);

  // Form state for add/edit document
  const [formData, setFormData] = useState({
    key: "driving_licence",
    title: "Driving Licence",
    expiryDate: "",
    file: null,
    fileName: "",
    fileUrl: null,
  });

  // Fetch driver compliance details from API when modal opens
  useEffect(() => {
    if (isOpen && driverId) {
      dispatch(getDriverDetails({ driver_id: driverId }));
    }
  }, [isOpen, driverId, dispatch]);

  // Sync documents from backend driverDetailsList
  useEffect(() => {
    const list = Array.isArray(driverDetailsList) ? driverDetailsList : [];
    const licenceDoc = list.find((d) => d.doc_type === "L");
    const aadhaarDoc = list.find((d) => d.doc_type === "A");
    const bankDoc = list.find((d) => d.doc_type === "BK");

    setDocuments([
      {
        key: "driving_licence",
        title: "Driving Licence",
        subType: "Commercial / Transport Driving Licence",
        icon: "licence",
        id: licenceDoc?.id || null,
        expiryDate: licenceDoc?.exp_date ? String(licenceDoc.exp_date).slice(0, 10) : "",
        doc_url: licenceDoc?.doc_url || null,
        fileUrl: getFullDocUrl(licenceDoc?.doc_url),
        fileName: licenceDoc?.doc_url ? licenceDoc.doc_url.replace(/^.*[/\\]/, "") : "",
        isUploaded: !!licenceDoc?.doc_url,
        status: licenceDoc?.status,
        raw: licenceDoc || null,
      },
      {
        key: "aadhaar_card",
        title: "Aadhaar Card",
        subType: "Government UIDAI National Identity Card",
        icon: "aadhaar",
        id: aadhaarDoc?.id || null,
        expiryDate: "",
        doc_url: aadhaarDoc?.doc_url || null,
        fileUrl: getFullDocUrl(aadhaarDoc?.doc_url),
        fileName: aadhaarDoc?.doc_url ? aadhaarDoc.doc_url.replace(/^.*[/\\]/, "") : "",
        isUploaded: !!aadhaarDoc?.doc_url,
        status: aadhaarDoc?.status,
        raw: aadhaarDoc || null,
      },
      {
        key: "banking_details",
        title: "Banking Details",
        subType: "Bank Passbook / Cancelled Cheque",
        icon: "bank",
        id: bankDoc?.id || null,
        expiryDate: "",
        doc_url: bankDoc?.doc_url || null,
        fileUrl: getFullDocUrl(bankDoc?.doc_url),
        fileName: bankDoc?.doc_url ? bankDoc.doc_url.replace(/^.*[/\\]/, "") : "",
        isUploaded: !!bankDoc?.doc_url,
        status: bankDoc?.status,
        raw: bankDoc || null,
      },
    ]);
  }, [driverDetailsList, driverId]);

  if (!driver) return null;

  const isActive = driver.status === 1 || driver.status === true;
  const driverName = driver.driver_name || driver.name || "Driver Details";
  const driverPhone = driver.driver_phone || driver.phone || driver.phone_number || "";
  const driverEmail = driver.driver_email || driver.email || "";
  const initials =
    driverName
      .split(" ")
      .map((w) => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "D";
  const driverPhoto = driver ? getDriverPhoto(driver) : null;

  // Completed count (uploaded documents)
  const completedCount = documents.filter((d) => d.isUploaded || d.fileUrl).length;

  // Open Add / Edit modal
  const handleOpenDocModal = (doc) => {
    setFormData({
      key: doc.key,
      title: doc.title,
      expiryDate: doc.expiryDate || "",
      file: null,
      fileName: doc.fileName || "",
      fileUrl: doc.fileUrl || null,
    });
    setEditingDoc(doc);
  };

  // Handle Save Document (Calls real API via Redux: saveDriverDetails)
  const handleSaveDocument = async (e) => {
    e.preventDefault();
    if (!driverId) {
      toast.error("Driver ID missing");
      return;
    }

    const isLicence = formData.key === "driving_licence";
    let docType = "L";
    if (formData.key === "aadhaar_card") docType = "A";
    if (formData.key === "banking_details") docType = "BK";

    if (isLicence && !formData.expiryDate) {
      toast.error("Please enter validity / expiry date for Driving Licence.");
      return;
    }

    if (!formData.file && !editingDoc?.isUploaded) {
      toast.error("Please select a document file to upload.");
      return;
    }

    setSavingDoc(true);
    const payload = new FormData();
    payload.append("driver_id", driverId);
    payload.append("doc_type", docType);
    if (formData.expiryDate && isLicence) {
      payload.append("exp_date", formData.expiryDate);
    }
    payload.append("status", 1);
    if (formData.file) {
      payload.append("file", formData.file);
      payload.append("doc_url", formData.file);
      payload.append("document", formData.file);
    }
    if (editingDoc?.id) {
      payload.append("id", editingDoc.id);
    }

    try {
      await dispatch(saveDriverDetails(payload)).unwrap();
      toast.success(`"${formData.title}" uploaded successfully!`);
      setEditingDoc(null);
      dispatch(getDriverDetails({ driver_id: driverId }));
    } catch (err) {
      console.error("Save document error:", err);
      const msg = typeof err === "string" ? err : err?.message || "Failed to upload document";
      toast.error(msg);
    } finally {
      setSavingDoc(false);
    }
  };

  // Handle File Input Selection
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFormData((prev) => ({
      ...prev,
      file: file,
      fileName: file.name,
      fileUrl: URL.createObjectURL(file),
    }));
  };

  // Handle Remove Document (Calls real API: deleteDriverDetails)
  const handleRemoveDoc = async (docKey, docTitle) => {
    const targetDoc = documents.find((d) => d.key === docKey);
    if (!targetDoc?.id) {
      toast.info(`No uploaded "${docTitle}" record to delete.`);
      return;
    }

    if (!window.confirm(`Are you sure you want to delete "${docTitle}"?`)) {
      return;
    }

    try {
      await dispatch(deleteDriverDetails({ id: targetDoc.id, driver_id: driverId })).unwrap();
      toast.success(`"${docTitle}" deleted successfully.`);
      dispatch(getDriverDetails({ driver_id: driverId }));
    } catch (err) {
      console.error("Delete document error:", err);
      const msg = typeof err === "string" ? err : err?.message || "Failed to delete document";
      toast.error(msg);
    }
  };

  // Helper to generate a clean download filename with extension
  const getDownloadFileName = (doc) => {
    if (!doc) return "driver_document.png";
    const safeDriver = (driverName || "driver").trim().replace(/[^a-zA-Z0-9_-]/g, "_");
    const safeTitle = (doc.title || doc.key || "document").trim().replace(/[^a-zA-Z0-9_-]/g, "_");
    const src = doc.fileName || doc.fileUrl || "";
    const match = src.split("?")[0].match(/\.([a-zA-Z0-9]+)$/);
    const ext = match ? `.${match[1]}` : (doc.fileUrl?.toLowerCase().endsWith(".pdf") ? ".pdf" : ".png");
    return `${safeDriver}_${safeTitle}${ext}`;
  };

  // Download document file reliably (fetches Blob to bypass browser cross-origin download restrictions)
  const handleDownloadFile = async (url, fallbackName) => {
    if (!url) {
      toast.error("Download URL not found");
      return;
    }

    let downloadFileName = fallbackName || "document";
    const cleanUrl = url.split("?")[0];
    const urlExtMatch = cleanUrl.match(/\.([a-zA-Z0-9]+)$/);
    if (!downloadFileName.includes(".") && urlExtMatch) {
      downloadFileName = `${downloadFileName}.${urlExtMatch[1]}`;
    }

    // Direct download if already data URL
    if (url.startsWith("data:")) {
      try {
        const link = document.createElement("a");
        link.href = url;
        link.download = downloadFileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success("Document downloaded successfully!");
        return;
      } catch (err) {
        console.warn("Data URL download error:", err);
      }
    }

    setDownloading(true);
    const toastId = toast.loading("Downloading document...");

    try {
      const response = await fetch(url, { method: "GET" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);

      // Guess extension from blob type if missing
      if (!downloadFileName.includes(".")) {
        if (blob.type === "application/pdf") downloadFileName += ".pdf";
        else if (blob.type === "image/jpeg") downloadFileName += ".jpg";
        else if (blob.type === "image/png") downloadFileName += ".png";
        else if (blob.type === "image/webp") downloadFileName += ".webp";
        else downloadFileName += ".png";
      }

      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = downloadFileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => {
        window.URL.revokeObjectURL(blobUrl);
      }, 1000);

      toast.update(toastId, {
        render: "Document downloaded successfully!",
        type: "success",
        isLoading: false,
        autoClose: 2500,
      });
    } catch (err) {
      console.warn("Direct blob download failed, falling back to new window:", err);
      // Fallback: Open in new window/tab if fetch is blocked
      try {
        const link = document.createElement("a");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.download = downloadFileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch (fallbackErr) {
        window.open(url, "_blank");
      }
      toast.update(toastId, {
        render: "Document opened in new tab. You can save it from there.",
        type: "info",
        isLoading: false,
        autoClose: 3500,
      });
    } finally {
      setDownloading(false);
    }
  };

  // Render Status Badge
  const renderStatusBadge = (status) => {
    if (status === "Valid") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <MdCheckCircle className="text-xs" />
          Valid
        </span>
      );
    }
    if (status === "Expiring Soon") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <MdOutlineWarningAmber className="text-xs" />
          Expiring Soon
        </span>
      );
    }
    if (status === "Expired") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
          Expired
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-500 border border-gray-200">
        Pending
      </span>
    );
  };

  return (
    <>
      {/* Compact modal centered in middle of screen (size="2xl") */}
      <Modal show={isOpen} size="2xl" onClose={onClose} popup={false}>
        {/* Modal Header without any ID */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 bg-gradient-to-r from-gray-50 via-white to-gray-50 rounded-t-lg">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-50 text-[#bf0300] flex items-center justify-center font-bold">
              <FaIdCard className="text-base" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-gray-900 leading-tight">
                Driver Details &amp; Compliance
              </h3>
              <p className="text-[11px] text-gray-400">
                Driver verification: Driving Licence, Aadhaar Card, and Banking Details
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700 hover:bg-gray-100 p-1.5 rounded-lg transition cursor-pointer"
          >
            <MdClose className="text-lg" />
          </button>
        </div>

        <Modal.Body className="p-4 sm:p-5 max-h-[75vh] overflow-y-auto space-y-4">
          {/* Top Profile Card Banner (Boroma Red Brand Gradient) */}
          <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-[#4f0605] via-[#780a08] to-[#9e100d] p-4 text-white shadow-md">
            {/* Decorative subtle circles matching brand */}
            <div className="absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-white/10 pointer-events-none" />
            <div className="absolute right-12 -top-6 w-20 h-20 rounded-full bg-white/5 pointer-events-none" />

            <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 text-center sm:text-left min-w-0">
                {driverPhoto ? (
                  <div
                    onClick={() =>
                      setViewingDoc({
                        title: `${driverName} — Profile Photo`,
                        fileUrl: driverPhoto,
                        fileName: `${driverName.replace(/\s+/g, "_")}_Profile_Photo.png`,
                      })
                    }
                    className="rounded-full overflow-hidden border-2 border-white/80 shadow-md shrink-0 bg-black/20 flex items-center justify-center cursor-pointer hover:ring-2 hover:ring-white/80 transition-all duration-150"
                    style={{
                      width: "72px",
                      height: "72px",
                      minWidth: "72px",
                      minHeight: "72px",
                      maxWidth: "72px",
                      maxHeight: "72px",
                    }}
                    title="Click to view full profile photo"
                  >
                    <img
                      src={driverPhoto}
                      alt={driverName}
                      className="w-full h-full object-cover rounded-full block"
                      style={{
                        width: "100%",
                        height: "100%",
                        maxWidth: "100%",
                        maxHeight: "100%",
                        objectFit: "cover",
                        display: "block",
                      }}
                    />
                  </div>
                ) : (
                  <div
                    className="rounded-full bg-gradient-to-br from-[#800a08] to-[#c7110e] border-2 border-white/80 flex items-center justify-center text-xl font-bold text-white shadow-inner shrink-0"
                    style={{
                      width: "72px",
                      height: "72px",
                      minWidth: "72px",
                      minHeight: "72px",
                      maxWidth: "72px",
                      maxHeight: "72px",
                    }}
                  >
                    {initials}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h3 className="text-base sm:text-lg font-bold text-white tracking-wide truncate">
                    {driverName}
                  </h3>

                  {/* Clean Contact Info inside banner */}
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-red-100/90">
                    {driverPhone && (
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <HiOutlinePhone className="text-green-400 text-sm" />
                        <a href={`tel:${driverPhone}`} className="hover:underline font-mono">
                          +91 {driverPhone}
                        </a>
                      </span>
                    )}
                    {driverEmail && (
                      <span className="inline-flex items-center gap-1 shrink-0 truncate max-w-[240px]">
                        <HiOutlineMail className="text-blue-300 text-sm" />
                        <a href={`mailto:${driverEmail}`} className="hover:underline truncate" title={driverEmail}>
                          {driverEmail}
                        </a>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Status Badge */}
              <div className="shrink-0">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${isActive
                      ? "bg-green-500/20 text-green-300 border border-green-400/30"
                      : "bg-gray-500/20 text-gray-300 border border-gray-400/30"
                    }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${isActive ? "bg-green-400" : "bg-gray-400"
                      }`}
                  />
                  {isActive ? "Active Account" : "Inactive Account"}
                </span>
              </div>
            </div>
          </div>

          {/* ============================================================ */}
          {/* COMPLIANCE DOCUMENTS TABLE (Driving Licence & Aadhaar Card)   */}
          {/* Per-row Actions: + Add, Edit, Delete                         */}
          {/* ============================================================ */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-2xs">
            {/* Header with Title and Completed Counter */}
            <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                  Compliance Records
                </h4>
                <p className="text-[10px] text-gray-500">
                  Driving Licence, Aadhaar Card, and Banking Details verification for {driverName}
                </p>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 bg-white px-2.5 py-1 rounded-lg border border-gray-200 shadow-2xs">
                <span>Completed:</span>
                <span className="text-[#bf0300] font-bold">
                  {completedCount} / {documents.length}
                </span>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-100/70 border-b border-gray-200 text-gray-600 text-[11px] font-bold uppercase tracking-wider">
                    <th className="py-2.5 px-3.5 whitespace-nowrap">Document Name</th>
                    <th className="py-2.5 px-2.5 text-center whitespace-nowrap">Document</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Expiry Date</th>
                    <th className="py-2.5 px-2.5 text-center whitespace-nowrap">Status</th>
                    <th className="py-2.5 px-3.5 text-center whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {documents.map((doc) => {
                    const isUploaded = !!doc.isUploaded || !!doc.fileUrl || !!doc.docNumber;
                    const status = calculateStatus(doc.expiryDate, isUploaded);

                    return (
                      <tr key={doc.key} className="hover:bg-gray-50/70 transition-colors">
                        {/* 1. Document Name & Icon */}
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-red-50 text-[#bf0300] flex items-center justify-center font-bold text-sm shrink-0">
                              {doc.key === "driving_licence" ? (
                                <FaIdCard />
                              ) : doc.key === "aadhaar_card" ? (
                                <FaAddressCard />
                              ) : (
                                <MdAccountBalance />
                              )}
                            </div>
                            <div>
                              <span className="font-bold text-gray-800 block text-xs">
                                {doc.title}
                              </span>
                              <span className="text-[10px] text-gray-400 block">
                                {doc.subType}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* 2. Document View Button */}
                        <td className="py-3 px-2.5 text-center whitespace-nowrap">
                          {isUploaded && doc.fileUrl ? (
                            <button
                              type="button"
                              onClick={() => setViewingDoc(doc)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded border border-[#0284c7] text-[#0284c7] bg-sky-50/50 hover:bg-[#0284c7] hover:text-white transition cursor-pointer shadow-2xs"
                              title="Click to view uploaded document"
                            >
                              <BsEye className="text-sm" />
                              View
                            </button>
                          ) : (
                            <span className="text-gray-400 font-medium">—</span>
                          )}
                        </td>

                        {/* 3. Expiry Date */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          {doc.key === "driving_licence" ? (
                            doc.expiryDate ? (
                              <span className="text-xs font-semibold text-gray-700 block">
                                {doc.expiryDate}
                              </span>
                            ) : (
                              <span className="text-gray-400 text-xs">—</span>
                            )
                          ) : (
                            <span className="text-gray-400 text-xs italic">N/A (Lifetime)</span>
                          )}
                        </td>

                        {/* 4. Status Badge */}
                        <td className="py-3 px-2.5 text-center whitespace-nowrap">
                          {renderStatusBadge(status)}
                        </td>

                        {/* 5. Actions per row: + Add, Edit, Delete */}
                        <td className="py-3 px-3.5 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            {/* Add / Upload Button */}
                            <button
                              type="button"
                              onClick={() => handleOpenDocModal(doc)}
                              title={isUploaded ? `Re-upload ${doc.title}` : `Upload ${doc.title}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded bg-[#bf0300] hover:bg-[#a01618] text-white transition cursor-pointer shadow-2xs"
                            >
                              + Add
                            </button>

                            {/* Edit Button */}
                            <button
                              type="button"
                              onClick={() => handleOpenDocModal(doc)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded border border-[#536EFF] text-[#536EFF] bg-white hover:bg-[#536EFF] hover:text-white transition cursor-pointer shadow-2xs"
                              title="Edit document details"
                            >
                              <BiSolidMessageSquareEdit className="text-xs" />
                              Edit
                            </button>

                            {/* Delete Button */}
                            <button
                              type="button"
                              onClick={() => handleRemoveDoc(doc.key, doc.title)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded border border-[#bf0300] text-[#bf0300] bg-white hover:bg-[#bf0300] hover:text-white transition cursor-pointer shadow-2xs"
                              title="Delete document"
                            >
                              <MdDelete className="text-xs" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </Modal.Body>

        {/* Modal Footer: Clean Close Button (Edit/Delete removed from footer and placed per-row in Actions) */}
        <Modal.Footer className="border-t border-gray-100 bg-gray-50/50 py-3 px-5 flex justify-end">
          <Button
            color="gray"
            size="sm"
            onClick={onClose}
            className="cursor-pointer font-medium"
          >
            Close
          </Button>
        </Modal.Footer>
      </Modal>

      {/* ============================================================ */}
      {/* ADD / EDIT DOCUMENT MODAL                                    */}
      {/* ============================================================ */}
      {editingDoc && (
        <Modal show={true} size="md" onClose={() => setEditingDoc(null)}>
          <form onSubmit={handleSaveDocument}>
            <Modal.Header className="border-b border-gray-100 py-3 px-5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-red-50 text-[#bf0300] flex items-center justify-center font-bold">
                  <MdCloudUpload className="text-lg" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-gray-800">
                    Upload {formData.title}
                  </h4>
                  <p className="text-[11px] text-gray-400">
                    Upload document file and enter verification details
                  </p>
                </div>
              </div>
            </Modal.Header>

            <Modal.Body className="p-5 space-y-4">
              {/* Expiry Date (Only for Driving Licence) */}
              {formData.key === "driving_licence" && (
                <div>
                  <div className="mb-1 block">
                    <Label
                      htmlFor="expiryDate"
                      value="Validity / Expiry Date *"
                      className="text-xs font-semibold text-gray-700"
                    />
                  </div>
                  <TextInput
                    id="expiryDate"
                    type="date"
                    required
                    value={formData.expiryDate}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, expiryDate: e.target.value }))
                    }
                  />
                </div>
              )}

              {/* File Upload */}
              <div>
                <div className="mb-1 block">
                  <Label
                    htmlFor="docFile"
                    value={`Select ${formData.title} File (Image or PDF) *`}
                    className="text-xs font-semibold text-gray-700"
                  />
                </div>
                <input
                  id="docFile"
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleFileChange}
                  className="block w-full text-xs text-gray-500 file:mr-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-red-50 file:text-[#bf0300] hover:file:bg-red-100 cursor-pointer border border-gray-200 rounded-lg p-1.5"
                />
                {formData.fileName && (
                  <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1">
                    <MdCheckCircle /> Selected: {formData.fileName}
                  </p>
                )}
              </div>
            </Modal.Body>

            <Modal.Footer className="border-t border-gray-100 py-3 px-5 flex justify-end gap-2">
              <Button
                color="gray"
                size="sm"
                onClick={() => setEditingDoc(null)}
                className="cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={savingDoc}
                className="bg-[#bf0300] hover:bg-[#a01618] text-white font-semibold cursor-pointer"
              >
                {savingDoc ? "Saving..." : "Save Document"}
              </Button>
            </Modal.Footer>
          </form>
        </Modal>
      )}

      {/* ============================================================ */}
      {/* DOCUMENT PREVIEW MODAL                                       */}
      {/* ============================================================ */}
      {viewingDoc && (
        <Modal show={true} size="lg" onClose={() => setViewingDoc(null)}>
          <Modal.Header className="border-b border-gray-100 py-3 px-5">
            <div className="flex items-center gap-2">
              <span className="font-bold text-gray-800 text-sm">
                Document Preview: {viewingDoc.title}
              </span>
            </div>
          </Modal.Header>

          <Modal.Body className="p-4 flex flex-col items-center justify-center min-h-[300px]">
            {viewingDoc.fileUrl ? (
              (viewingDoc.fileUrl.toLowerCase().endsWith(".pdf") || viewingDoc.fileUrl.startsWith("data:application/pdf")) ? (
                <div className="text-center p-6 space-y-3">
                  <BsFileEarmarkPdf className="text-6xl text-red-500 mx-auto" />
                  <p className="text-xs font-semibold text-gray-700">
                    {viewingDoc.fileName || "PDF Document"}
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <a
                      href={viewingDoc.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#536EFF] hover:bg-[#4359d9] text-white text-xs font-semibold rounded-lg shadow-sm"
                    >
                      <BsEye />
                      Open PDF in New Tab
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDownloadFile(viewingDoc.fileUrl, getDownloadFileName(viewingDoc))}
                      disabled={downloading}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-gray-700 hover:bg-gray-800 text-white text-xs font-semibold rounded-lg shadow-sm cursor-pointer transition disabled:opacity-50"
                    >
                      {downloading ? (
                        <BiLoaderAlt className="animate-spin text-sm" />
                      ) : (
                        <BsDownload className="text-sm" />
                      )}
                      <span>{downloading ? "Downloading..." : "Download"}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="w-full max-h-[450px] overflow-auto flex items-center justify-center bg-gray-50 rounded-lg p-2 border border-gray-200">
                  <img
                    src={viewingDoc.fileUrl}
                    alt={viewingDoc.title}
                    className="max-w-full max-h-[420px] object-contain rounded shadow-xs"
                  />
                </div>
              )
            ) : (
              <div className="text-center p-8 text-gray-400">
                <BsFileEarmarkText className="text-5xl mx-auto mb-2 opacity-50" />
                <p className="text-xs">No file uploaded for this document.</p>
              </div>
            )}
          </Modal.Body>

          <Modal.Footer className="border-t border-gray-100 py-2.5 px-5 flex justify-between items-center bg-gray-50/50">
            {viewingDoc.fileUrl ? (
              <button
                type="button"
                onClick={() =>
                  handleDownloadFile(
                    viewingDoc.fileUrl,
                    getDownloadFileName(viewingDoc)
                  )
                }
                disabled={downloading}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 hover:text-gray-900 transition shadow-2xs cursor-pointer disabled:opacity-50"
              >
                {downloading ? (
                  <BiLoaderAlt className="animate-spin text-sm text-[#bf0300]" />
                ) : (
                  <BsDownload className="text-sm" />
                )}
                <span>{downloading ? "Downloading..." : "Download"}</span>
              </button>
            ) : <div />}

            <Button
              color="gray"
              size="sm"
              onClick={() => setViewingDoc(null)}
              className="cursor-pointer"
            >
              Close
            </Button>
          </Modal.Footer>
        </Modal>
      )}
    </>
  );
};

export default DriverDetailsModal;
