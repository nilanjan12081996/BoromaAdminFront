import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import nodeApi from "../store/nodeApi";

/**
 * =========================================================================
 * DRIVER API THUNKS (Connected to Node Backend: /api/driver)
 * Endpoints:
 * - router.post("/register", driverController.createDriver);
 * - router.get("/getAll", driverController.getAllDrivers);
 * - router.get("/get/:id", driverController.getDriverById);
 * - router.put("/update/:id", driverController.updateDriver);
 * - router.patch("/:id/toggle-status", driverController.toggleDriverStatus);
 * - router.delete("/delete/:id", driverController.deleteDriver);
 * =========================================================================
 */

// 1. GET ALL DRIVERS
export const getAllDrivers = createAsyncThunk(
  "driver/getAllDrivers",
  async (params = {}, { rejectWithValue }) => {
    try {
      const queryParams = new URLSearchParams();
      if (params.status !== undefined && params.status !== "" && params.status !== "all") {
        queryParams.append("status", params.status);
      }
      if (params.search && params.search.trim()) {
        queryParams.append("search", params.search.trim());
      }

      const queryString = queryParams.toString();
      const url = queryString ? `/driver/getAll?${queryString}` : "/driver/getAll";

      const response = await nodeApi.get(url);
      if (response?.status === 200 || response?.data?.success) {
        return response?.data;
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || { message: error?.message || "Failed to fetch drivers" }
      );
    }
  }
);

// 2. GET DRIVER BY ID
export const getDriverById = createAsyncThunk(
  "driver/getDriverById",
  async (id, { rejectWithValue }) => {
    try {
      const response = await nodeApi.get(`/driver/get/${id}`);
      if (response?.status === 200 || response?.data?.success) {
        return response?.data;
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || { message: error?.message || "Failed to fetch driver details" }
      );
    }
  }
);

// 3. CREATE / REGISTER DRIVER
export const createDriver = createAsyncThunk(
  "driver/createDriver",
  async (payload, { rejectWithValue, dispatch }) => {
    try {
      const response = await nodeApi.post("/driver/register", payload);
      if (
        response?.status === 200 ||
        response?.status === 201 ||
        response?.data?.success
      ) {
        dispatch(getAllDrivers());
        return response?.data;
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || { message: error?.message || "Failed to create driver" }
      );
    }
  }
);

// 4. UPDATE DRIVER
export const updateDriver = createAsyncThunk(
  "driver/updateDriver",
  async ({ id, ...payload }, { rejectWithValue, dispatch }) => {
    try {
      const response = await nodeApi.put(`/driver/update/${id}`, payload);
      if (response?.status === 200 || response?.data?.success) {
        dispatch(getAllDrivers());
        return response?.data;
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || { message: error?.message || "Failed to update driver" }
      );
    }
  }
);

// 5. TOGGLE DRIVER STATUS
export const toggleDriverStatus = createAsyncThunk(
  "driver/toggleDriverStatus",
  async (id, { rejectWithValue }) => {
    try {
      const response = await nodeApi.patch(`/driver/${id}/toggle-status`);
      if (response?.status === 200 || response?.data?.success) {
        return { id, data: response?.data };
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || { message: error?.message || "Failed to toggle driver status" }
      );
    }
  }
);

// 6. DELETE DRIVER
export const deleteDriver = createAsyncThunk(
  "driver/deleteDriver",
  async (id, { rejectWithValue, dispatch }) => {
    try {
      const response = await nodeApi.delete(`/driver/delete/${id}`);
      if (response?.status === 200 || response?.data?.success) {
        dispatch(getAllDrivers());
        return { id, data: response?.data };
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || { message: error?.message || "Failed to delete driver" }
      );
    }
  }
);

const initialState = {
  driverList: [],
  selectedDriver: null,
  total: 0,
  loading: false,
  actionLoading: false,
  error: null,
};

const DriverSlice = createSlice({
  name: "driver",
  initialState,
  reducers: {
    clearSelectedDriver: (state) => {
      state.selectedDriver = null;
    },
    clearDriverError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // GET ALL DRIVERS
      .addCase(getAllDrivers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getAllDrivers.fulfilled, (state, action) => {
        state.loading = false;
        state.driverList = action.payload?.data || [];
        state.total = action.payload?.total || action.payload?.data?.length || 0;
      })
      .addCase(getAllDrivers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || "Failed to load drivers";
      })

      // GET DRIVER BY ID
      .addCase(getDriverById.pending, (state) => {
        state.actionLoading = true;
      })
      .addCase(getDriverById.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.selectedDriver = action.payload?.data || null;
      })
      .addCase(getDriverById.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload?.message || "Failed to load driver";
      })

      // CREATE DRIVER
      .addCase(createDriver.pending, (state) => {
        state.actionLoading = true;
      })
      .addCase(createDriver.fulfilled, (state) => {
        state.actionLoading = false;
      })
      .addCase(createDriver.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload?.message || "Failed to create driver";
      })

      // UPDATE DRIVER
      .addCase(updateDriver.pending, (state) => {
        state.actionLoading = true;
      })
      .addCase(updateDriver.fulfilled, (state) => {
        state.actionLoading = false;
      })
      .addCase(updateDriver.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload?.message || "Failed to update driver";
      })

      // TOGGLE STATUS
      .addCase(toggleDriverStatus.fulfilled, (state, action) => {
        const id = action.payload?.id;
        const newStatus = action.payload?.data?.data?.status;
        const driver = state.driverList.find((d) => d.id === id);
        if (driver && newStatus !== undefined) {
          driver.status = newStatus;
        }
      })

      // DELETE DRIVER
      .addCase(deleteDriver.pending, (state) => {
        state.actionLoading = true;
      })
      .addCase(deleteDriver.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.driverList = state.driverList.filter((d) => d.id !== action.payload.id);
        state.total = Math.max(0, state.total - 1);
      })
      .addCase(deleteDriver.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload?.message || "Failed to delete driver";
      });
  },
});

export const { clearSelectedDriver, clearDriverError } = DriverSlice.actions;
export default DriverSlice.reducer;

