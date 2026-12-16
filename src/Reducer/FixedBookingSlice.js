import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import nodeApi from "../store/nodeApi";

/**
 * FIXED BOOKING REDUX SLICE
 * Backed by /company-reserve-cars endpoints.
 */

export const getAllFixedBookings = createAsyncThunk(
  "fixedBooking/getAllFixedBookings",
  async (queryParams = {}, { rejectWithValue }) => {
    try {
      const cleanParams = {};
      Object.entries(queryParams || {}).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== "") {
          cleanParams[key] = val;
        }
      });
      const res = await nodeApi.get("/company-reserve-cars/getAll", {
        params: cleanParams,
      });
      const list = Array.isArray(res?.data?.data) ? res.data.data : [];
      return { success: true, data: list, rawData: res.data };
    } catch (apiErr) {
      return rejectWithValue(
        apiErr?.response?.data || {
          message: apiErr?.message || "Failed to fetch fixed bookings",
        }
      );
    }
  }
);

export const getFixedBookingById = createAsyncThunk(
  "fixedBooking/getFixedBookingById",
  async (id, { rejectWithValue }) => {
    try {
      const res = await nodeApi.get(`/company-reserve-cars/get/${id}`);
      if (res?.data?.data) {
        return res.data;
      }
      return rejectWithValue(res?.data || { message: "Fixed booking not found" });
    } catch (apiErr) {
      return rejectWithValue(
        apiErr?.response?.data || {
          message: apiErr?.message || "Failed to fetch fixed booking",
        }
      );
    }
  }
);

export const createFixedBooking = createAsyncThunk(
  "fixedBooking/createFixedBooking",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await nodeApi.post("/company-reserve-cars/create", payload);
      if (res?.data?.success || res?.data?.data) {
        return res.data;
      }
      return rejectWithValue(res?.data || { message: "Failed to create fixed booking" });
    } catch (apiErr) {
      return rejectWithValue(
        apiErr?.response?.data || {
          message: apiErr?.message || "Failed to create fixed booking",
        }
      );
    }
  }
);

export const updateFixedBooking = createAsyncThunk(
  "fixedBooking/updateFixedBooking",
  async ({ id, ...payload }, { rejectWithValue }) => {
    try {
      const res = await nodeApi.put(`/company-reserve-cars/update/${id}`, payload);
      if (res?.data?.success || res?.data?.data) {
        return res.data;
      }
      return rejectWithValue(res?.data || { message: "Failed to update fixed booking" });
    } catch (apiErr) {
      return rejectWithValue(
        apiErr?.response?.data || {
          message: apiErr?.message || "Failed to update fixed booking",
        }
      );
    }
  }
);

export const toggleFixedBookingStatus = createAsyncThunk(
  "fixedBooking/toggleFixedBookingStatus",
  async (id, { rejectWithValue }) => {
    try {
      const res = await nodeApi.patch(`/company-reserve-cars/toggle-status/${id}`);
      if (res?.data?.success || res?.data?.data) {
        return res.data;
      }
      return rejectWithValue(
        res?.data || { message: "Failed to toggle fixed booking status" }
      );
    } catch (apiErr) {
      return rejectWithValue(
        apiErr?.response?.data || {
          message: apiErr?.message || "Failed to toggle fixed booking status",
        }
      );
    }
  }
);

export const deleteFixedBooking = createAsyncThunk(
  "fixedBooking/deleteFixedBooking",
  async (id, { rejectWithValue }) => {
    try {
      const res = await nodeApi.delete(`/company-reserve-cars/delete/${id}`);
      if (res?.data?.success || res?.status === 200) {
        return { success: true, id };
      }
      return rejectWithValue(res?.data || { message: "Failed to delete fixed booking" });
    } catch (apiErr) {
      return rejectWithValue(
        apiErr?.response?.data || {
          message: apiErr?.message || "Failed to delete fixed booking",
        }
      );
    }
  }
);

export const getReplaceCarsByReserveId = createAsyncThunk(
  "fixedBooking/getReplaceCarsByReserveId",
  async (companyReserveId, { rejectWithValue }) => {
    try {
      const res = await nodeApi.get(`/replace-car/reserve/${companyReserveId}`);
      if (res?.data?.success || Array.isArray(res?.data?.data)) {
        return {
          companyReserveId: Number(companyReserveId),
          data: Array.isArray(res?.data?.data) ? res.data.data : [],
        };
      }
      return rejectWithValue(
        res?.data || { message: "Failed to fetch replacement cars" }
      );
    } catch (apiErr) {
      return rejectWithValue(
        apiErr?.response?.data || {
          message: apiErr?.message || "Failed to fetch replacement cars",
        }
      );
    }
  }
);

export const createReplaceCar = createAsyncThunk(
  "fixedBooking/createReplaceCar",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await nodeApi.post("/replace-car/create", payload);
      if (res?.data?.success || res?.data?.data) {
        return res.data;
      }
      return rejectWithValue(
        res?.data || { message: "Failed to assign replacement car" }
      );
    } catch (apiErr) {
      return rejectWithValue(
        apiErr?.response?.data || {
          message: apiErr?.message || "Failed to assign replacement car",
        }
      );
    }
  }
);

export const updateReplaceCar = createAsyncThunk(
  "fixedBooking/updateReplaceCar",
  async ({ id, ...payload }, { rejectWithValue }) => {
    try {
      const res = await nodeApi.put(`/replace-car/update/${id}`, payload);
      if (res?.data?.success || res?.data?.data) {
        return res.data;
      }
      return rejectWithValue(
        res?.data || { message: "Failed to update replacement car" }
      );
    } catch (apiErr) {
      return rejectWithValue(
        apiErr?.response?.data || {
          message: apiErr?.message || "Failed to update replacement car",
        }
      );
    }
  }
);

export const toggleReplaceCarStatus = createAsyncThunk(
  "fixedBooking/toggleReplaceCarStatus",
  async (id, { rejectWithValue }) => {
    try {
      const res = await nodeApi.patch(`/replace-car/toggle-status/${id}`);
      if (res?.data?.success || res?.data?.data) {
        return res.data;
      }
      return rejectWithValue(
        res?.data || { message: "Failed to toggle replacement car status" }
      );
    } catch (apiErr) {
      return rejectWithValue(
        apiErr?.response?.data || {
          message: apiErr?.message || "Failed to toggle replacement car status",
        }
      );
    }
  }
);

export const deleteReplaceCar = createAsyncThunk(
  "fixedBooking/deleteReplaceCar",
  async (id, { rejectWithValue }) => {
    try {
      const res = await nodeApi.delete(`/replace-car/delete/${id}`);
      if (res?.data?.success || res?.status === 200) {
        return { success: true, id: Number(id) };
      }
      return rejectWithValue(
        res?.data || { message: "Failed to delete replacement car" }
      );
    } catch (apiErr) {
      return rejectWithValue(
        apiErr?.response?.data || {
          message: apiErr?.message || "Failed to delete replacement car",
        }
      );
    }
  }
);

export const getReplaceDriversByReserveId = createAsyncThunk(
  "fixedBooking/getReplaceDriversByReserveId",
  async (companyReserveId, { rejectWithValue }) => {
    try {
      const res = await nodeApi.get(`/replace-driver/reserve/${companyReserveId}`);
      if (res?.data?.success || Array.isArray(res?.data?.data)) {
        return {
          companyReserveId: Number(companyReserveId),
          data: Array.isArray(res?.data?.data) ? res.data.data : [],
          effective_driver: res?.data?.effective_driver || null,
          is_driver_replaced: Boolean(res?.data?.is_driver_replaced),
          active_replace_driver: res?.data?.active_replace_driver || null,
        };
      }
      return rejectWithValue(
        res?.data || { message: "Failed to fetch replacement drivers" }
      );
    } catch (apiErr) {
      return rejectWithValue(
        apiErr?.response?.data || {
          message: apiErr?.message || "Failed to fetch replacement drivers",
        }
      );
    }
  }
);

export const createReplaceDriver = createAsyncThunk(
  "fixedBooking/createReplaceDriver",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await nodeApi.post("/replace-driver/create", payload);
      if (res?.data?.success || res?.data?.data) {
        return res.data;
      }
      return rejectWithValue(
        res?.data || { message: "Failed to assign replacement driver" }
      );
    } catch (apiErr) {
      return rejectWithValue(
        apiErr?.response?.data || {
          message: apiErr?.message || "Failed to assign replacement driver",
        }
      );
    }
  }
);

export const updateReplaceDriver = createAsyncThunk(
  "fixedBooking/updateReplaceDriver",
  async ({ id, ...payload }, { rejectWithValue }) => {
    try {
      const res = await nodeApi.put(`/replace-driver/update/${id}`, payload);
      if (res?.data?.success || res?.data?.data) {
        return res.data;
      }
      return rejectWithValue(
        res?.data || { message: "Failed to update replacement driver" }
      );
    } catch (apiErr) {
      return rejectWithValue(
        apiErr?.response?.data || {
          message: apiErr?.message || "Failed to update replacement driver",
        }
      );
    }
  }
);

export const toggleReplaceDriverStatus = createAsyncThunk(
  "fixedBooking/toggleReplaceDriverStatus",
  async (id, { rejectWithValue }) => {
    try {
      const res = await nodeApi.patch(`/replace-driver/toggle-status/${id}`);
      if (res?.data?.success || res?.data?.data) {
        return res.data;
      }
      return rejectWithValue(
        res?.data || { message: "Failed to toggle replacement driver status" }
      );
    } catch (apiErr) {
      return rejectWithValue(
        apiErr?.response?.data || {
          message: apiErr?.message || "Failed to toggle replacement driver status",
        }
      );
    }
  }
);

export const deleteReplaceDriver = createAsyncThunk(
  "fixedBooking/deleteReplaceDriver",
  async (id, { rejectWithValue }) => {
    try {
      const res = await nodeApi.delete(`/replace-driver/delete/${id}`);
      if (res?.data?.success || res?.status === 200) {
        return { success: true, id: Number(id) };
      }
      return rejectWithValue(
        res?.data || { message: "Failed to delete replacement driver" }
      );
    } catch (apiErr) {
      return rejectWithValue(
        apiErr?.response?.data || {
          message: apiErr?.message || "Failed to delete replacement driver",
        }
      );
    }
  }
);

const initialState = {
  fixedBookings: [],
  loading: false,
  replaceLoading: false,
  error: null,
  selectedFixedBooking: null,
};

const FixedBookingSlice = createSlice({
  name: "fixedBooking",
  initialState,
  reducers: {
    setSelectedFixedBooking: (state, action) => {
      state.selectedFixedBooking = action.payload;
    },
    clearSelectedFixedBooking: (state) => {
      state.selectedFixedBooking = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getAllFixedBookings.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getAllFixedBookings.fulfilled, (state, action) => {
        state.loading = false;
        if (Array.isArray(action?.payload?.data)) {
          state.fixedBookings = action.payload.data;
        }
      })
      .addCase(getAllFixedBookings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    builder
      .addCase(createFixedBooking.pending, (state) => {
        state.loading = true;
      })
      .addCase(createFixedBooking.fulfilled, (state, action) => {
        state.loading = false;
        const created = action?.payload?.data;
        if (created) {
          state.fixedBookings = [
            created,
            ...state.fixedBookings.filter((item) => item.id !== created.id),
          ];
        }
      })
      .addCase(createFixedBooking.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    builder
      .addCase(updateFixedBooking.pending, (state) => {
        state.loading = true;
      })
      .addCase(updateFixedBooking.fulfilled, (state, action) => {
        state.loading = false;
        const updated = action?.payload?.data;
        if (updated) {
          state.fixedBookings = state.fixedBookings.map((item) =>
            Number(item.id) === Number(updated.id) ? updated : item
          );
        }
      })
      .addCase(updateFixedBooking.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    builder.addCase(toggleFixedBookingStatus.fulfilled, (state, action) => {
      const updated = action?.payload?.data;
      if (updated) {
        state.fixedBookings = state.fixedBookings.map((item) =>
          Number(item.id) === Number(updated.id)
            ? { ...item, status: updated.status, updated_at: updated.updated_at }
            : item
        );
      }
    });

    builder.addCase(deleteFixedBooking.fulfilled, (state, action) => {
      const id = action?.payload?.id;
      if (id) {
        state.fixedBookings = state.fixedBookings.filter(
          (item) => Number(item.id) !== Number(id)
        );
      }
    });

    // Replace Car extraReducers to keep fixedBookings.replaceCars in sync
    builder
      .addCase(createReplaceCar.pending, (state) => {
        state.replaceLoading = true;
      })
      .addCase(createReplaceCar.fulfilled, (state, action) => {
        state.replaceLoading = false;
        const created = action?.payload?.data;
        if (created?.company_reserve_id) {
          state.fixedBookings = state.fixedBookings.map((fb) => {
            if (Number(fb.id) !== Number(created.company_reserve_id)) return fb;
            const prev = Array.isArray(fb.replaceCars) ? fb.replaceCars : [];
            return {
              ...fb,
              replaceCars: [created, ...prev.filter((r) => Number(r.id) !== Number(created.id))],
            };
          });
        }
      })
      .addCase(createReplaceCar.rejected, (state) => {
        state.replaceLoading = false;
      });

    builder
      .addCase(updateReplaceCar.pending, (state) => {
        state.replaceLoading = true;
      })
      .addCase(updateReplaceCar.fulfilled, (state, action) => {
        state.replaceLoading = false;
        const updated = action?.payload?.data;
        if (updated?.id) {
          state.fixedBookings = state.fixedBookings.map((fb) => {
            if (Number(fb.id) !== Number(updated.company_reserve_id)) return fb;
            const prev = Array.isArray(fb.replaceCars) ? fb.replaceCars : [];
            return {
              ...fb,
              replaceCars: prev.map((r) =>
                Number(r.id) === Number(updated.id) ? updated : r
              ),
            };
          });
        }
      })
      .addCase(updateReplaceCar.rejected, (state) => {
        state.replaceLoading = false;
      });

    builder.addCase(toggleReplaceCarStatus.fulfilled, (state, action) => {
      const updated = action?.payload?.data;
      if (updated?.id) {
        state.fixedBookings = state.fixedBookings.map((fb) => {
          if (!Array.isArray(fb.replaceCars)) return fb;
          return {
            ...fb,
            replaceCars: fb.replaceCars.map((r) =>
              Number(r.id) === Number(updated.id)
                ? { ...r, status: updated.status, updated_at: updated.updated_at }
                : r
            ),
          };
        });
      }
    });

    builder.addCase(deleteReplaceCar.fulfilled, (state, action) => {
      const id = action?.payload?.id;
      if (id) {
        state.fixedBookings = state.fixedBookings.map((fb) => {
          if (!Array.isArray(fb.replaceCars)) return fb;
          return {
            ...fb,
            replaceCars: fb.replaceCars.filter((r) => Number(r.id) !== Number(id)),
          };
        });
      }
    });

    // Replace Driver extraReducers to keep fixedBookings.replaceDrivers in sync
    builder
      .addCase(createReplaceDriver.pending, (state) => {
        state.replaceLoading = true;
      })
      .addCase(createReplaceDriver.fulfilled, (state, action) => {
        state.replaceLoading = false;
        const created = action?.payload?.data;
        if (created?.company_reserve_id) {
          state.fixedBookings = state.fixedBookings.map((fb) => {
            if (Number(fb.id) !== Number(created.company_reserve_id)) return fb;
            const prev = Array.isArray(fb.replaceDrivers) ? fb.replaceDrivers : [];
            return {
              ...fb,
              replaceDrivers: [
                created,
                ...prev.filter((r) => Number(r.id) !== Number(created.id)),
              ],
            };
          });
        }
      })
      .addCase(createReplaceDriver.rejected, (state) => {
        state.replaceLoading = false;
      });

    builder
      .addCase(updateReplaceDriver.pending, (state) => {
        state.replaceLoading = true;
      })
      .addCase(updateReplaceDriver.fulfilled, (state, action) => {
        state.replaceLoading = false;
        const updated = action?.payload?.data;
        if (updated?.id) {
          state.fixedBookings = state.fixedBookings.map((fb) => {
            if (Number(fb.id) !== Number(updated.company_reserve_id)) return fb;
            const prev = Array.isArray(fb.replaceDrivers) ? fb.replaceDrivers : [];
            return {
              ...fb,
              replaceDrivers: prev.map((r) =>
                Number(r.id) === Number(updated.id) ? updated : r
              ),
            };
          });
        }
      })
      .addCase(updateReplaceDriver.rejected, (state) => {
        state.replaceLoading = false;
      });

    builder.addCase(toggleReplaceDriverStatus.fulfilled, (state, action) => {
      const updated = action?.payload?.data;
      if (updated?.id) {
        state.fixedBookings = state.fixedBookings.map((fb) => {
          if (!Array.isArray(fb.replaceDrivers)) return fb;
          return {
            ...fb,
            replaceDrivers: fb.replaceDrivers.map((r) =>
              Number(r.id) === Number(updated.id)
                ? { ...r, status: updated.status, updated_at: updated.updated_at }
                : r
            ),
          };
        });
      }
    });

    builder.addCase(deleteReplaceDriver.fulfilled, (state, action) => {
      const id = action?.payload?.id;
      if (id) {
        state.fixedBookings = state.fixedBookings.map((fb) => {
          if (!Array.isArray(fb.replaceDrivers)) return fb;
          return {
            ...fb,
            replaceDrivers: fb.replaceDrivers.filter(
              (r) => Number(r.id) !== Number(id)
            ),
          };
        });
      }
    });
  },
});

export const { setSelectedFixedBooking, clearSelectedFixedBooking } =
  FixedBookingSlice.actions;

export default FixedBookingSlice.reducer;
