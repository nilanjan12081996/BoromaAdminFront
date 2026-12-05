import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import nodeApi from "../store/nodeApi";

/**
 * =========================================================================
 * VEHICLE INFO API THUNKS (Connected to Node Backend: /api/vehicle-info)
 * Model fields:
 *  - id (BIGINT)
 *  - vehicle_no (STRING)
 *  - no_of_seat (INTEGER)
 *  - status (TINYINT: 1=active, 0=inactive)
 * Endpoints:
 *  - GET    /api/vehicle-info/get
 *  - POST   /api/vehicle-info/save
 *  - PUT    /api/vehicle-info/update/:id
 *  - DELETE /api/vehicle-info/delete/:id
 *  - PATCH  /api/vehicle-info/:id/toggle-status
 * =========================================================================
 */

// 1. GET ALL VEHICLE INFO (Complete vehicle details)
export const getAllVehicleInfo = createAsyncThunk(
  "vehicleInfo/getAllVehicleInfo",
  async (_, { rejectWithValue }) => {
    try {
      let response;
      try {
        response = await nodeApi.get("/category-vehicle-map/vehicle-details");
      } catch (err) {
        try {
          response = await nodeApi.get("/vehicle-info/vehicle-details");
        } catch (err2) {
          response = await nodeApi.get("/vehicle-info/details");
        }
      }
      if (response?.status === 200 || response?.data?.success) {
        return response?.data;
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(error?.response?.data || error?.message);
    }
  },
  {
    condition: (args, { getState }) => {
      if (args?.force) {
        return true;
      }
      const { vehicleInfo } = getState();
      if (vehicleInfo?.loading) {
        // Prevent duplicate concurrent requests
        return false;
      }
    },
  }
);

// 1.1 GET SINGLE VEHICLE DETAILS: /vehicle-details/:vehicle_id
export const getVehicleDetails = createAsyncThunk(
  "vehicleInfo/getVehicleDetails",
  async (vehicleId, { rejectWithValue }) => {
    try {
      let response;
      try {
        response = await nodeApi.get(
          `/category-vehicle-map/vehicle-details/${vehicleId}`
        );
      } catch (err) {
        try {
          response = await nodeApi.get(
            `/vehicle-info/vehicle-details/${vehicleId}`
          );
        } catch (err2) {
          response = await nodeApi.get(`/vehicle-info/details/${vehicleId}`);
        }
      }
      if (response?.status === 200 || response?.data?.success) {
        return response?.data;
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(error?.response?.data || error?.message);
    }
  }
);

// 1.2 GET COMPLETE VEHICLE DOCUMENTS COMPLIANCE LISTING
const DOC_SUMMARY_CONFIGS = [
  { key: "rc", label: "RC", isLifetimeAllowed: true, endpoints: ["/vehicle-rc/getAllRC", "/vehicle-rc/getAll"] },
  { key: "fitness", label: "Fitness", isLifetimeAllowed: false, endpoints: ["/vehicle-fitness/getAllFitness"] },
  { key: "insurance", label: "Insurance", isLifetimeAllowed: false, endpoints: ["/vehicle-insurance/getAllInsurance", "/vehicle-insurance/getAll"] },
  { key: "pollution", label: "PUC", isLifetimeAllowed: false, endpoints: ["/vehicle-pollution/getAllPollution", "/vehicle-polution/getAllPollution"] },
  { key: "permit", label: "Permit", isLifetimeAllowed: false, endpoints: ["/vehicle-permit/getAllPermit"] },
  { key: "tax", label: "Road Tax", isLifetimeAllowed: false, endpoints: ["/vehicle-tax/getAllTax"] },
];

const evaluateFallbackDoc = (record, isLifetimeAllowed) => {
  if (!record) {
    return { record_id: null, is_ok: false, label: "Need", status: "Missing", exp_date: null, days_left: null, document_url: null };
  }
  const dbStatus = record.status !== undefined && record.status !== null ? Number(record.status) : 1;
  const expDateStr = record.exp_date ? String(record.exp_date).split("T")[0] : null;
  if (dbStatus === 0) {
    return { record_id: record.id, is_ok: false, label: "Need", status: "Inactive", exp_date: expDateStr, days_left: null, document_url: record.document_url || null };
  }
  if (!expDateStr) {
    if (isLifetimeAllowed) {
      return { record_id: record.id, is_ok: true, label: "OK", status: "Lifetime", exp_date: null, days_left: null, document_url: record.document_url || null };
    }
    return { record_id: record.id, is_ok: false, label: "Need", status: "Pending", exp_date: null, days_left: null, document_url: record.document_url || null };
  }
  const parts = expDateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) {
    return { record_id: record.id, is_ok: true, label: "OK", status: "Valid", exp_date: expDateStr, days_left: null, document_url: record.document_url || null };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(parts[0], parts[1] - 1, parts[2]);
  expiry.setHours(0, 0, 0, 0);
  const diffDays = Math.round((expiry - today) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { record_id: record.id, is_ok: false, label: "Need", status: "Expired", exp_date: expDateStr, days_left: diffDays, document_url: record.document_url || null };
  }
  return {
    record_id: record.id,
    is_ok: true,
    label: "OK",
    status: diffDays <= 7 ? "Expiring Soon" : "Valid",
    exp_date: expDateStr,
    days_left: diffDays,
    document_url: record.document_url || null,
  };
};

const formatFallbackRequiredText = (labels) => {
  if (!labels.length) return "All OK";
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} & ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")} & ${labels[labels.length - 1]}`;
};

export const getVehiclesDocumentsSummary = createAsyncThunk(
  "vehicleInfo/getVehiclesDocumentsSummary",
  async (_, { rejectWithValue }) => {
    try {
      try {
        const response = await nodeApi.get("/vehicle-info/documents-summary");
        if (response?.status === 200 || response?.data?.success) {
          return response.data;
        }
      } catch (primaryErr) {
        if (primaryErr?.response?.status && primaryErr.response.status !== 404) {
          throw primaryErr;
        }
      }

      // Fallback: aggregate from vehicle list + 6 document endpoints
      let vehiclesRes;
      try {
        vehiclesRes = await nodeApi.get("/category-vehicle-map/vehicle-details");
      } catch {
        vehiclesRes = await nodeApi.get("/vehicle-info/vehicle-details");
      }
      const rawVehicles =
        vehiclesRes?.data?.data ||
        vehiclesRes?.data?.res ||
        vehiclesRes?.data?.vehicles ||
        (Array.isArray(vehiclesRes?.data) ? vehiclesRes.data : []);

      const docResponses = await Promise.all(
        DOC_SUMMARY_CONFIGS.map(async (cfg) => {
          for (const ep of cfg.endpoints) {
            try {
              const r = await nodeApi.get(ep);
              const list = r?.data?.data || r?.data?.result || (Array.isArray(r?.data) ? r.data : []);
              return Array.isArray(list) ? list : [];
            } catch {
              // try next alias
            }
          }
          return [];
        })
      );

      const docMaps = {};
      DOC_SUMMARY_CONFIGS.forEach((cfg, idx) => {
        const map = new Map();
        const sorted = [...docResponses[idx]].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
        for (const rec of sorted) {
          const vId = String(rec.vehical_id ?? rec.vehicle_id ?? "");
          if (vId && !map.has(vId)) map.set(vId, rec);
        }
        docMaps[cfg.key] = map;
      });

      const missingCounts = { rc: 0, fitness: 0, insurance: 0, pollution: 0, permit: 0, tax: 0 };
      let vehiclesRequiringDocuments = 0;
      let fullyCompliantVehicles = 0;

      const rows = rawVehicles.map((v) => {
        const vKey = String(v.id);
        const documents = {};
        const requiredDocs = [];
        DOC_SUMMARY_CONFIGS.forEach((cfg) => {
          const evalRes = evaluateFallbackDoc(docMaps[cfg.key].get(vKey) || null, cfg.isLifetimeAllowed);
          documents[cfg.key] = evalRes;
          if (!evalRes.is_ok) {
            requiredDocs.push(cfg.label);
            missingCounts[cfg.key] += 1;
          }
        });
        const needsDocuments = requiredDocs.length > 0;
        if (needsDocuments) vehiclesRequiringDocuments += 1;
        else fullyCompliantVehicles += 1;

        return {
          ...v,
          documents,
          required_documents: requiredDocs,
          required_documents_text: formatFallbackRequiredText(requiredDocs),
          needs_documents: needsDocuments,
          completed_count: DOC_SUMMARY_CONFIGS.length - requiredDocs.length,
          total_docs_count: DOC_SUMMARY_CONFIGS.length,
        };
      });

      return {
        success: true,
        summary: {
          total_vehicles: rows.length,
          vehicles_requiring_documents: vehiclesRequiringDocuments,
          fully_compliant_vehicles: fullyCompliantVehicles,
          missing_counts: missingCounts,
        },
        total: rows.length,
        data: rows,
      };
    } catch (error) {
      return rejectWithValue(error?.response?.data || error?.message);
    }
  }
);

// 2. CREATE VEHICLE INFO
export const createVehicleInfo = createAsyncThunk(
  "vehicleInfo/createVehicleInfo",
  async (payload, { rejectWithValue }) => {
    try {
      const response = await nodeApi.post("/vehicle-info/save", payload);
      if (
        response?.status === 200 ||
        response?.status === 201 ||
        response?.data?.success
      ) {
        return response?.data;
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(error?.response?.data || error?.message);
    }
  }
);

// 3. UPDATE VEHICLE INFO
export const updateVehicleInfo = createAsyncThunk(
  "vehicleInfo/updateVehicleInfo",
  async ({ id, ...payload }, { rejectWithValue }) => {
    try {
      const response = await nodeApi.put(`/vehicle-info/update/${id}`, payload);
      if (response?.status === 200 || response?.data?.success) {
        return response?.data;
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(error?.response?.data || error?.message);
    }
  }
);

// 4. DELETE VEHICLE INFO
export const deleteVehicleInfo = createAsyncThunk(
  "vehicleInfo/deleteVehicleInfo",
  async (id, { rejectWithValue }) => {
    try {
      const response = await nodeApi.delete(`/vehicle-info/delete/${id}`);
      if (response?.status === 200 || response?.data?.success) {
        return { id, ...(response?.data || {}) };
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(error?.response?.data || error?.message);
    }
  }
);

// 5. TOGGLE VEHICLE INFO STATUS
export const toggleVehicleInfoStatus = createAsyncThunk(
  "vehicleInfo/toggleVehicleInfoStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const response = await nodeApi.patch(`/vehicle-info/${id}/toggle-status`, {
        status,
      });
      if (response?.status === 200 || response?.data?.success) {
        return { id, status, ...(response?.data || {}) };
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(error?.response?.data || error?.message);
    }
  }
);

const initialState = {
  loading: false,
  error: null,
  vehicleInfoList: [],
  documentsSummaryList: [],
  documentsSummaryMeta: null,
  documentsSummaryLoading: false,
  documentsSummaryError: null,
  selectedVehicle: null,
  createSuccess: false,
  updateSuccess: false,
  deleteSuccess: false,
};

const VehicleInfoSlice = createSlice({
  name: "vehicleInfo",
  initialState,
  reducers: {
    clearVehicleInfoState: (state) => {
      state.error = null;
      state.createSuccess = false;
      state.updateSuccess = false;
      state.deleteSuccess = false;
      state.selectedVehicle = null;
    },
    setSelectedVehicle: (state, action) => {
      state.selectedVehicle = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // GET ALL
      .addCase(getAllVehicleInfo.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getAllVehicleInfo.fulfilled, (state, { payload }) => {
        state.loading = false;
        state.vehicleInfoList = payload;
        state.error = null;
      })
      .addCase(getAllVehicleInfo.rejected, (state, { payload, meta }) => {
        if (meta?.condition) return;
        state.loading = false;
        state.error = payload;
      })

      // GET DOCUMENTS SUMMARY
      .addCase(getVehiclesDocumentsSummary.pending, (state) => {
        state.documentsSummaryLoading = true;
        state.documentsSummaryError = null;
      })
      .addCase(getVehiclesDocumentsSummary.fulfilled, (state, { payload }) => {
        state.documentsSummaryLoading = false;
        state.documentsSummaryList = Array.isArray(payload?.data) ? payload.data : [];
        state.documentsSummaryMeta = payload?.summary || null;
        state.documentsSummaryError = null;
      })
      .addCase(getVehiclesDocumentsSummary.rejected, (state, { payload }) => {
        state.documentsSummaryLoading = false;
        state.documentsSummaryError = payload;
      })

      // CREATE
      .addCase(createVehicleInfo.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.createSuccess = false;
      })
      .addCase(createVehicleInfo.fulfilled, (state) => {
        state.loading = false;
        state.createSuccess = true;
        state.error = null;
      })
      .addCase(createVehicleInfo.rejected, (state, { payload }) => {
        state.loading = false;
        state.error = payload;
        state.createSuccess = false;
      })

      // UPDATE
      .addCase(updateVehicleInfo.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.updateSuccess = false;
      })
      .addCase(updateVehicleInfo.fulfilled, (state) => {
        state.loading = false;
        state.updateSuccess = true;
        state.error = null;
      })
      .addCase(updateVehicleInfo.rejected, (state, { payload }) => {
        state.loading = false;
        state.error = payload;
        state.updateSuccess = false;
      })

      // DELETE
      .addCase(deleteVehicleInfo.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.deleteSuccess = false;
      })
      .addCase(deleteVehicleInfo.fulfilled, (state) => {
        state.loading = false;
        state.deleteSuccess = true;
        state.error = null;
      })
      .addCase(deleteVehicleInfo.rejected, (state, { payload }) => {
        state.loading = false;
        state.error = payload;
        state.deleteSuccess = false;
      })

      // TOGGLE STATUS
      .addCase(toggleVehicleInfoStatus.pending, (state) => {
        state.loading = true;
      })
      .addCase(toggleVehicleInfoStatus.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(toggleVehicleInfoStatus.rejected, (state, { payload }) => {
        state.loading = false;
        state.error = payload;
      });
  },
});

export const { clearVehicleInfoState, setSelectedVehicle } =
  VehicleInfoSlice.actions;
export default VehicleInfoSlice.reducer;
