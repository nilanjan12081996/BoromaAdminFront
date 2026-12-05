import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import nodeApi from "../store/nodeApi";

/**
 * =========================================================================
 * BOOKING & GUEST REDUX SLICE
 *
 * Database Models:
 * 1. guest (id, guest_name, email, mobile, password, otp, otp_exp, status, created_at, updated_at)
 * 2. booking (id, date, booking_id, pickup_place, seat_require, car_type, guest_id, transport_type, status, created_at, updated_at)
 *
 * Includes local storage fallback so the entire CRUD workflow works
 * immediately in the frontend until backend endpoints are supplied.
 * =========================================================================
 */

const STORAGE_KEY = "boroma_bookings_data";

export const INITIAL_DEFAULT_BOOKINGS = [
  {
    id: 1,
    booking_id: "BK-2026-001",
    date: "2026-11-15",
    pickup_place: "Kolkata Airport (CCU), Terminal 2 Exit Gate",
    seat_require: 4,
    vehicle_type: "Premium SUV",
    car_type: "Premium SUV",
    transport_type: "Airport Transfer",
    status: 1,
    guest_id: 1,
    guest_name: "Amitabh Banerjee",
    email: "amitabh.b@example.com",
    mobile: "+91 9830112233",
    created_at: "2026-11-10T10:30:00.000Z",
    updated_at: "2026-11-10T10:30:00.000Z",
  },
  {
    id: 2,
    booking_id: "BK-2026-002",
    date: "2026-11-18",
    pickup_place: "Sector V, Salt Lake, Kolkata",
    seat_require: 7,
    vehicle_type: "Toyota Innova Crysta",
    car_type: "Toyota Innova Crysta",
    transport_type: "Corporate Transport",
    status: 1,
    guest_id: 2,
    guest_name: "Ramesh Choudhury",
    email: "ramesh.c@corporate.in",
    mobile: "+91 9876543210",
    created_at: "2026-11-11T12:00:00.000Z",
    updated_at: "2026-11-11T12:00:00.000Z",
  },
  {
    id: 3,
    booking_id: "BK-2026-003",
    date: "2026-11-20",
    pickup_place: "Howrah Railway Station, Platform 9 Exit",
    seat_require: 2,
    vehicle_type: "Sedan",
    car_type: "Sedan",
    transport_type: "City Ride",
    status: 1,
    guest_id: 3,
    guest_name: "Priyanka Roy",
    email: "priyanka.roy@gmail.com",
    mobile: "+91 9123456789",
    created_at: "2026-11-12T14:20:00.000Z",
    updated_at: "2026-11-12T14:20:00.000Z",
  },
];

export const loadStoredBookings = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DEFAULT_BOOKINGS));
      return INITIAL_DEFAULT_BOOKINGS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_DEFAULT_BOOKINGS;
  } catch (e) {
    console.warn("Error reading bookings from localStorage:", e);
    return INITIAL_DEFAULT_BOOKINGS;
  }
};

export const persistBookings = (list) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch (e) {
    console.warn("Error persisting bookings to localStorage:", e);
  }
};

// 1. GET ALL BOOKINGS (?search=&status=&company_id=&date=&transport_type=&vehicle_type=&page=&limit=)
export const getAllBookings = createAsyncThunk(
  "booking/getAllBookings",
  async (queryParams = {}, { rejectWithValue }) => {
    try {
      const cleanParams = {};
      Object.entries(queryParams || {}).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== "") {
          cleanParams[key] = val;
        }
      });
      const res = await nodeApi.get("/booking/getAll", { params: cleanParams });
      const bookingsArray =
        res?.data?.data?.bookings ||
        res?.data?.data ||
        res?.data?.bookings ||
        (Array.isArray(res?.data) ? res.data : null);

      if (Array.isArray(bookingsArray)) {
        return { success: true, data: bookingsArray, rawData: res.data };
      }
    } catch (apiErr) {
      if (apiErr?.response) {
        return rejectWithValue(
          apiErr.response.data || { message: apiErr.message || "Failed to fetch bookings" }
        );
      }
      console.info("Using local bookings storage fallback (API not yet active):", apiErr?.message);
    }
    const local = loadStoredBookings();
    return { success: true, data: local };
  }
);

// 1.5 GET SINGLE BOOKING BY ID
export const getBookingById = createAsyncThunk(
  "booking/getBookingById",
  async (id) => {
    try {
      const res = await nodeApi.get(`/booking/get/${id}`);
      if (res?.data?.data || res?.data?.booking) {
        return res.data;
      }
    } catch (apiErr) {
      console.info("Fetching booking by ID fallback:", apiErr?.message);
    }
    const current = loadStoredBookings();
    const found = current.find((b) => b.id === Number(id));
    return { success: true, data: found };
  }
);

// 2. CREATE / SAVE BOOKING (Unified API for Guest + Booking)
export const createBooking = createAsyncThunk(
  "booking/createBooking",
  async (bookingData, { rejectWithValue }) => {
    try {
      const res = await nodeApi.post("/booking/save", bookingData);
      if (res?.data?.data || res?.data?.booking || res?.data?.success) {
        return res.data;
      }
      return rejectWithValue(res?.data || { message: "Failed to create booking" });
    } catch (apiErr) {
      if (apiErr?.response) {
        return rejectWithValue(
          apiErr.response.data || { message: apiErr.message || "Failed to create booking" }
        );
      }
      console.info("Saving booking to local storage fallback:", apiErr?.message);
    }

    // Local storage fallback
    const current = loadStoredBookings();
    const newId = current.length > 0 ? Math.max(...current.map((b) => Number(b.id) || 0)) + 1 : 1;
    const nowIso = new Date().toISOString();
    const newBooking = {
      id: newId,
      guest_id: newId,
      company_id: bookingData.company_id ? Number(bookingData.company_id) : null,
      company: bookingData.company || null,
      booking_id:
        bookingData.booking_id ||
        `BK-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(newId).padStart(3, "0")}`,
      guest_name: bookingData.guest_name,
      email: (bookingData.email || "").toLowerCase(),
      mobile: bookingData.mobile,
      pickup_place: bookingData.pickup_place,
      date: bookingData.date,
      seat_require: Number(bookingData.seat_require) || 1,
      vehicle_type: bookingData.vehicle_type || bookingData.car_type,
      car_type: bookingData.vehicle_type || bookingData.car_type,
      transport_type: bookingData.transport_type,
      status: bookingData.status !== undefined ? Number(bookingData.status) : 1,
      created_at: nowIso,
      updated_at: nowIso,
    };

    const updated = [newBooking, ...current];
    persistBookings(updated);
    return { success: true, data: newBooking };
  }
);

// 3. UPDATE BOOKING (Unified API to update Booking + Guest details)
export const updateBooking = createAsyncThunk(
  "booking/updateBooking",
  async ({ id, ...bookingData }, { rejectWithValue }) => {
    try {
      const res = await nodeApi.put(`/booking/update/${id}`, bookingData);
      if (res?.data?.data || res?.data?.success) {
        return res.data;
      }
      return rejectWithValue(res?.data || { message: "Failed to update booking" });
    } catch (apiErr) {
      if (apiErr?.response) {
        return rejectWithValue(
          apiErr.response.data || { message: apiErr.message || "Failed to update booking" }
        );
      }
      console.info("Updating booking in local storage fallback:", apiErr?.message);
    }

    // Local storage fallback
    const current = loadStoredBookings();
    const nowIso = new Date().toISOString();
    let updatedItem = null;

    const updatedList = current.map((item) => {
      if (item.id === id) {
        updatedItem = {
          ...item,
          ...bookingData,
          seat_require:
            bookingData.seat_require !== undefined
              ? Number(bookingData.seat_require)
              : item.seat_require,
          status:
            bookingData.status !== undefined ? Number(bookingData.status) : item.status,
          updated_at: nowIso,
        };
        return updatedItem;
      }
      return item;
    });

    persistBookings(updatedList);
    return { success: true, data: updatedItem || { id, ...bookingData } };
  }
);

// 4. TOGGLE BOOKING STATUS
export const toggleBookingStatus = createAsyncThunk(
  "booking/toggleBookingStatus",
  async (id, { getState, rejectWithValue }) => {
    try {
      // Toggle using PUT /booking/update/:id
      const stateBookings = getState()?.booking?.bookings;
      const current = Array.isArray(stateBookings) && stateBookings.length > 0
        ? stateBookings
        : loadStoredBookings();
      const existing = current.find((b) => Number(b.id) === Number(id));
      const nextStatus = existing && Number(existing.status) === 1 ? 0 : 1;

      const res = await nodeApi.put(`/booking/update/${id}`, { status: nextStatus });
      if (res?.data?.data || res?.data?.success) {
        return res.data;
      }
      return rejectWithValue(res?.data || { message: "Failed to update booking status" });
    } catch (apiErr) {
      if (apiErr?.response) {
        return rejectWithValue(
          apiErr.response.data || { message: apiErr.message || "Failed to update booking status" }
        );
      }
      console.info("Toggling booking status in local storage fallback:", apiErr?.message);
    }

    const current = loadStoredBookings();
    let target = null;
    const updatedList = current.map((item) => {
      if (item.id === id) {
        const nextStatus = item.status === 1 ? 0 : 1;
        target = { ...item, status: nextStatus, updated_at: new Date().toISOString() };
        return target;
      }
      return item;
    });

    persistBookings(updatedList);
    return { success: true, data: target };
  }
);

// 5. DELETE BOOKING
export const deleteBooking = createAsyncThunk(
  "booking/deleteBooking",
  async (id, { rejectWithValue }) => {
    try {
      const res = await nodeApi.delete(`/booking/delete/${id}`);
      if (res?.data?.success || res?.status === 200) {
        return { success: true, id };
      }
      return rejectWithValue(res?.data || { message: "Failed to delete booking" });
    } catch (apiErr) {
      if (apiErr?.response) {
        return rejectWithValue(
          apiErr.response.data || { message: apiErr.message || "Failed to delete booking" }
        );
      }
      console.info("Deleting booking from local storage fallback:", apiErr?.message);
    }

    const current = loadStoredBookings();
    const filtered = current.filter((item) => item.id !== id);
    persistBookings(filtered);
    return { success: true, id };
  }
);

const initialState = {
  bookings: loadStoredBookings(),
  loading: false,
  error: null,
  selectedBooking: null,
};

const BookingSlice = createSlice({
  name: "booking",
  initialState,
  reducers: {
    setSelectedBooking: (state, action) => {
      state.selectedBooking = action.payload;
    },
    clearSelectedBooking: (state) => {
      state.selectedBooking = null;
    },
    resetBookingState: (state) => {
      state.bookings = loadStoredBookings();
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // GET ALL
    builder
      .addCase(getAllBookings.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getAllBookings.fulfilled, (state, action) => {
        state.loading = false;
        const list =
          action?.payload?.data?.bookings ||
          (Array.isArray(action?.payload?.data) ? action.payload.data : null) ||
          action?.payload?.bookings ||
          (Array.isArray(action?.payload) ? action.payload : null);
        if (Array.isArray(list)) {
          state.bookings = list;
          persistBookings(list);
        }
      })
      .addCase(getAllBookings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    // CREATE
    builder
      .addCase(createBooking.pending, (state) => {
        state.loading = true;
      })
      .addCase(createBooking.fulfilled, (state, action) => {
        state.loading = false;
        const newBooking = action?.payload?.data || action?.payload?.booking;
        if (newBooking) {
          state.bookings = [
            newBooking,
            ...state.bookings.filter((b) => b.id !== newBooking.id),
          ];
          persistBookings(state.bookings);
        }
      })
      .addCase(createBooking.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    // UPDATE
    builder
      .addCase(updateBooking.pending, (state) => {
        state.loading = true;
      })
      .addCase(updateBooking.fulfilled, (state, action) => {
        state.loading = false;
        const updated = action?.payload?.data;
        if (updated) {
          state.bookings = state.bookings.map((b) => (b.id === updated.id ? updated : b));
          persistBookings(state.bookings);
        }
      })
      .addCase(updateBooking.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    // TOGGLE STATUS
    builder.addCase(toggleBookingStatus.fulfilled, (state, action) => {
      const updated = action?.payload?.data;
      if (updated) {
        state.bookings = state.bookings.map((b) => (b.id === updated.id ? updated : b));
        persistBookings(state.bookings);
      }
    });

    // DELETE
    builder.addCase(deleteBooking.fulfilled, (state, action) => {
      const id = action?.payload?.id;
      if (id) {
        state.bookings = state.bookings.filter((b) => b.id !== id);
        persistBookings(state.bookings);
      }
    });
  },
});

export const { setSelectedBooking, clearSelectedBooking, resetBookingState } =
  BookingSlice.actions;

export default BookingSlice.reducer;
