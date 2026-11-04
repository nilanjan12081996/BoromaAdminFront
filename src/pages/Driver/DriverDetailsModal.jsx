import React, { useState, useEffect } from "react";
import { Modal, Button, TextInput, Label } from "flowbite-react";
import { toast } from "react-toastify";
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
import { BiSolidMessageSquareEdit } from "react-icons/bi";
import { MdDelete, MdClose, MdCheckCircle, MdOutlineWarningAmber, MdCloudUpload } from "react-icons/md";
import { FaIdCard, FaAddressCard } from "react-icons/fa";

// 2 Standard Driver Compliance Documents requested by user
const DRIVER_DOC_CONFIGS = [
  {
    key: "driving_licence",
    title: "Driving Licence",
    subType: "Commercial / Transport Driving Licence",
    icon: "licence",
    placeholderNum: "e.g. WB-02-2024-0012345",
  },
  {
    key: "aadhaar_card",
    title: "Aadhaar Card",
    subType: "Government UIDAI National Identity Card",
    icon: "aadhaar",
    placeholderNum: "e.g. 4589 1234 5678",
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
  const driverId = driver?.id;
  const storageKey = driverId ? `boroma_driver_docs_${driverId}` : null;

  // Documents state
  const [documents, setDocuments] = useState(() => {
    return DRIVER_DOC_CONFIGS.map((cfg) => ({
      key: cfg.key,
      title: cfg.title,
      subType: cfg.subType,
      docNumber: "",
      expiryDate: "",
      fileUrl: null,
      fileName: "",
      isUploaded: false,
    }));
  });

  // Modals inside details
  const [viewingDoc, setViewingDoc] = useState(null);
  const [editingDoc, setEditingDoc] = useState(null);

  // Form state for add/edit document
  const [formData, setFormData] = useState({
    key: "driving_licence",
    title: "Driving Licence",
    docNumber: "",
    expiryDate: "",
    file: null,
    fileName: "",
    fileUrl: null,
  });

  // Load saved documents for this driver from localStorage on mount or driver change
  useEffect(() => {
    if (storageKey) {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setDocuments(parsed);
            return;
          }
        }
      } catch (e) {
        console.warn("Failed to load driver docs from storage", e);
      }
    }

    // Default empty documents
    setDocuments(
      DRIVER_DOC_CONFIGS.map((cfg) => ({
        key: cfg.key,
        title: cfg.title,
        subType: cfg.subType,
        docNumber: "",
        expiryDate: "",
        fileUrl: null,
        fileName: "",
        isUploaded: false,
      }))
    );
  }, [storageKey, isOpen]);

  // Save documents to localStorage whenever they change
  const saveDocsToStorage = (updatedDocs) => {
    setDocuments(updatedDocs);
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(updatedDocs));
      } catch (e) {
        console.warn("Failed to save driver docs to storage", e);
      }
    }
  };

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

  // Completed count (uploaded documents)
  const completedCount = documents.filter((d) => d.isUploaded || d.fileUrl || d.docNumber).length;

  // Open Add / Edit modal
  const handleOpenDocModal = (doc) => {
    setFormData({
      key: doc.key,
      title: doc.title,
      docNumber: doc.docNumber || "",
      expiryDate: doc.expiryDate || "",
      file: null,
      fileName: doc.fileName || "",
      fileUrl: doc.fileUrl || null,
    });
    setEditingDoc(doc);
  };

  // Handle Save Document
  const handleSaveDocument = (e) => {
    e.preventDefault();

    const updated = documents.map((d) => {
      if (d.key === formData.key) {
        return {
          ...d,
          docNumber: formData.docNumber.trim(),
          expiryDate: formData.expiryDate,
          fileName: formData.fileName || d.fileName,
          fileUrl: formData.fileUrl || d.fileUrl,
          isUploaded: true,
        };
      }
      return d;
    });

    saveDocsToStorage(updated);
    toast.success(`"${formData.title}" saved successfully!`);
    setEditingDoc(null);
  };

  // Handle File Input Selection
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setFormData((prev) => ({
        ...prev,
        file: file,
        fileName: file.name,
        fileUrl: reader.result,
      }));
    };
    reader.readAsDataURL(file);
  };

  // Handle Remove Document
  const handleRemoveDoc = (docKey, docTitle) => {
    const targetDoc = documents.find((d) => d.key === docKey);
    const hasData = targetDoc && (targetDoc.isUploaded || targetDoc.fileUrl || targetDoc.docNumber);

    if (!hasData) {
      toast.info(`No "${docTitle}" record to delete.`);
      return;
    }

    if (!window.confirm(`Are you sure you want to delete "${docTitle}"?`)) {
      return;
    }

    const updated = documents.map((d) => {
      if (d.key === docKey) {
        return {
          ...d,
          docNumber: "",
          expiryDate: "",
          fileUrl: null,
          fileName: "",
          isUploaded: false,
        };
      }
      return d;
    });

    saveDocsToStorage(updated);
    toast.success(`"${docTitle}" deleted successfully.`);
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
                Driver verification, Driving Licence, and Aadhaar Card documents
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
          {/* Top Profile Card Banner (No ID shown) */}
          <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-slate-800 via-indigo-900 to-slate-900 p-4 text-white shadow-md">
            <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 text-center sm:text-left">
                <div className="w-13 h-13 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-lg font-bold text-white shadow-inner shrink-0">
                  {initials}
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white tracking-wide">
                    {driverName}
                  </h3>

                  {/* Clean Contact Info inside banner */}
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-indigo-100">
                    {driverPhone && (
                      <span className="inline-flex items-center gap-1">
                        <HiOutlinePhone className="text-green-400 text-sm" />
                        <a href={`tel:${driverPhone}`} className="hover:underline font-mono">
                          +91 {driverPhone}
                        </a>
                      </span>
                    )}
                    {driverEmail && (
                      <span className="inline-flex items-center gap-1">
                        <HiOutlineMail className="text-blue-300 text-sm" />
                        <a href={`mailto:${driverEmail}`} className="hover:underline">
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
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                    isActive
                      ? "bg-green-500/20 text-green-300 border border-green-400/30"
                      : "bg-gray-500/20 text-gray-300 border border-gray-400/30"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isActive ? "bg-green-400" : "bg-gray-400"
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
                  Driving Licence and Aadhaar Card verification for {driverName}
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
                    <th className="py-2.5 px-3 whitespace-nowrap">Doc Number / Expiry</th>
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
                              ) : (
                                <FaAddressCard />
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
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded border border-[#0284c7] text-[#0284c7] bg-sky-50/50 hover:bg-[#0284c7] hover:text-white transition cursor-pointer shadow-2xs"
                              title="Click to view uploaded document"
                            >
                              <BsEye className="text-xs" />
                              View
                            </button>
                          ) : (
                            <span className="text-gray-400 font-medium">—</span>
                          )}
                        </td>

                        {/* 3. Doc Number / Expiry Date */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div>
                            {doc.docNumber ? (
                              <span className="font-mono font-bold text-gray-800 block text-xs">
                                {doc.docNumber}
                              </span>
                            ) : null}
                            {doc.expiryDate ? (
                              <span className="text-[11px] text-gray-500 block">
                                Exp: {doc.expiryDate}
                              </span>
                            ) : (
                              !doc.docNumber && (
                                <span className="text-gray-400 font-medium">—</span>
                              )
                            )}
                          </div>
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
              {/* Document Number */}
              <div>
                <div className="mb-1 block">
                  <Label
                    htmlFor="docNumber"
                    value={`${formData.title} Number`}
                    className="text-xs font-semibold text-gray-700"
                  />
                </div>
                <TextInput
                  id="docNumber"
                  type="text"
                  placeholder={
                    formData.key === "driving_licence"
                      ? "e.g. WB-02-2024-0012345"
                      : "e.g. 4589 1234 5678"
                  }
                  value={formData.docNumber}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, docNumber: e.target.value }))
                  }
                />
              </div>

              {/* Expiry Date (primarily for Driving Licence) */}
              <div>
                <div className="mb-1 block">
                  <Label
                    htmlFor="expiryDate"
                    value={
                      formData.key === "driving_licence"
                        ? "Validity / Expiry Date *"
                        : "Expiry Date (Optional)"
                    }
                    className="text-xs font-semibold text-gray-700"
                  />
                </div>
                <TextInput
                  id="expiryDate"
                  type="date"
                  value={formData.expiryDate}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, expiryDate: e.target.value }))
                  }
                />
              </div>

              {/* File Upload */}
              <div>
                <div className="mb-1 block">
                  <Label
                    htmlFor="docFile"
                    value="Select Document File (Image or PDF)"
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
                className="bg-[#bf0300] hover:bg-[#a01618] text-white font-semibold cursor-pointer"
              >
                Save Document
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
              {viewingDoc.docNumber && (
                <span className="text-xs text-gray-500 font-mono">
                  ({viewingDoc.docNumber})
                </span>
              )}
            </div>
          </Modal.Header>

          <Modal.Body className="p-4 flex flex-col items-center justify-center min-h-[300px]">
            {viewingDoc.fileUrl ? (
              viewingDoc.fileUrl.startsWith("data:application/pdf") ? (
                <div className="text-center p-6 space-y-3">
                  <BsFileEarmarkPdf className="text-6xl text-red-500 mx-auto" />
                  <p className="text-xs font-semibold text-gray-700">
                    {viewingDoc.fileName || "PDF Document"}
                  </p>
                  <a
                    href={viewingDoc.fileUrl}
                    download={viewingDoc.fileName || `${viewingDoc.key}.pdf`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#536EFF] hover:bg-[#4359d9] text-white text-xs font-semibold rounded-lg shadow-sm"
                  >
                    <BsDownload />
                    Download PDF
                  </a>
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

          <Modal.Footer className="border-t border-gray-100 py-2.5 px-5 flex justify-between">
            {viewingDoc.fileUrl ? (
              <a
                href={viewingDoc.fileUrl}
                download={viewingDoc.fileName || `${viewingDoc.key}.png`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded border border-gray-300 text-gray-700 hover:bg-gray-100"
              >
                <BsDownload />
                Download
              </a>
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
