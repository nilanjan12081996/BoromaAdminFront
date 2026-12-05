import React, { useState, useEffect } from "react";
import { Modal, Button, TextInput, Label } from "flowbite-react";
import { toast } from "react-toastify";
import nodeApi from "../../store/nodeApi";
import {
  MdDirectionsCar,
  MdDelete,
  MdClose,
  MdVerified,
  MdOutlineCalendarToday,
  MdOutlineWarningAmber,
  MdCheckCircle,
  MdCloudUpload,
  MdRefresh,
} from "react-icons/md";
import {
  BsEye,
  BsShieldCheck,
  BsFileEarmarkPdf,
  BsFileEarmarkText,
  BsDownload,
} from "react-icons/bs";
import { BiSolidMessageSquareEdit } from "react-icons/bi";
import { FaSmog, FaReceipt, FaPlus, FaCarSide, FaIdCard } from "react-icons/fa";
import { HiOutlineDocumentText } from "react-icons/hi";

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

// Calculate document status based on expiry date (Expiring Soon within 7 days) and DB status
const calculateStatus = (expDate, dbStatus = 1) => {
  if (dbStatus === 0 || dbStatus === "0") return "Inactive";
  if (!expDate) return "Pending";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(expDate);
  if (isNaN(expiry.getTime())) return "Valid";

  const diffDays = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return "Expired";
  if (diffDays <= 7) return "Expiring Soon";
  return "Valid";
};

// 6 Document Configurations (Fitness, Permit, Pollution, Tax, Insurance, RC)
const DOC_CONFIGS = [
  {
    key: "fitness",
    type: "Vehicle Fitness",
    icon: "fitness",
    subType: "Commercial Fitness Certificate",
    fetchPath: "/vehicle-fitness/vehical/",
    altFetchPaths: ["/vehicle-fitness/vehicle/", "/vehical-fitness/vehical/"],
    createPath: "/vehicle-fitness/uploadFitness",
    altCreatePaths: ["/vehicle-fitness/save", "/vehicle-fitness/create"],
    updatePath: (id) => `/vehicle-fitness/update/${id}`,
    deletePath: (id) => `/vehicle-fitness/delete/${id}`,
    togglePath: (id) => `/vehicle-fitness/${id}/toggle-status`,
  },
  {
    key: "permit",
    type: "Vehicle Permit",
    icon: "permit",
    subType: "Stage Carriage / Tourist Permit",
    fetchPath: "/vehicle-permit/vehical/",
    altFetchPaths: ["/vehicle-permit/vehicle/"],
    createPath: "/vehicle-permit/uploadPermit",
    altCreatePaths: ["/vehicle-permit/save", "/vehicle-permit/create"],
    updatePath: (id) => `/vehicle-permit/update/${id}`,
    deletePath: (id) => `/vehicle-permit/delete/${id}`,
    togglePath: (id) => `/vehicle-permit/${id}/toggle-status`,
  },
  {
    key: "pollution",
    type: "Pollution (PUC)",
    icon: "pollution",
    subType: "Pollution Under Control Certificate",
    fetchPath: "/vehicle-pollution/vehical/",
    altFetchPaths: ["/vehicle-pollution/vehicle/", "/vehicle-polution/vehical/", "/vehical-polution/vehical/"],
    createPath: "/vehicle-pollution/uploadPollution",
    altCreatePaths: ["/vehicle-pollution/save", "/vehicle-pollution/create"],
    updatePath: (id) => `/vehicle-pollution/update/${id}`,
    deletePath: (id) => `/vehicle-pollution/delete/${id}`,
    togglePath: (id) => `/vehicle-pollution/${id}/toggle-status`,
  },
  {
    key: "tax",
    type: "Vehicle Tax",
    icon: "tax",
    subType: "Motor Vehicle Road Tax Token",
    fetchPath: "/vehicle-tax/vehical/",
    altFetchPaths: ["/vehicle-tax/vehicle/", "/vehical-tax/vehical/"],
    createPath: "/vehicle-tax/uploadTax",
    altCreatePaths: ["/vehicle-tax/save", "/vehicle-tax/create"],
    updatePath: (id) => `/vehicle-tax/update/${id}`,
    deletePath: (id) => `/vehicle-tax/delete/${id}`,
    togglePath: (id) => `/vehicle-tax/${id}/toggle-status`,
  },
  {
    key: "insurance",
    type: "Vehicle Insurance",
    icon: "insurance",
    subType: "Motor Insurance Policy",
    fetchPath: "/vehicle-insurance/vehical/",
    altFetchPaths: ["/vehicle-insurance/vehicle/", "/vehical-insurance/vehical/"],
    createPath: "/vehicle-insurance/uploadInsurance",
    altCreatePaths: ["/vehicle-insurance/save", "/vehicle-insurance/create"],
    updatePath: (id) => `/vehicle-insurance/update/${id}`,
    deletePath: (id) => `/vehicle-insurance/delete/${id}`,
    togglePath: (id) => `/vehicle-insurance/${id}/toggle-status`,
  },
  {
    key: "rc",
    type: "Registration Certificate (RC)",
    icon: "rc",
    subType: "Vehicle Registration Certificate (Form 23)",
    fetchPath: "/vehicle-rc/vehical/",
    altFetchPaths: ["/vehicle-rc/vehicle/", "/vehical-rc/vehical/"],
    createPath: "/vehicle-rc/uploadRC",
    altCreatePaths: ["/vehicle-rc/save", "/vehicle-rc/create"],
    updatePath: (id) => `/vehicle-rc/update/${id}`,
    deletePath: (id) => `/vehicle-rc/delete/${id}`,
    togglePath: (id) => `/vehicle-rc/${id}/toggle-status`,
  },
];

// Helper to safely find document config by any string variation
const findConfigForType = (typeStr = "") => {
  const lower = String(typeStr || "").toLowerCase();
  if (lower.includes("fitness")) return DOC_CONFIGS.find((c) => c.key === "fitness") || DOC_CONFIGS[0];
  if (lower.includes("permit")) return DOC_CONFIGS.find((c) => c.key === "permit") || DOC_CONFIGS[1];
  if (lower.includes("pollut") || lower.includes("puc")) return DOC_CONFIGS.find((c) => c.key === "pollution") || DOC_CONFIGS[2];
  if (lower.includes("tax")) return DOC_CONFIGS.find((c) => c.key === "tax") || DOC_CONFIGS[3];
  if (lower.includes("insur")) return DOC_CONFIGS.find((c) => c.key === "insurance") || DOC_CONFIGS[4];
  if (lower.includes("rc") || lower.includes("regist")) return DOC_CONFIGS.find((c) => c.key === "rc") || DOC_CONFIGS[5];
  return DOC_CONFIGS[0];
};

const getDefaultDocuments = () =>
  DOC_CONFIGS.map((cfg) => ({
    id: null,
    configKey: cfg.key,
    type: cfg.type,
    subType: cfg.subType,
    expiryDate: "",
    status: "Pending",
    fileUrl: null,
    fileName: "",
    icon: cfg.icon,
    isUploaded: false,
    isLocal: false,
  }));

// Helper to read and save vehicle document records locally
const getLocalVehicleDocs = (vId) => {
  try {
    const saved = localStorage.getItem(`boroma_vehicle_docs_${vId}`);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.warn("Error reading local vehicle docs", e);
  }
  return {};
};

const saveLocalVehicleDocs = (vId, docKey, docData) => {
  try {
    const existing = getLocalVehicleDocs(vId);
    if (docData) {
      existing[docKey] = docData;
    } else {
      delete existing[docKey];
    }
    localStorage.setItem(`boroma_vehicle_docs_${vId}`, JSON.stringify(existing));
  } catch (e) {
    console.warn("Error saving local vehicle docs", e);
  }
};

const VehicleDetailsModal = ({ isOpen, onClose, vehicle, onDocumentsUpdated }) => {
  // Documents state (holds 6 standard document rows)
  const [documents, setDocuments] = useState(getDefaultDocuments);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Modals inside details
  const [viewingDoc, setViewingDoc] = useState(null);
  const [editingDoc, setEditingDoc] = useState(null);
  const [openAddDocModal, setOpenAddDocModal] = useState(false);

  // Edit form state
  const [editFormData, setEditFormData] = useState({
    id: null,
    type: "",
    expiryDate: "",
    file: null,
    fileName: "",
  });

  // Add form state
  const [addFormData, setAddFormData] = useState({
    type: "Vehicle Fitness",
    expiryDate: "",
    file: null,
    fileName: "",
  });

  const vehicleId = vehicle?.id || vehicle?.vehical_id || vehicle?.vehicle_id;
  const [vehicleDetails, setVehicleDetails] = useState(vehicle);

  // Fetch full vehicle details: GET /vehicle-details/:vehicle_id
  const fetchVehicleDetails = async (vId) => {
    if (!vId) return;
    try {
      let res;
      try {
        res = await nodeApi.get(`/category-vehicle-map/vehicle-details/${vId}`);
      } catch (err) {
        res = await nodeApi.get(`/vehicle-info/vehicle-details/${vId}`);
      }
      const data = res?.data?.data || res?.data?.result;
      if (data) {
        setVehicleDetails((prev) => ({ ...(prev || {}), ...data }));
      }
    } catch (e) {
      console.warn("Fetch vehicle details error:", e);
    }
  };

  // Fetch all 6 document records (from backend APIs with fallback)
  const fetchAllDocuments = async (vId) => {
    if (!vId) return;
    setLoadingDocs(true);

    try {
      const results = await Promise.allSettled(
        DOC_CONFIGS.map(async (cfg) => {
          try {
            return await nodeApi.get(`${cfg.fetchPath}${vId}`);
          } catch (firstErr) {
            if (cfg.altFetchPaths && cfg.altFetchPaths.length > 0) {
              for (const altPath of cfg.altFetchPaths) {
                try {
                  return await nodeApi.get(`${altPath}${vId}`);
                } catch (altErr) {}
              }
            }
            throw firstErr;
          }
        })
      );

      const localDocs = getLocalVehicleDocs(vId);

      const updatedDocs = DOC_CONFIGS.map((cfg, index) => {
        const res = results[index];
        let record = null;
        let isApiFulfilled = false;

        if (res.status === "fulfilled" && res.value?.data) {
          isApiFulfilled = true;
          const bodyData = res.value.data;
          const list = bodyData?.data || bodyData?.result || bodyData;
          if (Array.isArray(list) && list.length > 0) {
            record = list[0]; // Most recent record
          } else if (typeof list === "object" && list !== null && !Array.isArray(list) && (list.id || list.exp_date || list.document_url)) {
            record = list;
          }
        }

        if (record) {
          const expDate = record?.exp_date ? String(record.exp_date).split("T")[0] : "";
          const docUrl = record?.document_url || null;
          const cleanFile = docUrl ? docUrl.replace(/^.*[/\\]/, "") : null;
          const fullFileUrl = cleanFile ? `${baseURL}/uploads/${cleanFile}` : null;
          const dbStatus = record?.status !== undefined ? Number(record.status) : 1;

          return {
            id: record.id,
            configKey: cfg.key,
            type: cfg.type,
            icon: cfg.icon,
            subType: cfg.subType,
            expiryDate: expDate,
            rawStatus: dbStatus,
            status: calculateStatus(expDate, dbStatus),
            document_url: docUrl,
            fileUrl: fullFileUrl,
            fileName: cleanFile || "",
            isUploaded: !!expDate || !!docUrl,
            isLocal: false,
          };
        }

        // Only fallback to local if backend endpoint was unreachable / failed
        if (!isApiFulfilled) {
          const local = localDocs[cfg.key];
          if (local && (local.expiryDate || local.fileUrl)) {
            return {
              id: local.id || `local_${cfg.key}`,
              configKey: cfg.key,
              type: cfg.type,
              icon: cfg.icon,
              subType: cfg.subType,
              expiryDate: local.expiryDate || "",
              rawStatus: 1,
              status: calculateStatus(local.expiryDate, 1),
              document_url: local.fileUrl || null,
              fileUrl: local.fileUrl || null,
              fileName: local.fileName || "",
              isUploaded: true,
              isLocal: true,
            };
          }
        } else {
          // If backend responded with 200 and no record, clean up any stale local storage
          saveLocalVehicleDocs(vId, cfg.key, null);
        }

        return {
          id: null,
          configKey: cfg.key,
          type: cfg.type,
          icon: cfg.icon,
          subType: cfg.subType,
          expiryDate: "",
          rawStatus: 1,
          status: "Pending",
          document_url: null,
          fileUrl: null,
          fileName: "",
          isUploaded: false,
          isLocal: false,
        };
      });

      setDocuments(updatedDocs);
    } catch (err) {
      console.error("Error fetching vehicle compliance records:", err);
    } finally {
      setLoadingDocs(false);
    }
  };

  // Refresh document list and vehicle details when modal opens or vehicle ID changes
  useEffect(() => {
    setVehicleDetails(vehicle);
    if (isOpen && vehicleId) {
      fetchAllDocuments(vehicleId);
      fetchVehicleDetails(vehicleId);
    } else if (!isOpen) {
      setDocuments(getDefaultDocuments());
    }
  }, [isOpen, vehicleId, vehicle]);

  if (!vehicle) return null;

  const activeVehicle = vehicleDetails || vehicle;
  const vehicleNo = activeVehicle.vehicle_no || "—";
  const rawCats = Array.isArray(activeVehicle.categories)
    ? activeVehicle.categories
    : [];

  const TRANSPORT_KEYS = ["bus", "car"];
  const VEHICLE_TYPE_KEYS = [
    "sedan", "suv", "prem-sed", "prem-suv",
    "10-15 seater", "15-17 seater", "17-26 seater", "26-33 seater", "33-41 seater", "41-55 seater"
  ];
  const VEHICLE_MODEL_KEYS = [
    "swift", "dzire", "wagon-r", "innova",
    "bharat-benz", "royal-cruiser"
  ];
  const FUEL_TYPE_KEYS = ["petrol", "diesel", "cng", "ev"];

  const findCat = (keys) => {
    return rawCats.find((c) => {
      const s = (c.short_name || "").toLowerCase().trim();
      return keys.includes(s);
    });
  };

  const transportCat = findCat(TRANSPORT_KEYS);
  const vehicleTypeCat = findCat(VEHICLE_TYPE_KEYS);
  const vehicleModelCat = findCat(VEHICLE_MODEL_KEYS);
  const fuelTypeCat = findCat(FUEL_TYPE_KEYS);

  const isBus =
    transportCat?.short_name?.toLowerCase() === "bus" ||
    (activeVehicle.transport_type || "").toLowerCase() === "bus" ||
    (activeVehicle.category_name || "").toLowerCase().includes("bus") ||
    rawCats.some((c) => {
      const s = (c.short_name || "").toLowerCase();
      return s.includes("seater") || s.includes("benz") || s.includes("cruiser");
    }) ||
    Number(activeVehicle.no_of_seat) > 8;

  const transportType =
    activeVehicle.transport_type ||
    (transportCat ? transportCat.category_name || "Bus" : isBus ? "Bus" : "Car");

  const vehicleType =
    activeVehicle.vehicle_type ||
    (vehicleTypeCat ? vehicleTypeCat.category_name || vehicleTypeCat.short_name : "—");

  const vehicleModel =
    activeVehicle.vehicle_model ||
    (vehicleModelCat ? vehicleModelCat.category_name || vehicleModelCat.short_name : "—");

  const fuelType =
    activeVehicle.fuel_type ||
    (fuelTypeCat ? fuelTypeCat.category_name || fuelTypeCat.short_name : "—");

  const seats =
    activeVehicle.no_of_seat !== undefined && activeVehicle.no_of_seat !== null && activeVehicle.no_of_seat !== "NA"
      ? `${activeVehicle.no_of_seat} Seats`
      : activeVehicle.no_of_seats !== undefined && activeVehicle.no_of_seats !== null && activeVehicle.no_of_seats !== "NA"
      ? `${activeVehicle.no_of_seats} Seats`
      : "5 Seats";

  const images = Array.isArray(activeVehicle.images) ? activeVehicle.images : [];
  const firstUrl = getFirstImageUrl(images);
  const totalImages = images.length;

  // Render icon based on doc type
  const renderDocIcon = (icon) => {
    switch (icon) {
      case "fitness":
        return <BsShieldCheck className="text-emerald-600 text-lg" />;
      case "permit":
        return <HiOutlineDocumentText className="text-blue-600 text-lg" />;
      case "pollution":
        return <FaSmog className="text-cyan-600 text-lg" />;
      case "tax":
        return <FaReceipt className="text-purple-600 text-lg" />;
      case "insurance":
        return <BsShieldCheck className="text-amber-600 text-lg" />;
      case "rc":
        return <FaIdCard className="text-indigo-600 text-lg" />;
      default:
        return <BsFileEarmarkText className="text-gray-600 text-lg" />;
    }
  };

  // Status badge styling
  const renderStatusBadge = (status) => {
    if (status === "Inactive") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-600 border border-gray-300">
          <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
          Inactive
        </span>
      );
    }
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
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
        Expired
      </span>
    );
  };

  // Toggle Document Active / Inactive Status (Calls PATCH /:id/toggle-status)
  const handleToggleDocStatus = async (doc) => {
    if (!doc.id || String(doc.id).startsWith("local_")) {
      toast.info("Status toggle is available for records saved in backend.");
      return;
    }

    const cfg = findConfigForType(doc.type);
    if (!cfg || !cfg.togglePath) return;

    setActionLoading(true);
    try {
      await nodeApi.patch(cfg.togglePath(doc.id));
      toast.success(`"${doc.type}" status updated!`);
      if (vehicleId) await fetchAllDocuments(vehicleId);
      if (onDocumentsUpdated) onDocumentsUpdated();
    } catch (err) {
      console.error("Toggle status error:", err);
      const msg = err.response?.data?.message || err.message || "Failed to toggle status";
      toast.error(msg);
    } finally {
      setActionLoading(false);
    }
  };

  // Trigger file download reliably
  const handleDownloadFile = async (url, name) => {
    if (!url) return;
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = name || "document";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (e) {
      window.open(url, "_blank");
    }
  };

  // Open Add Document for a specific row
  const handleOpenAddForRow = (docType) => {
    const cfg = findConfigForType(docType);
    const matched = documents.find((d) => d.configKey === cfg.key);
    setAddFormData({
      type: cfg.type,
      expiryDate: matched?.expiryDate || "",
      file: null,
      fileName: matched?.fileName || "",
    });
    setOpenAddDocModal(true);
  };

  // Open Edit Document Modal
  const handleOpenEdit = (doc) => {
    setEditingDoc(doc);
    setEditFormData({
      id: doc.id,
      type: doc.type,
      expiryDate: doc.expiryDate || "",
      file: null,
      fileName: doc.fileName || "",
    });
  };

  // Add / Upload Document (Calls backend API or falls back to local storage)
  const handleSaveAdd = async (e) => {
    e.preventDefault();
    if (!vehicleId) {
      toast.error("Vehicle ID is missing");
      return;
    }
    if (!addFormData.type || !addFormData.expiryDate) {
      toast.error("Please provide an expiry date.");
      return;
    }

    const cfg = findConfigForType(addFormData.type);
    const existingDoc = documents.find((d) => d.configKey === cfg.key);

    setActionLoading(true);
    try {
      let fileDataUrl = null;
      if (addFormData.file) {
        try {
          fileDataUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(addFormData.file);
          });
        } catch (e) {}
      }

      const formData = new FormData();
      formData.append("vehical_id", vehicleId);
      formData.append("vehicle_id", vehicleId);
      formData.append("exp_date", addFormData.expiryDate);
      formData.append("status", 1);
      if (addFormData.file) {
        formData.append("document", addFormData.file);
      }

      let apiSuccess = false;
      let lastApiError = null;

      if (existingDoc && existingDoc.id && !existingDoc.isLocal) {
        try {
          await nodeApi.put(cfg.updatePath(existingDoc.id), formData);
          apiSuccess = true;
        } catch (updateErr) {
          lastApiError = updateErr;
          console.warn(`Update failed on ${cfg.updatePath(existingDoc.id)}, trying create:`, updateErr);
        }
      }

      if (!apiSuccess) {
        const createEndpoints = [cfg.createPath, ...(cfg.altCreatePaths || [])];
        for (const endpoint of createEndpoints) {
          try {
            await nodeApi.post(endpoint, formData);
            apiSuccess = true;
            break;
          } catch (createErr) {
            lastApiError = createErr;
            console.warn(`Failed POST to ${endpoint}:`, createErr);
          }
        }
      }

      if (apiSuccess) {
        toast.success(`"${cfg.type}" uploaded successfully!`);
        saveLocalVehicleDocs(vehicleId, cfg.key, null);
      } else {
        const errMsg = lastApiError?.response?.data?.message || lastApiError?.message || "Failed to save document";
        toast.error(errMsg);
        saveLocalVehicleDocs(vehicleId, cfg.key, {
          id: `local_${Date.now()}`,
          configKey: cfg.key,
          type: cfg.type,
          expiryDate: addFormData.expiryDate,
          fileUrl: fileDataUrl,
          fileName: addFormData.fileName || addFormData.file?.name || "",
        });
      }

      setOpenAddDocModal(false);
      await fetchAllDocuments(vehicleId);
      if (apiSuccess && onDocumentsUpdated) onDocumentsUpdated();
    } catch (err) {
      console.error("Save document error:", err);
      const msg =
        err.response?.data?.message || err.message || "Failed to save document";
      toast.error(msg);
    } finally {
      setActionLoading(false);
    }
  };

  // Save Edited Document (Calls backend API or falls back to local storage)
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editFormData.expiryDate) {
      toast.error("Please provide an expiry date.");
      return;
    }

    const cfg = findConfigForType(editFormData.type);

    setActionLoading(true);
    try {
      let fileDataUrl = editingDoc?.fileUrl;
      if (editFormData.file) {
        try {
          fileDataUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(editFormData.file);
          });
        } catch (e) {}
      }

      const formData = new FormData();
      if (vehicleId) {
        formData.append("vehical_id", vehicleId);
        formData.append("vehicle_id", vehicleId);
      }
      formData.append("exp_date", editFormData.expiryDate);
      formData.append("status", 1);
      if (editFormData.file) {
        formData.append("document", editFormData.file);
      }

      let apiSuccess = false;
      let lastApiError = null;

      if (editingDoc?.id && !editingDoc?.isLocal) {
        try {
          await nodeApi.put(cfg.updatePath(editingDoc.id), formData);
          apiSuccess = true;
        } catch (putErr) {
          lastApiError = putErr;
          console.warn(`Failed PUT to ${cfg.updatePath(editingDoc.id)}:`, putErr);
        }
      }

      if (!apiSuccess && vehicleId) {
        const createEndpoints = [cfg.createPath, ...(cfg.altCreatePaths || [])];
        for (const endpoint of createEndpoints) {
          try {
            await nodeApi.post(endpoint, formData);
            apiSuccess = true;
            break;
          } catch (postErr) {
            lastApiError = postErr;
          }
        }
      }

      if (apiSuccess) {
        toast.success(`"${cfg.type}" updated successfully!`);
        saveLocalVehicleDocs(vehicleId, cfg.key, null);
      } else {
        const errMsg = lastApiError?.response?.data?.message || lastApiError?.message || "Failed to update document";
        toast.error(errMsg);
        saveLocalVehicleDocs(vehicleId, cfg.key, {
          id: editingDoc?.id || `local_${Date.now()}`,
          configKey: cfg.key,
          type: cfg.type,
          expiryDate: editFormData.expiryDate,
          fileUrl: fileDataUrl,
          fileName: editFormData.fileName || editFormData.file?.name || editingDoc?.fileName || "",
        });
      }

      setEditingDoc(null);
      if (vehicleId) await fetchAllDocuments(vehicleId);
      if (apiSuccess && onDocumentsUpdated) onDocumentsUpdated();
    } catch (err) {
      console.error("Update document error:", err);
      const msg =
        err.response?.data?.message || err.message || "Failed to update document";
      toast.error(msg);
    } finally {
      setActionLoading(false);
    }
  };

  // Remove Document (Calls backend DELETE or deletes from local storage)
  const handleRemoveDoc = async (docId, docType) => {
    if (!window.confirm(`Are you sure you want to remove "${docType}"?`)) {
      return;
    }

    const cfg = findConfigForType(docType);
    saveLocalVehicleDocs(vehicleId, cfg.key, null);

    if (docId && cfg && !String(docId).startsWith("local_")) {
      setActionLoading(true);
      try {
        await nodeApi.delete(cfg.deletePath(docId));
        toast.success(`"${cfg.type}" deleted successfully!`);
        if (vehicleId) await fetchAllDocuments(vehicleId);
        if (onDocumentsUpdated) onDocumentsUpdated();
      } catch (err) {
        console.warn("Delete document error on backend:", err);
        const errMsg = err.response?.data?.message || err.message || `Failed to delete ${cfg.type}`;
        toast.error(errMsg);
        if (vehicleId) await fetchAllDocuments(vehicleId);
      } finally {
        setActionLoading(false);
      }
    } else {
      setDocuments((prev) =>
        prev.map((d) =>
          d.configKey === cfg.key
            ? {
                ...d,
                id: null,
                expiryDate: "",
                fileUrl: null,
                fileName: "",
                status: "Pending",
                isUploaded: false,
                isLocal: false,
              }
            : d
        )
      );
      toast.success(`"${cfg.type}" removed.`);
    }
  };

  return (
    <>
      <Modal show={isOpen} onClose={onClose} size="4xl" popup={false}>
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 bg-gradient-to-r from-gray-50 via-white to-gray-50 rounded-t-lg">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-50 text-[#bf0300] flex items-center justify-center font-bold">
              <FaCarSide className="text-base" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-gray-900 leading-tight">
                Vehicle Details &amp; Compliance
              </h3>
              <p className="text-[11px] text-gray-500">
                Fleet specs, photo and compliance documents
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700 hover:bg-gray-100 p-1.5 rounded-lg transition"
          >
            <MdClose className="text-lg" />
          </button>
        </div>

        {/* Modal Body */}
        <Modal.Body className="p-4 sm:p-5 space-y-4">
          {/* ============================================================ */}
          {/* TOP CARD: Vehicle Image on Left, Details on Right             */}
          {/* ============================================================ */}
          <div className="bg-white border border-gray-200 rounded-lg p-3.5 shadow-2xs flex flex-col sm:flex-row items-center sm:items-stretch gap-4">
            {/* Left: Vehicle Image */}
            <div className="relative w-32 h-28 sm:w-36 sm:h-28 rounded-md overflow-hidden bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0 shadow-inner group">
              {firstUrl ? (
                <img
                  src={firstUrl}
                  alt={vehicleNo}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  onError={(e) => {
                    e.target.style.display = "none";
                    if (e.target.nextSibling) {
                      e.target.nextSibling.style.display = "flex";
                    }
                  }}
                />
              ) : null}
              <div
                className={`w-full h-full flex-col items-center justify-center text-gray-400 ${
                  firstUrl ? "hidden" : "flex"
                }`}
              >
                <MdDirectionsCar className="text-3xl text-gray-300" />
                <span className="text-[10px] text-gray-400 mt-1 font-medium">No image</span>
              </div>
              {totalImages > 0 && (
                <span className="absolute bottom-1 right-1 bg-black/60 text-white text-[9px] px-1.5 py-0.5 rounded font-mono backdrop-blur-xs">
                  {totalImages} {totalImages === 1 ? "Photo" : "Photos"}
                </span>
              )}
            </div>

            {/* Right: Vehicle Specifications */}
            <div className="flex-1 flex flex-col justify-between w-full">
              <div>
                <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-gray-100">
                  {/* Plate display */}
                  <div className="inline-flex items-stretch border-2 border-gray-900 bg-white rounded shadow-2xs overflow-hidden select-none font-mono">
                    <div className="bg-[#003893] text-white px-1.5 py-0.5 flex flex-col items-center justify-center">
                      <span className="text-[5px] font-black text-amber-300 leading-none">●</span>
                      <span className="text-[6px] font-black tracking-tighter leading-none mt-0.5">IND</span>
                    </div>
                    <div className="px-2 py-0.5 bg-gradient-to-b from-white via-gray-50 to-gray-100 flex items-center justify-center">
                      <span className="font-black text-gray-900 text-xs tracking-wider uppercase">
                        {vehicleNo}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      activeVehicle.status === 1 || activeVehicle.status === true
                        ? "bg-green-50 text-green-700 border border-green-200"
                        : "bg-gray-100 text-gray-600 border border-gray-200"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        activeVehicle.status === 1 || activeVehicle.status === true
                          ? "bg-green-500"
                          : "bg-gray-400"
                      }`}
                    />
                    {activeVehicle.status === 1 || activeVehicle.status === true
                      ? "Active"
                      : "Inactive"}
                  </span>
                </div>

                {/* 6 Grid Specs */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  {/* 1. Transport */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-gray-500 text-[11px] font-medium">Transport:</span>
                    <span className="inline-flex items-center gap-1 font-bold text-gray-800 bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded text-[11px] uppercase">
                      {transportType === "Bus" ? "🚌 BUS" : "🚗 CAR"}
                    </span>
                  </div>

                  {/* 2. Type */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-gray-500 text-[11px] font-medium">Type:</span>
                    {vehicleType && vehicleType !== "—" ? (
                      <span className="font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded text-[11px]">
                        {vehicleType}
                      </span>
                    ) : (
                      <span className="text-gray-400 font-semibold px-2 py-0.5 text-[11px]">—</span>
                    )}
                  </div>

                  {/* 3. Model */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-gray-500 text-[11px] font-medium">Model:</span>
                    {vehicleModel && vehicleModel !== "—" ? (
                      <span className="font-semibold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded text-[11px]">
                        {vehicleModel}
                      </span>
                    ) : (
                      <span className="text-gray-400 font-semibold px-2 py-0.5 text-[11px]">—</span>
                    )}
                  </div>

                  {/* 4. Fuel */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-gray-500 text-[11px] font-medium">Fuel:</span>
                    {fuelType && fuelType !== "—" ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded text-[11px] capitalize">
                        ⛽ {fuelType}
                      </span>
                    ) : (
                      <span className="text-gray-400 font-semibold px-2 py-0.5 text-[11px]">—</span>
                    )}
                  </div>

                  {/* 5. Seats */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-gray-500 text-[11px] font-medium">Seats:</span>
                    <span className="font-semibold text-gray-800 bg-gray-100 px-2 py-0.5 rounded text-[11px]">
                      💺 {seats}
                    </span>
                  </div>

                  {/* 6. Compliance */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-gray-500 text-[11px] font-medium">Compliance:</span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                      <MdVerified className="text-emerald-500 text-xs" />
                      {documents.filter((d) => !!d.id || !!d.expiryDate || !!d.fileUrl).length} Docs
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom Quick Note */}
              <div className="mt-2 pt-1 border-t border-gray-100 text-[10px] text-gray-400 flex items-center justify-end">
                <span className="font-medium text-gray-500">
                  Last Updated: {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                </span>
              </div>
            </div>
          </div>

          {/* ============================================================ */}
          {/* BOTTOM SECTION: Documents Table Format                       */}
          {/* (Fitness, Permit, Pollution, Tax, Insurance, RC)             */}
          {/* ============================================================ */}
          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-2xs">
            {/* Header with Title and Status Badge */}
            <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                  Compliance Records
                </h4>
                <p className="text-[10px] text-gray-500">
                  Fitness, Permit, Pollution, Tax, Insurance &amp; RC details for {vehicleNo}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => vehicleId && fetchAllDocuments(vehicleId)}
                  disabled={loadingDocs}
                  className="p-1 text-gray-500 hover:text-gray-800 hover:bg-gray-200 rounded transition cursor-pointer"
                  title="Refresh compliance records"
                >
                  <MdRefresh className={`text-base ${loadingDocs ? "animate-spin text-[#bf0300]" : ""}`} />
                </button>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-600 bg-white px-2.5 py-1 rounded border border-gray-200 shadow-2xs">
                  <span>Completed:</span>
                  <span className="text-[#bf0300] font-bold">
                    {documents.filter((d) => !!d.id || !!d.expiryDate || !!d.fileUrl).length} / {documents.length}
                  </span>
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-100/70 border-b border-gray-200 text-gray-600 text-[11px] font-bold uppercase tracking-wider">
                    <th className="py-2.5 px-3.5 whitespace-nowrap">Document Name</th>
                    <th className="py-2.5 px-3 text-center whitespace-nowrap">Document</th>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">Expiry Date</th>
                    <th className="py-2.5 px-3 text-center whitespace-nowrap">Status</th>
                    <th className="py-2.5 px-3.5 text-center whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {loadingDocs ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-gray-500">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-4 h-4 border-2 border-[#bf0300] border-t-transparent rounded-full animate-spin"></div>
                          <span className="text-xs font-medium text-gray-600">Loading compliance records...</span>
                        </div>
                      </td>
                    </tr>
                  ) : documents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-5 text-center text-gray-400 text-xs">
                        No compliance items found.
                      </td>
                    </tr>
                  ) : (
                    documents.map((doc) => {
                      const isUploaded = !!doc.id || !!doc.expiryDate || !!doc.fileUrl;
                      return (
                        <tr
                          key={doc.configKey || doc.type}
                          className="hover:bg-gray-50/70 transition-colors"
                        >
                          {/* 1. Document Name */}
                          <td className="py-2.5 px-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-md bg-gray-50 border border-gray-200 flex items-center justify-center shrink-0">
                                {renderDocIcon(doc.icon)}
                              </div>
                              <div>
                                <span className="font-semibold text-gray-800 text-xs block">
                                  {doc.type}
                                </span>
                                {doc.subType && (
                                  <span className="text-[10px] text-gray-400 block">
                                    {doc.subType}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* 2. Document (View Button) */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            {doc.fileUrl ? (
                              <button
                                type="button"
                                onClick={() => setViewingDoc(doc)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded border border-[#0284c7] text-[#0284c7] bg-white hover:bg-[#0284c7] hover:text-white transition-colors duration-150 cursor-pointer shadow-2xs"
                                title="Click to view uploaded document"
                              >
                                <BsEye className="text-xs" />
                                View
                              </button>
                            ) : (
                              <span className="text-gray-400 text-xs font-mono">—</span>
                            )}
                          </td>

                          {/* 3. Expiry Date */}
                          <td className="py-2.5 px-3.5 whitespace-nowrap">
                            {doc.expiryDate ? (
                              <div className="flex items-center gap-1.5 text-gray-700 font-medium text-xs">
                                <MdOutlineCalendarToday className="text-gray-400 text-xs shrink-0" />
                                <span>
                                  {new Date(doc.expiryDate).toLocaleDateString(
                                    "en-GB",
                                    {
                                      day: "2-digit",
                                      month: "short",
                                      year: "numeric",
                                    }
                                  )}
                                </span>
                              </div>
                            ) : (
                              <span className="text-gray-400 text-xs font-mono">—</span>
                            )}
                          </td>

                          {/* 4. Status Badge */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            {isUploaded ? (
                              renderStatusBadge(doc.status)
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-500 border border-gray-200">
                                Pending
                              </span>
                            )}
                          </td>

                          {/* 5. Actions (Add, Edit & Remove) */}
                          <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1.5">
                              {/* Row-level Add Button */}
                              <button
                                type="button"
                                onClick={() => handleOpenAddForRow(doc.type)}
                                title={`Add / Upload ${doc.type}`}
                                disabled={actionLoading}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded bg-[#bf0300] hover:bg-[#a01618] text-white transition cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                <FaPlus className="text-[9px]" />
                                Add
                              </button>

                              {isUploaded && (
                                <>
                                  {/* Edit Button */}
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEdit(doc)}
                                    title="Edit Document"
                                    disabled={actionLoading}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded border border-[#536EFF] text-[#536EFF] bg-white hover:bg-[#536EFF] hover:text-white transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                  >
                                    <BiSolidMessageSquareEdit className="text-xs" />
                                    Edit
                                  </button>

                                  {/* Remove Button */}
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveDoc(doc.id, doc.type)}
                                    title="Remove Document"
                                    disabled={actionLoading}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded border border-[#bf0300] text-[#bf0300] bg-white hover:bg-[#bf0300] hover:text-white transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                  >
                                    <MdDelete className="text-xs" />
                                    Remove
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </Modal.Body>

        {/* Modal Footer */}
        <Modal.Footer className="px-5 py-3 bg-gray-50 border-t border-gray-200 flex items-center justify-end">
          <Button
            color="gray"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold rounded shadow-2xs cursor-pointer"
          >
            Close
          </Button>
        </Modal.Footer>
      </Modal>

      {/* ============================================================ */}
      {/* 1. DOCUMENT PREVIEW MODAL (Triggered by 'View' Button)        */}
      {/* ============================================================ */}
      {viewingDoc && (
        <Modal
          show={!!viewingDoc}
          onClose={() => setViewingDoc(null)}
          size="3xl"
          popup={false}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 bg-gray-50 rounded-t-lg">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-md bg-white border border-gray-200 flex items-center justify-center text-gray-700 shadow-2xs">
                {renderDocIcon(viewingDoc.icon)}
              </div>
              <div>
                <h4 className="text-sm font-bold text-gray-900 leading-tight">
                  {viewingDoc.type} &mdash; {vehicleNo}
                </h4>
                {viewingDoc.expiryDate ? (
                  <p className="text-[11px] text-gray-500">
                    Expiry Date:{" "}
                    <span className="font-semibold text-gray-800">
                      {new Date(viewingDoc.expiryDate).toLocaleDateString(
                        "en-GB",
                        {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        }
                      )}
                    </span>
                  </p>
                ) : (
                  <p className="text-[11px] text-gray-400">Compliance Document</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {viewingDoc.fileUrl && (
                <button
                  type="button"
                  onClick={() => handleDownloadFile(viewingDoc.fileUrl, viewingDoc.fileName || `${viewingDoc.type}`)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#bf0300] hover:bg-[#a01618] text-white transition shadow-2xs cursor-pointer"
                  title="Download Document"
                >
                  <BsDownload className="text-xs" />
                  <span>Download</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewingDoc(null)}
                className="text-gray-400 hover:text-gray-700 hover:bg-gray-200 p-1.5 rounded-lg transition"
              >
                <MdClose className="text-lg" />
              </button>
            </div>
          </div>

          {/* Modal Body: Displays the Uploaded Document Directly */}
          <Modal.Body className="p-4 sm:p-5">
            {viewingDoc.fileUrl ? (
              (() => {
                const isPdf =
                  (viewingDoc.fileName || viewingDoc.fileUrl)
                    ?.toLowerCase()
                    .endsWith(".pdf");

                if (isPdf) {
                  return (
                    <div className="w-full h-[60vh] rounded-lg overflow-hidden border border-gray-200 bg-gray-100 flex flex-col">
                      <iframe
                        src={viewingDoc.fileUrl}
                        title={viewingDoc.type}
                        className="w-full h-full border-0 rounded-lg"
                      />
                    </div>
                  );
                }

                return (
                  <div className="w-full flex items-center justify-center p-3 bg-gray-50 rounded-lg border border-gray-200 max-h-[60vh] overflow-auto">
                    <img
                      src={viewingDoc.fileUrl}
                      alt={viewingDoc.fileName || viewingDoc.type}
                      className="max-h-[55vh] max-w-full rounded-md object-contain shadow-xs"
                      onError={(e) => {
                        e.target.style.display = "none";
                      }}
                    />
                  </div>
                );
              })()
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mb-2">
                  <MdOutlineWarningAmber className="text-2xl" />
                </div>
                <p className="text-sm font-semibold text-gray-800">No Document File Uploaded</p>
                <p className="text-xs text-gray-400 mt-0.5">Only expiry date was recorded for this vehicle.</p>
              </div>
            )}
          </Modal.Body>

          {/* Modal Footer: Close Button on Right */}
          <Modal.Footer className="px-5 py-2.5 bg-gray-50 border-t border-gray-200 flex items-center justify-end">
            <Button
              color="gray"
              onClick={() => setViewingDoc(null)}
              className="px-4 py-1 text-xs font-semibold rounded"
            >
              Close
            </Button>
          </Modal.Footer>
        </Modal>
      )}

      {/* ============================================================ */}
      {/* 2. EDIT DOCUMENT MODAL (Triggered by 'Edit' Button)          */}
      {/* ============================================================ */}
      {editingDoc && (
        <Modal
          show={!!editingDoc}
          onClose={() => setEditingDoc(null)}
          size="md"
          popup={false}
        >
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200 bg-gray-50 rounded-t-lg">
            <h4 className="text-base font-bold text-gray-900">
              Edit Document &mdash; {editingDoc.type}
            </h4>
            <button
              type="button"
              onClick={() => setEditingDoc(null)}
              className="text-gray-400 hover:text-gray-700 p-1"
            >
              <MdClose className="text-xl" />
            </button>
          </div>

          <form onSubmit={handleSaveEdit}>
            <Modal.Body className="p-5 space-y-4">
              {/* Field 1: Document Type (Non-editable) */}
              <div>
                <Label htmlFor="edit_doc_type" value="Document Type" />
                <TextInput
                  id="edit_doc_type"
                  type="text"
                  className="mt-1"
                  value={editFormData.type || "Vehicle Document"}
                  readOnly
                  disabled
                />
              </div>

              <div>
                <Label htmlFor="edit_exp_d" value="Expiry Date *" />
                <TextInput
                  id="edit_exp_d"
                  type="date"
                  className="mt-1"
                  value={editFormData.expiryDate}
                  onChange={(e) =>
                    setEditFormData((prev) => ({
                      ...prev,
                      expiryDate: e.target.value,
                    }))
                  }
                  required
                />
              </div>

              {/* Upload Document File */}
              <div>
                <Label value="Upload Document File" />
                <label className="mt-1.5 flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-[#536EFF] cursor-pointer bg-gray-50/50 hover:bg-gray-50 transition">
                  <input
                    type="file"
                    className="hidden"
                    accept=".pdf,image/*"
                    onChange={(e) => {
                      const file = e.target.files && e.target.files[0];
                      if (file) {
                        setEditFormData((prev) => ({
                          ...prev,
                          file,
                          fileName: file.name,
                        }));
                      }
                    }}
                  />
                  <MdCloudUpload className="text-2xl text-gray-400 mb-1" />
                  {editFormData.fileName ? (
                    <div className="text-xs text-gray-700 font-medium">
                      Selected: <span className="text-[#536EFF] font-semibold">{editFormData.fileName}</span>
                      <p className="text-[10px] text-gray-400 mt-0.5">Click to replace file</p>
                    </div>
                  ) : (
                    <div className="text-xs text-gray-500">
                      <span>Upload PDF, JPG or PNG</span>
                      <p className="text-[10px] text-gray-400 mt-0.5">Click to browse or drop file</p>
                    </div>
                  )}
                </label>
              </div>
            </Modal.Body>

            <Modal.Footer className="px-5 py-3 bg-gray-50 border-t border-gray-200 flex justify-end gap-2">
              <Button
                color="gray"
                onClick={() => setEditingDoc(null)}
                disabled={actionLoading}
                className="px-3 py-1 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={actionLoading}
                className="bg-[#536EFF] hover:bg-[#4359db] text-white px-4 py-1 text-xs font-semibold rounded disabled:opacity-50"
              >
                {actionLoading ? "Saving..." : "Save Changes"}
              </Button>
            </Modal.Footer>
          </form>
        </Modal>
      )}

      {/* ============================================================ */}
      {/* 3. ADD NEW DOCUMENT MODAL                                    */}
      {/* ============================================================ */}
      {openAddDocModal && (
        <Modal
          show={openAddDocModal}
          onClose={() => setOpenAddDocModal(false)}
          size="md"
          popup={false}
        >
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200 bg-gray-50 rounded-t-lg">
            <h4 className="text-base font-bold text-gray-900">
              Add {addFormData.type || "Vehicle Document"}
            </h4>
            <button
              type="button"
              onClick={() => setOpenAddDocModal(false)}
              className="text-gray-400 hover:text-gray-700 p-1"
            >
              <MdClose className="text-xl" />
            </button>
          </div>

          <form onSubmit={handleSaveAdd}>
            <Modal.Body className="p-5 space-y-4">
              {/* Field 1: Document Type (Non-editable) */}
              <div>
                <Label htmlFor="doc_type" value="Document Type" />
                <TextInput
                  id="doc_type"
                  type="text"
                  className="mt-1"
                  value={addFormData.type || "Vehicle Document"}
                  readOnly
                  disabled
                />
              </div>

              {/* Field 2: Expiry Date * */}
              <div>
                <Label htmlFor="add_exp" value="Expiry Date *" />
                <TextInput
                  id="add_exp"
                  type="date"
                  className="mt-1"
                  value={addFormData.expiryDate}
                  onChange={(e) =>
                    setAddFormData((prev) => ({
                      ...prev,
                      expiryDate: e.target.value,
                    }))
                  }
                  required
                />
              </div>

              {/* Field 3: Upload Document File */}
              <div>
                <Label value="Upload Document File" />
                <label className="mt-1.5 flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-[#bf0300] cursor-pointer bg-gray-50/50 hover:bg-gray-50 transition">
                  <input
                    type="file"
                    className="hidden"
                    accept=".pdf,image/*"
                    onChange={(e) => {
                      const file = e.target.files && e.target.files[0];
                      if (file) {
                        setAddFormData((prev) => ({
                          ...prev,
                          file,
                          fileName: file.name,
                        }));
                      }
                    }}
                  />
                  <MdCloudUpload className="text-2xl text-gray-400 mb-1" />
                  {addFormData.fileName ? (
                    <div className="text-xs text-gray-700 font-medium">
                      Selected: <span className="text-[#bf0300] font-semibold">{addFormData.fileName}</span>
                      <p className="text-[10px] text-gray-400 mt-0.5">Click to choose another file</p>
                    </div>
                  ) : (
                    <div className="text-xs text-gray-500">
                      <span>Upload PDF, JPG or PNG</span>
                      <p className="text-[10px] text-gray-400 mt-0.5">Click to browse or drop document</p>
                    </div>
                  )}
                </label>
              </div>
            </Modal.Body>

            <Modal.Footer className="px-5 py-3 bg-gray-50 border-t border-gray-200 flex justify-end gap-2">
              <Button
                color="gray"
                onClick={() => setOpenAddDocModal(false)}
                disabled={actionLoading}
                className="px-3 py-1 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={actionLoading}
                className="bg-[#bf0300] hover:bg-[#a01618] text-white px-4 py-1 text-xs font-semibold rounded disabled:opacity-50"
              >
                {actionLoading ? "Uploading..." : "Add Document"}
              </Button>
            </Modal.Footer>
          </form>
        </Modal>
      )}
    </>
  );
};

export default VehicleDetailsModal;
