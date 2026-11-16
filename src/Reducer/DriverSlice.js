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

// 4. UPDATE DRIVER (Supports JSON body or FormData with file upload)
export const updateDriver = createAsyncThunk(
  "driver/updateDriver",
  async (arg, { rejectWithValue, dispatch }) => {
    try {
      let id;
      let payload;

      if (arg instanceof FormData) {
        id = arg.get("id");
        payload = arg;
      } else if (arg && typeof arg === "object") {
        id = arg.id;
        if (arg.formData instanceof FormData) {
          payload = arg.formData;
        } else if (arg.data !== undefined) {
          payload = arg.data;
        } else {
          const { id: _, ...rest } = arg;
          payload = rest;
        }
      }

      if (!id) {
        throw new Error("Driver ID is required for update");
      }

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

// 4.1 DEDICATED UPDATE / DELETE DRIVER PROFILE PHOTO
export const updateDriverPhoto = createAsyncThunk(
  "driver/updateDriverPhoto",
  async ({ id, file }, { rejectWithValue, dispatch }) => {
    try {
      if (!id) throw new Error("Driver ID missing");

      const formData = new FormData();
      if (file) {
        // Backend accepts field name: profile_img, image, or file
        formData.append("profile_img", file);
        formData.append("image", file);
        formData.append("file", file);
      } else {
        // Clearing photo: send empty string in body so backend unlinks & clears
        formData.append("profile_img", "");
      }

      const response = await nodeApi.put(`/driver/update/${id}`, formData);
      if (response?.status === 200 || response?.data?.success) {
        dispatch(getAllDrivers());
        return response?.data;
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || { message: error?.message || "Failed to update driver photo" }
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

/**
 * =========================================================================
 * DRIVER COMPLIANCE DETAILS THUNKS (/api/driver-details)
 * Endpoints:
 * - router.post(["/save", "/save/:id"], uploadDoc, driverDetailsController.saveDriverDetails);
 * - router.get(["/get", "/get/:id"], driverDetailsController.getDriverDetails);
 * - router.delete("/delete/:id", driverDetailsController.deleteDriverDetails);
 * - router.patch("/:id/toggle-status", driverDetailsController.toggleDriverDetailsStatus);
 * =========================================================================
 */

// 7. GET DRIVER DETAILS (?driver_id=...&doc_type=...)
export const getDriverDetails = createAsyncThunk(
  "driver/getDriverDetails",
  async (params = {}, { rejectWithValue }) => {
    try {
      const queryParams = new URLSearchParams();
      if (params.driver_id) queryParams.append("driver_id", params.driver_id);
      if (params.doc_type) queryParams.append("doc_type", params.doc_type);
      if (params.status !== undefined && params.status !== "" && params.status !== "all") {
        queryParams.append("status", params.status);
      }

      const queryString = queryParams.toString();
      const url = params.id
        ? `/driver-details/get/${params.id}`
        : queryString
        ? `/driver-details/get?${queryString}`
        : "/driver-details/get";

      const response = await nodeApi.get(url);
      if (response?.status === 200 || response?.data?.success) {
        return {
          driver_id: params.driver_id,
          data: response?.data?.data || [],
        };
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

// 8. SAVE / UPLOAD DRIVER DETAILS (Form-Data with doc_url/file, driver_id, doc_type, exp_date)
export const saveDriverDetails = createAsyncThunk(
  "driver/saveDriverDetails",
  async (payload, { rejectWithValue, dispatch }) => {
    try {
      const isFormData = payload instanceof FormData;
      const id = isFormData ? payload.get("id") : payload?.id;
      const driver_id = isFormData ? payload.get("driver_id") : payload?.driver_id;

      const endpoint = id ? `/driver-details/save/${id}` : "/driver-details/save";
      const response = await nodeApi.post(endpoint, payload);

      if (
        response?.status === 200 ||
        response?.status === 201 ||
        response?.data?.success
      ) {
        if (driver_id) {
          dispatch(getDriverDetails({ driver_id }));
        }
        return response?.data;
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || { message: error?.message || "Failed to save driver details" }
      );
    }
  }
);

// 9. DEDICATED UPLOAD DRIVING LICENCE THUNK
export const uploadDriverLicence = createAsyncThunk(
  "driver/uploadDriverLicence",
  async ({ driver_id, id, file, exp_date, status = 1 }, { rejectWithValue, dispatch }) => {
    try {
      const formData = new FormData();
      formData.append("driver_id", driver_id);
      formData.append("doc_type", "L");
      if (exp_date) formData.append("exp_date", exp_date);
      formData.append("status", status);
      if (file) {
        formData.append("file", file);
        formData.append("doc_url", file);
        formData.append("document", file);
      }

      const endpoint = id ? `/driver-details/save/${id}` : "/driver-details/save";
      const response = await nodeApi.post(endpoint, formData);

      if (
        response?.status === 200 ||
        response?.status === 201 ||
        response?.data?.success
      ) {
        dispatch(getDriverDetails({ driver_id }));
        return response?.data;
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || { message: error?.message || "Failed to upload driving licence" }
      );
    }
  }
);

// 10. DELETE DRIVER DETAILS BY ID
export const deleteDriverDetails = createAsyncThunk(
  "driver/deleteDriverDetails",
  async ({ id, driver_id }, { rejectWithValue, dispatch }) => {
    try {
      const response = await nodeApi.delete(`/driver-details/delete/${id}`);
      if (response?.status === 200 || response?.data?.success) {
        if (driver_id) {
          dispatch(getDriverDetails({ driver_id }));
        }
        return { id, data: response?.data };
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || { message: error?.message || "Failed to delete driver details" }
      );
    }
  }
);

// 11. TOGGLE DRIVER DETAILS STATUS
export const toggleDriverDetailsStatus = createAsyncThunk(
  "driver/toggleDriverDetailsStatus",
  async (id, { rejectWithValue }) => {
    try {
      const response = await nodeApi.patch(`/driver-details/${id}/toggle-status`);
      if (response?.status === 200 || response?.data?.success) {
        return { id, data: response?.data };
      } else {
        return rejectWithValue(response?.data);
      }
    } catch (error) {
      return rejectWithValue(
        error?.response?.data || { message: error?.message || "Failed to toggle status" }
      );
    }
  }
);

const initialState = {
  driverList: [],
  selectedDriver: null,
  driverDetailsList: [],
  detailsLoading: false,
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

      // UPDATE DRIVER PHOTO
      .addCase(updateDriverPhoto.pending, (state) => {
        state.actionLoading = true;
      })
      .addCase(updateDriverPhoto.fulfilled, (state, action) => {
        state.actionLoading = false;
        const updated = action.payload?.data;
        if (updated?.id) {
          const idx = state.driverList.findIndex((d) => d.id === updated.id);
          if (idx !== -1) {
            state.driverList[idx] = { ...state.driverList[idx], ...updated };
          }
        }
      })
      .addCase(updateDriverPhoto.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload?.message || "Failed to update driver photo";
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
      })

      // GET DRIVER DETAILS
      .addCase(getDriverDetails.pending, (state) => {
        state.detailsLoading = true;
      })
      .addCase(getDriverDetails.fulfilled, (state, action) => {
        state.detailsLoading = false;
        state.driverDetailsList = Array.isArray(action.payload?.data)
          ? action.payload.data
          : action.payload?.data
          ? [action.payload.data]
          : [];
      })
      .addCase(getDriverDetails.rejected, (state, action) => {
        state.detailsLoading = false;
        state.driverDetailsList = [];
        state.error = action.payload?.message || "Failed to load driver details";
      })

      // SAVE DRIVER DETAILS
      .addCase(saveDriverDetails.pending, (state) => {
        state.actionLoading = true;
      })
      .addCase(saveDriverDetails.fulfilled, (state) => {
        state.actionLoading = false;
      })
      .addCase(saveDriverDetails.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload?.message || "Failed to save driver details";
      })

      // UPLOAD DRIVING LICENCE
      .addCase(uploadDriverLicence.pending, (state) => {
        state.actionLoading = true;
      })
      .addCase(uploadDriverLicence.fulfilled, (state) => {
        state.actionLoading = false;
      })
      .addCase(uploadDriverLicence.rejected, (state, action) => {
        state.actionLoading = false;
      })

      // DELETE DRIVER DETAILS
      .addCase(deleteDriverDetails.fulfilled, (state, action) => {
        state.driverDetailsList = state.driverDetailsList.filter(
          (d) => d.id !== action.payload.id
        );
      });
  },
});

export const { clearSelectedDriver, clearDriverError } = DriverSlice.actions;
export default DriverSlice.reducer;

