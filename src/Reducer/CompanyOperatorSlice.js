import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import nodeApi from "../store/nodeApi";

/**
 * =========================================================================
 * COMPANY OPERATOR (ADMIN) API THUNKS (Connected to: /api/company-operator)
 * Endpoints:
 * - router.post("/create", companyOperatorController.createCompanyOperator);
 * - router.get("/get-all", companyOperatorController.getAllCompanyOperators);
 * - router.get("/get/:id", companyOperatorController.getCompanyOperatorById);
 * - router.patch("/update/:id", companyOperatorController.updateCompanyOperator);
 * - router.patch("/toggle-status/:id", companyOperatorController.toggleCompanyOperatorStatus);
 * - router.patch("/toggle-approval/:id", companyOperatorController.toggleCompanyOperatorApproval);
 * - router.delete("/delete/:id", companyOperatorController.deleteCompanyOperator);
 * =========================================================================
 */

// 1. CREATE / REGISTER OPERATOR
export const createCompanyOperator = createAsyncThunk(
  "companyOperator/createCompanyOperator",
  async (userInput, { rejectWithValue }) => {
    try {
      const payload = {
        full_name: (userInput?.full_name || userInput?.name || userInput?.admin_name || "").trim(),
        email: (userInput?.email || userInput?.admin_email || "").trim().toLowerCase(),
        mobile: (userInput?.mobile || userInput?.phone || userInput?.admin_phone || "").trim(),
      };
      const companyId = userInput?.company_id ?? userInput?.companyId;
      if (companyId !== undefined && companyId !== null && companyId !== "") {
        payload.company_id = Number(companyId) || companyId;
      }

      const response = await nodeApi.post("/company-operator/create", payload);
      if (
        response?.status === 200 ||
        response?.status === 201 ||
        response?.data?.success
      ) {
        return response?.data;
      }
      return rejectWithValue(response?.data);
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || {
          message: error?.message || "Failed to create company admin",
        }
      );
    }
  }
);

// 2. GET ALL OPERATORS (?search=...&is_active=...&is_approved=...&page=...&limit=...)
export const getAllCompanyOperators = createAsyncThunk(
  "companyOperator/getAllCompanyOperators",
  async (params = {}, { rejectWithValue }) => {
    try {
      const queryParams = new URLSearchParams();
      if (params?.search && String(params.search).trim()) {
        queryParams.append("search", String(params.search).trim());
      }
      if (
        params?.is_active !== undefined &&
        params?.is_active !== "" &&
        params?.is_active !== "all"
      ) {
        queryParams.append("is_active", params.is_active);
      }
      if (
        params?.is_approved !== undefined &&
        params?.is_approved !== "" &&
        params?.is_approved !== "all"
      ) {
        queryParams.append("is_approved", params.is_approved);
      }
      if (params?.page) {
        queryParams.append("page", params.page);
      }
      if (params?.limit) {
        queryParams.append("limit", params.limit);
      }
      const companyId = params?.company_id ?? params?.companyId;
      if (companyId !== undefined && companyId !== null && companyId !== "") {
        queryParams.append("company_id", companyId);
      }

      const queryString = queryParams.toString();
      const url = queryString
        ? `/company-operator/get-all?${queryString}`
        : "/company-operator/get-all";

      const response = await nodeApi.get(url);
      if (response?.status === 200 || response?.data?.success) {
        return response?.data;
      }
      return rejectWithValue(response?.data);
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || {
          message: error?.message || "Failed to fetch company admins",
        }
      );
    }
  }
);

// 3. GET OPERATOR BY ID
export const getCompanyOperatorById = createAsyncThunk(
  "companyOperator/getCompanyOperatorById",
  async (id, { rejectWithValue }) => {
    try {
      const response = await nodeApi.get(`/company-operator/get/${id}`);
      if (response?.status === 200 || response?.data?.success) {
        return response?.data;
      }
      return rejectWithValue(response?.data);
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || {
          message: error?.message || "Failed to fetch company admin details",
        }
      );
    }
  }
);

// 4. UPDATE OPERATOR
export const updateCompanyOperator = createAsyncThunk(
  "companyOperator/updateCompanyOperator",
  async (userInput, { rejectWithValue }) => {
    try {
      const id = userInput?.id;
      if (!id) {
        return rejectWithValue({ message: "Operator ID is required" });
      }

      const payload = {};
      const fullName = userInput?.full_name ?? userInput?.name ?? userInput?.admin_name;
      const email = userInput?.email ?? userInput?.admin_email;
      const mobile = userInput?.mobile ?? userInput?.phone ?? userInput?.admin_phone;

      if (fullName !== undefined) payload.full_name = String(fullName).trim();
      if (email !== undefined) payload.email = String(email).trim().toLowerCase();
      if (mobile !== undefined) payload.mobile = String(mobile).trim();
      if (userInput?.avatar !== undefined) payload.avatar = userInput.avatar;
      if (userInput?.status_id !== undefined) payload.status_id = userInput.status_id;
      if (userInput?.is_active !== undefined) payload.is_active = Number(userInput.is_active);
      if (userInput?.is_approved !== undefined) payload.is_approved = Number(userInput.is_approved);
      if (userInput?.password && String(userInput.password).trim()) {
        payload.password = String(userInput.password).trim();
      }
      const companyId = userInput?.company_id ?? userInput?.companyId;
      if (companyId !== undefined && companyId !== null && companyId !== "") {
        payload.company_id = Number(companyId) || companyId;
      }

      const response = await nodeApi.patch(`/company-operator/update/${id}`, payload);
      if (response?.status === 200 || response?.data?.success) {
        return response?.data;
      }
      return rejectWithValue(response?.data);
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || {
          message: error?.message || "Failed to update company admin",
        }
      );
    }
  }
);

// 5. TOGGLE STATUS (is_active 1 <-> 0)
export const toggleCompanyOperatorStatus = createAsyncThunk(
  "companyOperator/toggleCompanyOperatorStatus",
  async (id, { rejectWithValue }) => {
    try {
      const operatorId = typeof id === "object" ? id?.id : id;
      const response = await nodeApi.patch(
        `/company-operator/toggle-status/${operatorId}`
      );
      if (response?.status === 200 || response?.data?.success) {
        return { id: operatorId, ...response?.data };
      }
      return rejectWithValue(response?.data);
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || {
          message: error?.message || "Failed to toggle admin active status",
        }
      );
    }
  }
);

// 6. TOGGLE APPROVAL (is_approved 1 <-> 0)
export const toggleCompanyOperatorApproval = createAsyncThunk(
  "companyOperator/toggleCompanyOperatorApproval",
  async (id, { rejectWithValue }) => {
    try {
      const operatorId = typeof id === "object" ? id?.id : id;
      const response = await nodeApi.patch(
        `/company-operator/toggle-approval/${operatorId}`
      );
      if (response?.status === 200 || response?.data?.success) {
        return { id: operatorId, ...response?.data };
      }
      return rejectWithValue(response?.data);
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || {
          message: error?.message || "Failed to toggle admin approval",
        }
      );
    }
  }
);

// 7. DELETE OPERATOR
export const deleteCompanyOperator = createAsyncThunk(
  "companyOperator/deleteCompanyOperator",
  async (id, { rejectWithValue }) => {
    try {
      const operatorId = typeof id === "object" ? id?.id : id;
      const response = await nodeApi.delete(
        `/company-operator/delete/${operatorId}`
      );
      if (response?.status === 200 || response?.data?.success) {
        return { id: operatorId, ...response?.data };
      }
      return rejectWithValue(response?.data);
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || {
          message: error?.message || "Failed to delete company admin",
        }
      );
    }
  }
);

const initialState = {
  loading: false,
  detailLoading: false,
  actionLoading: false,
  error: null,
  operatorList: [],
  total: 0,
  pagination: null,
  selectedOperator: null,
  lastCreatedOperator: null,
};

const CompanyOperatorSlice = createSlice({
  name: "companyOperator",
  initialState,
  reducers: {
    clearCompanyOperatorState: (state) => {
      state.error = null;
      state.selectedOperator = null;
      state.lastCreatedOperator = null;
    },
  },
  extraReducers: (builder) => {
    // GET ALL
    builder
      .addCase(getAllCompanyOperators.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getAllCompanyOperators.fulfilled, (state, action) => {
        state.loading = false;
        state.operatorList = action.payload?.data || [];
        state.total = action.payload?.total ?? state.operatorList.length;
        state.pagination = action.payload?.pagination || null;
      })
      .addCase(getAllCompanyOperators.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    // GET BY ID
    builder
      .addCase(getCompanyOperatorById.pending, (state) => {
        state.detailLoading = true;
        state.error = null;
      })
      .addCase(getCompanyOperatorById.fulfilled, (state, action) => {
        state.detailLoading = false;
        state.selectedOperator = action.payload?.data || null;
      })
      .addCase(getCompanyOperatorById.rejected, (state, action) => {
        state.detailLoading = false;
        state.error = action.payload;
      });

    // CREATE
    builder
      .addCase(createCompanyOperator.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(createCompanyOperator.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.lastCreatedOperator = action.payload;
        const created = action.payload?.data;
        if (created?.id) {
          state.operatorList = [created, ...state.operatorList];
          state.total += 1;
        }
      })
      .addCase(createCompanyOperator.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      });

    // UPDATE
    builder
      .addCase(updateCompanyOperator.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(updateCompanyOperator.fulfilled, (state, action) => {
        state.actionLoading = false;
        const updated = action.payload?.data;
        if (updated?.id) {
          state.operatorList = state.operatorList.map((op) =>
            Number(op.id) === Number(updated.id) ? { ...op, ...updated } : op
          );
          if (Number(state.selectedOperator?.id) === Number(updated.id)) {
            state.selectedOperator = { ...state.selectedOperator, ...updated };
          }
        }
      })
      .addCase(updateCompanyOperator.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      });

    // TOGGLE STATUS
    builder
      .addCase(toggleCompanyOperatorStatus.fulfilled, (state, action) => {
        const updated = action.payload?.data;
        const targetId = updated?.id ?? action.payload?.id;
        if (targetId) {
          state.operatorList = state.operatorList.map((op) =>
            Number(op.id) === Number(targetId)
              ? {
                  ...op,
                  is_active:
                    updated?.is_active !== undefined
                      ? updated.is_active
                      : op.is_active === 1
                      ? 0
                      : 1,
                  updated_at: updated?.updated_at ?? op.updated_at,
                }
              : op
          );
        }
      });

    // TOGGLE APPROVAL
    builder
      .addCase(toggleCompanyOperatorApproval.fulfilled, (state, action) => {
        const updated = action.payload?.data;
        const targetId = updated?.id ?? action.payload?.id;
        if (targetId) {
          state.operatorList = state.operatorList.map((op) =>
            Number(op.id) === Number(targetId)
              ? {
                  ...op,
                  is_approved:
                    updated?.is_approved !== undefined
                      ? updated.is_approved
                      : op.is_approved === 1
                      ? 0
                      : 1,
                  updated_at: updated?.updated_at ?? op.updated_at,
                }
              : op
          );
        }
      });

    // DELETE
    builder
      .addCase(deleteCompanyOperator.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(deleteCompanyOperator.fulfilled, (state, action) => {
        state.actionLoading = false;
        const deletedId = action.payload?.deleted_id ?? action.payload?.id;
        if (deletedId) {
          state.operatorList = state.operatorList.filter(
            (op) => Number(op.id) !== Number(deletedId)
          );
          state.total = Math.max(0, state.total - 1);
        }
      })
      .addCase(deleteCompanyOperator.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      });
  },
});

export const { clearCompanyOperatorState } = CompanyOperatorSlice.actions;
export default CompanyOperatorSlice.reducer;

