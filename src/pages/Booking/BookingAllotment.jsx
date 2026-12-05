import { useEffect, useMemo, useState, useCallback } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Button, Label, Select, Spinner } from "flowbite-react";
import { toast } from "react-toastify";
import {
  HiOutlineClipboardCheck,
  HiCheckCircle,
  HiOutlineUser,
  HiOutlinePhone,
  HiOutlineMail,
  HiOutlineLocationMarker,
  HiOutlineCalendar,
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlineUserAdd,
  HiOutlineClock,
  HiOutlineOfficeBuilding,
} from "react-icons/hi";
import { MdArrowBack, MdAirlineSeatReclineExtra, MdDirectionsCar } from "react-icons/md";
import nodeApi from "../../store/nodeApi";
import { loadStoredBookings } from "../../Reducer/BookingSlice";

const createEmptyVehicleRow = () => ({
  rowKey: `veh_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  assign_transport_id: null,
  transport_type: "",
  transport_id: "",
  driver_id: "",
  driver_assign_id: null,
  assigned_driver_id: "",
  assigned_driver_name: "",
  assigningDriver: false,
  allotmentStatus: null,
  savedVehicle: null,
  savedDriver: null,
});

const extractTransportItems = (payload) => {
  const container = payload?.data ?? payload ?? {};
  if (Array.isArray(container)) {
    return container.filter((item) => {
      const s = String(item?.short_name || "")
        .toLowerCase()
        .replace(/[\s-]+/g, "_")
        .trim();
      return !s || s === "transport_type" || s === "transport_types";
    });
  }
  if (container && typeof container === "object") {
    const direct =
      container.Transport_Type ||
      container.transport_type ||
      container.Transport_Types ||
      container.transport_types;
    if (Array.isArray(direct) && direct.length > 0) {
      return direct;
    }
    for (const [key, val] of Object.entries(container)) {
      const normKey = key.toLowerCase().replace(/[\s-]+/g, "_").trim();
      if (
        (normKey === "transport_type" || normKey === "transport_types") &&
        Array.isArray(val)
      ) {
        return val;
      }
    }
  }
  return [];
};

const normalizeBooking = (raw) => {
  if (!raw) return null;
  const companyObj = raw.company || {};
  const guestObj = raw.guest || {};
  const vehicleTypeObj = raw.vehicleType || raw.carType || {};
  const transportTypeObj = raw.transportType || {};

  const vehicleTypeName =
    vehicleTypeObj.category_name ||
    raw.vehicle_type_name ||
    raw.car_type_name ||
    (typeof raw.vehicle_type === "string" && isNaN(Number(raw.vehicle_type))
      ? raw.vehicle_type
      : null) ||
    (typeof raw.car_type === "string" && isNaN(Number(raw.car_type))
      ? raw.car_type
      : null) ||
    "—";

  const transportTypeName =
    transportTypeObj.category_name ||
    raw.transport_type_name ||
    (typeof raw.transport_type === "string" && isNaN(Number(raw.transport_type))
      ? raw.transport_type
      : null) ||
    "—";

  return {
    ...raw,
    company_id: raw.company_id ?? companyObj.id ?? null,
    company_name: companyObj.company_name || raw.company_name || "—",
    guest_name: guestObj.guest_name || raw.guest_name || "—",
    mobile: guestObj.mobile || raw.mobile || "—",
    email: guestObj.email || raw.email || "—",
    vehicle_type_name: vehicleTypeName,
    transport_type_name: transportTypeName,
  };
};

const formatTravelDate = (raw) => {
  if (!raw || raw === "—") return "—";
  try {
    const d = new Date(raw);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    }
  } catch {
    return raw;
  }
  return raw;
};

const formatVehicleOptionLabel = (v) => {
  const vehicleNo = v.vehicle_no || `Vehicle #${v.transport_id}`;
  const meta = [];
  if (v.vehicle_type) meta.push(v.vehicle_type);
  if (v.no_of_seat) meta.push(`${v.no_of_seat} Seats`);
  return meta.length > 0 ? `${vehicleNo} — ${meta.join(" • ")}` : vehicleNo;
};

const formatDriverOptionLabel = (d) => {
  const name = d.driver_name || d.name || d.full_name || `Driver #${d.id}`;
  const phone = d.driver_phone || d.phone || d.mobile || d.phone_number;
  return phone ? `${name} (${phone})` : name;
};

const BookingAllotment = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const bookingId = Number(id);

  const [booking, setBooking] = useState(() =>
    normalizeBooking(location.state?.booking || null)
  );
  const [loadingPage, setLoadingPage] = useState(true);
  const [loadingTransportTypes, setLoadingTransportTypes] = useState(false);
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [loadingDrivers, setLoadingDrivers] = useState(false);
  const [submittingAllotment, setSubmittingAllotment] = useState(false);

  const [transportTypes, setTransportTypes] = useState([]);
  const [availableVehicles, setAvailableVehicles] = useState([]);
  const [availableDrivers, setAvailableDrivers] = useState([]);

  const [vehicleRows, setVehicleRows] = useState([createEmptyVehicleRow()]);
  const [isAllot, setIsAllot] = useState(true);
  const [hasExistingAllotment, setHasExistingAllotment] = useState(false);

  // Fetch booking details + existing assignments for this booking
  const loadBookingAndAssignments = useCallback(async () => {
    if (!bookingId) {
      setLoadingPage(false);
      return;
    }

    setLoadingPage(true);
    try {
      const [bookingRes, assignRes] = await Promise.allSettled([
        nodeApi.get(`/booking/get/${bookingId}`),
        nodeApi.get(`/booking-assign/by-booking/${bookingId}`),
      ]);

      if (
        bookingRes.status === "fulfilled" &&
        (bookingRes.value?.data?.data || bookingRes.value?.data?.booking)
      ) {
        const fetched = bookingRes.value.data.data || bookingRes.value.data.booking;
        setBooking(normalizeBooking(fetched));
      } else if (!location.state?.booking) {
        const stored = loadStoredBookings();
        const found = stored.find((b) => Number(b.id) === bookingId);
        if (found) setBooking(normalizeBooking(found));
      }

      if (assignRes.status === "fulfilled") {
        const rawList = assignRes.value?.data?.data;
        const assignments = Array.isArray(rawList)
          ? rawList
          : rawList
          ? [rawList]
          : [];

        if (assignments.length > 0) {
          const anyAllotted = assignments.some((a) => Number(a.status) === 1);
          setHasExistingAllotment(anyAllotted);
          setIsAllot(anyAllotted || assignments.every((a) => Number(a.status) !== 0));

          const mappedRows = assignments.map((a, idx) => {
            const activeDriverAssign =
              (Array.isArray(a.driverAssignments) &&
                (a.driverAssignments.find((da) => Number(da.status) !== 0) ||
                  a.driverAssignments[0])) ||
              null;

            const driverObj = activeDriverAssign?.driver || a.driver || null;
            const driverIdVal =
              activeDriverAssign?.driver_id ?? driverObj?.id ?? a.driver_id ?? "";
            const driverName =
              driverObj?.driver_name ||
              driverObj?.name ||
              (driverIdVal ? `Driver #${driverIdVal}` : "");

            return {
              rowKey: `existing_${a.id}_${idx}`,
              assign_transport_id: a.id || null,
              transport_type: a.transport_type ? String(a.transport_type).trim() : "",
              transport_id: a.transport_id ? String(a.transport_id) : "",
              driver_id: driverIdVal ? String(driverIdVal) : "",
              driver_assign_id: activeDriverAssign?.id || null,
              assigned_driver_id: driverIdVal ? String(driverIdVal) : "",
              assigned_driver_name: driverName,
              assigningDriver: false,
              allotmentStatus: a.status !== undefined ? Number(a.status) : null,
              savedVehicle: a.vehicle || null,
              savedDriver: driverObj || null,
            };
          });

          setVehicleRows(mappedRows);
        } else {
          setHasExistingAllotment(false);
          setIsAllot(true);
          setVehicleRows([createEmptyVehicleRow()]);
        }
      }
    } catch (err) {
      console.error("Error loading booking allotment page:", err);
      toast.error("Failed to load booking details.");
    } finally {
      setLoadingPage(false);
    }
  }, [bookingId, location.state?.booking]);

  useEffect(() => {
    loadBookingAndAssignments();
  }, [loadBookingAndAssignments]);

  // 1. Fetch Transport Types
  useEffect(() => {
    let isMounted = true;
    setLoadingTransportTypes(true);

    const fetchTransportTypes = async () => {
      try {
        let rawTransports = [];

        try {
          const catRes = await nodeApi.get("/category/by-short-name");
          if (!isMounted) return;
          rawTransports = extractTransportItems(catRes?.data);
        } catch (err) {
          console.warn("by-short-name failed for transport types:", err);
        }

        if (rawTransports.length === 0) {
          try {
            const ttRes = await nodeApi.get("/category/transport-types");
            if (!isMounted) return;
            rawTransports = extractTransportItems(ttRes?.data);
          } catch {
            try {
              const allCatRes = await nodeApi.get("/category/get");
              if (!isMounted) return;
              rawTransports = extractTransportItems(allCatRes?.data);
            } catch (err3) {
              console.warn("Fallback transport type fetch failed:", err3);
            }
          }
        }

        if (!isMounted) return;

        const transportLabelSet = new Map();
        if (Array.isArray(rawTransports)) {
          rawTransports.forEach((c) => {
            const label =
              typeof c === "string"
                ? c.trim()
                : String(
                    c?.category_name || c?.name || c?.label || c?.short_name || ""
                  ).trim();
            if (label && !transportLabelSet.has(label.toLowerCase())) {
              transportLabelSet.set(label.toLowerCase(), {
                id: (typeof c === "object" && c?.id) || label,
                value: label,
                label,
              });
            }
          });
        }

        setTransportTypes(Array.from(transportLabelSet.values()));
      } catch (err) {
        console.error("Error fetching transport types:", err);
        if (isMounted) setTransportTypes([]);
      } finally {
        if (isMounted) setLoadingTransportTypes(false);
      }
    };

    fetchTransportTypes();
    return () => {
      isMounted = false;
    };
  }, []);

  // 2. Fetch Available Vehicles
  useEffect(() => {
    let isMounted = true;
    setLoadingVehicles(true);

    const fetchAvailableVehicles = async () => {
      try {
        const availRes = await nodeApi.get("/booking-assign/available-transports");
        if (!isMounted) return;
        const vehiclesList = Array.isArray(availRes?.data?.data)
          ? availRes.data.data
          : [];
        setAvailableVehicles(vehiclesList);
      } catch (err) {
        console.error("Error fetching available vehicles:", err);
        if (isMounted) setAvailableVehicles([]);
      } finally {
        if (isMounted) setLoadingVehicles(false);
      }
    };

    fetchAvailableVehicles();
    return () => {
      isMounted = false;
    };
  }, []);

  // 3. Fetch Available Drivers (excludes drivers already assigned in driver_assign)
  const loadAvailableDrivers = useCallback(async () => {
    setLoadingDrivers(true);
    try {
      const driverRes = await nodeApi.get("/driver/getAll", {
        params: { status: 1, available_only: true },
      });

      const rawDrivers =
        driverRes?.data?.data ||
        (Array.isArray(driverRes?.data) ? driverRes.data : []);
      const activeDrivers = Array.isArray(rawDrivers)
        ? rawDrivers.filter(
            (d) => d && Number(d.status) !== 0 && d.status !== false
          )
        : [];

      setAvailableDrivers(activeDrivers);
    } catch (err) {
      console.error("Error fetching available drivers:", err);
      setAvailableDrivers([]);
    } finally {
      setLoadingDrivers(false);
    }
  }, []);

  useEffect(() => {
    loadAvailableDrivers();
  }, [loadAvailableDrivers]);

  // Merge transport types from category API with any distinct transport_type on vehicles / rows
  const transportTypeOptions = useMemo(() => {
    const map = new Map();
    const addType = (label, idVal) => {
      const clean = String(label || "").trim();
      if (clean && !map.has(clean.toLowerCase())) {
        map.set(clean.toLowerCase(), {
          id: idVal || clean,
          value: clean,
          label: clean,
        });
      }
    };

    transportTypes.forEach((t) => addType(t?.label || t?.value, t?.id));
    availableVehicles.forEach((v) => addType(v?.transport_type, v?.transport_type));
    vehicleRows.forEach((r) => addType(r?.transport_type, r?.transport_type));

    return Array.from(map.values());
  }, [transportTypes, availableVehicles, vehicleRows]);

  // Keep each row's transport_type matched to exact option casing
  useEffect(() => {
    if (transportTypeOptions.length === 0) return;
    setVehicleRows((prev) => {
      let changed = false;
      const next = prev.map((row) => {
        if (!row.transport_type) return row;
        const matched = transportTypeOptions.find(
          (t) => t.value.toLowerCase() === row.transport_type.trim().toLowerCase()
        );
        if (matched && matched.value !== row.transport_type) {
          changed = true;
          return { ...row, transport_type: matched.value };
        }
        return row;
      });
      return changed ? next : prev;
    });
  }, [transportTypeOptions]);

  const getRowVehicleOptions = useCallback(
    (row) => {
      const selectedType = (row.transport_type || "").trim().toLowerCase();
      let filtered = availableVehicles;
      let usingFallback = false;

      if (selectedType) {
        const matches = availableVehicles.filter(
          (v) =>
            (v.transport_type || "").trim().toLowerCase() === selectedType ||
            (v.vehicle_type || "").trim().toLowerCase() === selectedType
        );
        if (matches.length > 0) {
          filtered = matches;
        } else {
          usingFallback = true;
        }
      }

      const list = [...filtered];
      if (
        row.transport_id &&
        !list.some((v) => String(v.transport_id) === String(row.transport_id))
      ) {
        list.unshift({
          transport_id: row.transport_id,
          vehicle_no:
            row.savedVehicle?.vehicle_no || `Vehicle #${row.transport_id}`,
          no_of_seat: row.savedVehicle?.no_of_seat || null,
          transport_type: row.transport_type || null,
          vehicle_type: null,
        });
      }

      return { options: list, usingFallback };
    },
    [availableVehicles]
  );

  const getRowDriverOptions = useCallback(
    (row) => {
      const list = [...availableDrivers];
      if (
        row.assigned_driver_id &&
        !list.some((d) => String(d.id) === String(row.assigned_driver_id))
      ) {
        list.unshift({
          id: row.assigned_driver_id,
          driver_name:
            row.savedDriver?.driver_name ||
            row.savedDriver?.name ||
            row.assigned_driver_name ||
            `Driver #${row.assigned_driver_id}`,
          driver_phone:
            row.savedDriver?.driver_phone ||
            row.savedDriver?.phone ||
            row.savedDriver?.mobile ||
            "",
        });
      }
      return list;
    },
    [availableDrivers]
  );

  const resolveRowTransportType = (row) => {
    if (row.transport_type && row.transport_type.trim()) {
      return row.transport_type.trim();
    }
    const picked = availableVehicles.find(
      (v) => String(v.transport_id) === String(row.transport_id)
    );
    return picked?.transport_type || picked?.vehicle_type || null;
  };

  const handleAddVehicleRow = () => {
    setVehicleRows((prev) => [...prev, createEmptyVehicleRow()]);
  };

  const handleRemoveVehicleRow = (rowKey) => {
    setVehicleRows((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((r) => r.rowKey !== rowKey);
    });
  };

  const handleTransportTypeChange = (rowKey, nextType) => {
    setVehicleRows((prev) =>
      prev.map((row) => {
        if (row.rowKey !== rowKey) return row;

        let nextTransportId = row.transport_id;
        let resetAssignment = false;

        if (row.transport_id && nextType) {
          const currentVeh = availableVehicles.find(
            (v) => String(v.transport_id) === String(row.transport_id)
          );
          if (
            currentVeh?.transport_type &&
            currentVeh.transport_type.trim().toLowerCase() !==
              nextType.trim().toLowerCase()
          ) {
            nextTransportId = "";
            resetAssignment = true;
          }
        }

        return {
          ...row,
          transport_type: nextType,
          transport_id: nextTransportId,
          ...(resetAssignment
            ? {
                assign_transport_id: null,
                driver_assign_id: null,
                assigned_driver_id: "",
                assigned_driver_name: "",
                allotmentStatus: null,
              }
            : {}),
        };
      })
    );
  };

  const handleVehicleChange = (rowKey, nextVehId) => {
    setVehicleRows((prev) =>
      prev.map((row) => {
        if (row.rowKey !== rowKey) return row;

        let nextType = row.transport_type;
        if (!nextType && nextVehId) {
          const picked = availableVehicles.find(
            (v) => String(v.transport_id) === String(nextVehId)
          );
          if (picked?.transport_type) {
            const matched = transportTypeOptions.find(
              (t) =>
                t.value.toLowerCase() ===
                picked.transport_type.trim().toLowerCase()
            );
            nextType = matched ? matched.value : picked.transport_type;
          }
        }

        const vehicleChanged = String(row.transport_id) !== String(nextVehId);

        return {
          ...row,
          transport_type: nextType,
          transport_id: nextVehId,
          ...(vehicleChanged
            ? {
                assign_transport_id: null,
                driver_assign_id: null,
                assigned_driver_id: "",
                assigned_driver_name: "",
                allotmentStatus: null,
                savedVehicle: null,
              }
            : {}),
        };
      })
    );
  };

  const handleDriverChange = (rowKey, nextDriverId) => {
    setVehicleRows((prev) =>
      prev.map((row) =>
        row.rowKey === rowKey ? { ...row, driver_id: nextDriverId } : row
      )
    );
  };

  // Per-vehicle Assign Driver button handler (Option 1: draft transport -> driver_assign)
  const handleAssignDriverForRow = async (rowIndex) => {
    const row = vehicleRows[rowIndex];
    if (!bookingId || !row) return;

    if (!row.transport_id) {
      toast.warning(`Please select a vehicle for Vehicle #${rowIndex + 1} first.`);
      return;
    }

    if (!row.driver_id) {
      toast.warning(`Please select a driver for Vehicle #${rowIndex + 1} first.`);
      return;
    }

    // Prevent picking same driver across rows
    const duplicateDriverIdx = vehicleRows.findIndex(
      (r, idx) =>
        idx !== rowIndex && r.driver_id && String(r.driver_id) === String(row.driver_id)
    );
    if (duplicateDriverIdx !== -1) {
      toast.error(
        `This driver is already selected for Vehicle #${duplicateDriverIdx + 1}. Choose a different driver.`
      );
      return;
    }

    setVehicleRows((prev) =>
      prev.map((r) =>
        r.rowKey === row.rowKey ? { ...r, assigningDriver: true } : r
      )
    );

    try {
      let assignTransportId = row.assign_transport_id;

      // Step 1: Ensure a booking_assign_transport record exists (draft status=0 if not yet allotted)
      if (!assignTransportId) {
        const draftPayload = {
          booking_id: bookingId,
          transport_id: Number(row.transport_id),
          transport_type: resolveRowTransportType(row),
          status: 0,
        };

        const draftRes = await nodeApi.post("/booking-assign/assign", draftPayload);
        assignTransportId = draftRes?.data?.data?.id;

        if (!draftRes?.data?.success || !assignTransportId) {
          throw new Error(
            draftRes?.data?.message || "Failed to prepare vehicle record for driver assignment."
          );
        }
      }

      // Step 2: Hit /driver-assign/create to save driver into driver_assign table
      const driverRes = await nodeApi.post("/driver-assign/create", {
        booking_id: bookingId,
        assign_transport_id: Number(assignTransportId),
        driver_id: Number(row.driver_id),
        status: 1,
      });

      if (!driverRes?.data?.success) {
        throw new Error(driverRes?.data?.message || "Failed to assign driver.");
      }

      const savedDriverAssign = driverRes.data.data;
      const pickedDriver = availableDrivers.find(
        (d) => String(d.id) === String(row.driver_id)
      );
      const driverName =
        savedDriverAssign?.driver?.driver_name ||
        pickedDriver?.driver_name ||
        pickedDriver?.name ||
        `Driver #${row.driver_id}`;

      setVehicleRows((prev) =>
        prev.map((r) =>
          r.rowKey === row.rowKey
            ? {
                ...r,
                assign_transport_id: Number(assignTransportId),
                driver_assign_id: savedDriverAssign?.id || r.driver_assign_id,
                assigned_driver_id: String(row.driver_id),
                assigned_driver_name: driverName,
                savedDriver: savedDriverAssign?.driver || pickedDriver || r.savedDriver,
                allotmentStatus: r.allotmentStatus ?? 0,
              }
            : r
        )
      );

      loadAvailableDrivers();
      toast.success(`Driver "${driverName}" assigned to Vehicle #${rowIndex + 1}!`);
    } catch (err) {
      console.error("Assign driver error:", err);
      const errMsg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to assign driver. Please try again.";
      toast.error(errMsg);
    } finally {
      setVehicleRows((prev) =>
        prev.map((r) =>
          r.rowKey === row.rowKey ? { ...r, assigningDriver: false } : r
        )
      );
    }
  };

  // Final Allotment button handler (saves all vehicles into booking_assign_transport)
  const handleFinalAllotment = async (e) => {
    e.preventDefault();
    if (!bookingId) return;

    if (vehicleRows.length === 0) {
      toast.error("Please add at least one vehicle.");
      return;
    }

    for (let i = 0; i < vehicleRows.length; i++) {
      const r = vehicleRows[i];
      if (!r.transport_id) {
        toast.error(`Please select a Vehicle Number for Vehicle #${i + 1}.`);
        return;
      }
      if (!r.driver_id) {
        toast.warning(`Please select and assign a driver for Vehicle #${i + 1}.`);
        return;
      }
      if (String(r.driver_id) !== String(r.assigned_driver_id)) {
        toast.warning(
          `Please click "Assign Driver" for Vehicle #${i + 1} before finalizing Allotment.`
        );
        return;
      }
    }

    // Check duplicate vehicles
    const seenVehicles = new Set();
    for (let i = 0; i < vehicleRows.length; i++) {
      const tid = String(vehicleRows[i].transport_id);
      if (seenVehicles.has(tid)) {
        toast.error(`Duplicate vehicle selected at Vehicle #${i + 1}.`);
        return;
      }
      seenVehicles.add(tid);
    }

    setSubmittingAllotment(true);
    try {
      const payload = {
        booking_id: bookingId,
        transports: vehicleRows.map((r) => ({
          transport_id: Number(r.transport_id),
          transport_type: resolveRowTransportType(r),
        })),
        is_allot: isAllot ? 1 : 0,
        status: isAllot ? 1 : 0,
      };

      const res = await nodeApi.post("/booking-assign/assign", payload);

      if (res?.data?.success) {
        toast.success(
          `Allotment saved for ${booking?.booking_id || `#${bookingId}`}!`
        );
        navigate("/booking");
      } else {
        toast.error(res?.data?.message || "Failed to save allotment.");
      }
    } catch (err) {
      console.error("Final allotment error:", err);
      const errMsg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to save allotment. Please try again.";
      toast.error(errMsg);
    } finally {
      setSubmittingAllotment(false);
    }
  };

  if (loadingPage) {
    return (
      <div className="wrapper_area my-0 mx-auto p-10 rounded-xl bg-white shadow-sm border border-gray-100 flex flex-col items-center justify-center gap-3 min-h-[320px]">
        <Spinner size="lg" color="warning" />
        <p className="text-sm font-medium text-gray-500">
          Loading booking allotment details...
        </p>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="wrapper_area my-0 mx-auto p-8 rounded-xl bg-white shadow-sm border border-gray-100 text-center space-y-4">
        <p className="text-base font-semibold text-gray-700">
          Booking not found.
        </p>
        <Button
          color="gray"
          onClick={() => navigate("/booking")}
          className="mx-auto cursor-pointer"
        >
          <MdArrowBack className="mr-1.5 text-base" />
          Back to Bookings
        </Button>
      </div>
    );
  }

  return (
    <div className="wrapper_area my-0 mx-auto p-6 rounded-xl bg-white shadow-sm border border-gray-100 space-y-6">
      {/* Top Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-amber-50 flex items-center justify-center text-amber-600 shrink-0 border border-amber-200">
            <HiOutlineClipboardCheck className="text-2xl" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-2xl font-bold text-gray-800 leading-tight">
                Booking Allotment
              </h2>
              {booking.booking_id && (
                <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                  {booking.booking_id}
                </span>
              )}
              {hasExistingAllotment ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200">
                  <HiCheckCircle className="text-sm" />
                  Allotted
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                  <HiOutlineClock className="text-sm" />
                  Not Allotted
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Select one or more vehicles for this booking, assign one driver per vehicle, then finalize Allotment.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate("/booking")}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-700 transition cursor-pointer shrink-0"
        >
          <MdArrowBack className="text-base" />
          Back to Bookings
        </button>
      </div>

      {/* Booking Details Summary Card */}
      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
            Booking Details
          </h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
              <HiOutlineOfficeBuilding className="text-xs text-[#536EFF]" />
              Company
            </span>
            <span className="text-sm font-bold text-gray-800 block mt-0.5 capitalize truncate">
              {booking.company_name || booking.company?.company_name || "—"}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
              <HiOutlineUser className="text-xs text-[#bf0300]" />
              Guest Name
            </span>
            <span className="text-sm font-bold text-gray-800 block mt-0.5 capitalize truncate">
              {booking.guest_name || "—"}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
              <HiOutlinePhone className="text-xs text-emerald-600" />
              Phone
            </span>
            <span className="text-sm font-semibold text-gray-800 block mt-0.5 truncate">
              {booking.mobile || "—"}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
              <HiOutlineMail className="text-xs text-indigo-500" />
              Email
            </span>
            <span className="text-sm font-medium text-gray-700 block mt-0.5 truncate">
              {booking.email || "—"}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
              <HiOutlineCalendar className="text-xs text-gray-500" />
              Travel Date
            </span>
            <span className="text-sm font-semibold text-gray-800 block mt-0.5">
              {formatTravelDate(booking.date)}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
              <HiOutlineLocationMarker className="text-xs text-[#bf0300]" />
              Pickup Place
            </span>
            <span
              className="text-sm font-medium text-gray-800 block mt-0.5 truncate"
              title={booking.pickup_place || "—"}
            >
              {booking.pickup_place || "—"}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
              <MdAirlineSeatReclineExtra className="text-xs text-[#536EFF]" />
              Seats Required
            </span>
            <span className="text-sm font-bold text-gray-800 block mt-0.5">
              {booking.seat_require || 1}{" "}
              {Number(booking.seat_require) === 1 ? "Seat" : "Seats"}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block">
              Req. Transport
            </span>
            <span className="text-sm font-semibold text-gray-700 block mt-0.5 truncate">
              {booking.transport_type_name || "—"}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block">
              Req. Vehicle
            </span>
            <span className="text-sm font-semibold text-gray-700 block mt-0.5 truncate">
              {booking.vehicle_type_name || "—"}
            </span>
          </div>
        </div>
      </div>

      {/* Multi-Vehicle + Per-Vehicle Driver Assignment Form */}
      <form onSubmit={handleFinalAllotment} className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-gray-800 flex items-center gap-2">
              <MdDirectionsCar className="text-amber-600 text-lg" />
              Vehicles &amp; Driver Assignment
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                {vehicleRows.length} {vehicleRows.length === 1 ? "Vehicle" : "Vehicles"}
              </span>
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Click <strong>Assign Driver</strong> on each vehicle row to save its driver before clicking <strong>Allotment</strong>.
            </p>
          </div>

          <button
            type="button"
            onClick={handleAddVehicleRow}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#bf0300] hover:bg-[#a01618] text-white text-xs font-bold transition shadow-sm cursor-pointer"
          >
            <HiOutlinePlus className="text-sm" />
            Add Vehicle
          </button>
        </div>

        <div className="space-y-4">
          {vehicleRows.map((row, idx) => {
            const { options: rowVehicleOptions, usingFallback } =
              getRowVehicleOptions(row);
            const rowDriverOptions = getRowDriverOptions(row);

            const isDriverSaved =
              Boolean(row.driver_id) &&
              String(row.driver_id) === String(row.assigned_driver_id);

            // Track vehicles & drivers selected in other rows
            const selectedVehiclesElsewhere = new Set(
              vehicleRows
                .filter((r) => r.rowKey !== row.rowKey && r.transport_id)
                .map((r) => String(r.transport_id))
            );
            const selectedDriversElsewhere = new Set(
              vehicleRows
                .filter((r) => r.rowKey !== row.rowKey && r.driver_id)
                .map((r) => String(r.driver_id))
            );

            return (
              <div
                key={row.rowKey}
                className="p-4 rounded-xl border border-gray-200 bg-gray-50/50 space-y-4"
              >
                {/* Row Header */}
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gray-200/80">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-gray-800">
                      Vehicle #{idx + 1}
                    </span>
                    {isDriverSaved ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200">
                        <HiCheckCircle className="text-xs" />
                        Driver Assigned
                        {row.assigned_driver_name
                          ? `: ${row.assigned_driver_name}`
                          : ""}
                      </span>
                    ) : row.driver_id ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                        <HiOutlineClock className="text-xs" />
                        Click &ldquo;Assign Driver&rdquo; to save
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200">
                        No Driver Assigned
                      </span>
                    )}
                  </div>

                  {vehicleRows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveVehicleRow(row.rowKey)}
                      disabled={row.assigningDriver || submittingAllotment}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border border-red-200 text-[#bf0300] bg-white hover:bg-red-50 transition cursor-pointer"
                    >
                      <HiOutlineTrash className="text-sm" />
                      Remove
                    </button>
                  )}
                </div>

                {/* Row Controls Grid */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                  {/* 1. Transport Type */}
                  <div className="md:col-span-3">
                    <div className="mb-1.5 flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <Label
                          htmlFor={`transport_type_${row.rowKey}`}
                          value="Transport Type"
                          className="font-semibold text-gray-700 text-xs"
                        />
                        {loadingTransportTypes && (
                          <Spinner size="xs" color="warning" />
                        )}
                      </div>
                      <span className="text-[10px] text-gray-400">
                        ({transportTypeOptions.length})
                      </span>
                    </div>
                    <Select
                      id={`transport_type_${row.rowKey}`}
                      value={row.transport_type}
                      onChange={(e) =>
                        handleTransportTypeChange(row.rowKey, e.target.value)
                      }
                    >
                      <option value="">
                        {loadingTransportTypes
                          ? "Loading..."
                          : "Choose Transport Type"}
                      </option>
                      {transportTypeOptions.map((type) => (
                        <option key={type.id} value={type.value}>
                          {type.label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  {/* 2. Vehicle Number */}
                  <div className="md:col-span-4">
                    <div className="mb-1.5 flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <Label
                          htmlFor={`vehicle_no_${row.rowKey}`}
                          value="Vehicle Number"
                          className="font-semibold text-gray-700 text-xs"
                        />
                        <span className="text-red-500">*</span>
                        {loadingVehicles && (
                          <Spinner size="xs" color="warning" />
                        )}
                      </div>
                      <span className="text-[10px] text-gray-400">
                        ({rowVehicleOptions.length} available)
                      </span>
                    </div>
                    <Select
                      id={`vehicle_no_${row.rowKey}`}
                      value={row.transport_id}
                      onChange={(e) =>
                        handleVehicleChange(row.rowKey, e.target.value)
                      }
                    >
                      <option value="">
                        {loadingVehicles
                          ? "Loading vehicles..."
                          : rowVehicleOptions.length === 0
                          ? "No available vehicles"
                          : "Choose Vehicle Number"}
                      </option>
                      {rowVehicleOptions.map((v) => {
                        const isUsedElsewhere = selectedVehiclesElsewhere.has(
                          String(v.transport_id)
                        );
                        return (
                          <option
                            key={v.transport_id}
                            value={String(v.transport_id)}
                            disabled={isUsedElsewhere}
                          >
                            {formatVehicleOptionLabel(v)}
                            {isUsedElsewhere ? " (Selected in another row)" : ""}
                          </option>
                        );
                      })}
                    </Select>
                    {usingFallback && row.transport_type && (
                      <p className="text-[11px] text-amber-600 mt-1">
                        Showing all available vehicles (none tagged specifically as{" "}
                        {row.transport_type}).
                      </p>
                    )}
                  </div>

                  {/* 3. Driver Dropdown */}
                  <div className="md:col-span-3">
                    <div className="mb-1.5 flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <Label
                          htmlFor={`driver_${row.rowKey}`}
                          value="Select Driver"
                          className="font-semibold text-gray-700 text-xs"
                        />
                        <span className="text-red-500">*</span>
                        {loadingDrivers && (
                          <Spinner size="xs" color="warning" />
                        )}
                      </div>
                      <span className="text-[10px] text-gray-400">
                        ({rowDriverOptions.length})
                      </span>
                    </div>
                    <Select
                      id={`driver_${row.rowKey}`}
                      value={row.driver_id}
                      onChange={(e) =>
                        handleDriverChange(row.rowKey, e.target.value)
                      }
                    >
                      <option value="">
                        {loadingDrivers
                          ? "Loading drivers..."
                          : rowDriverOptions.length === 0
                          ? "No available drivers"
                          : "Choose Driver"}
                      </option>
                      {rowDriverOptions.map((d) => {
                        const isUsedElsewhere = selectedDriversElsewhere.has(
                          String(d.id)
                        );
                        return (
                          <option
                            key={d.id}
                            value={String(d.id)}
                            disabled={isUsedElsewhere}
                          >
                            {formatDriverOptionLabel(d)}
                            {isUsedElsewhere ? " (Selected in another row)" : ""}
                          </option>
                        );
                      })}
                    </Select>
                  </div>

                  {/* 4. Per-row Assign Driver Button */}
                  <div className="md:col-span-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleAssignDriverForRow(idx)}
                      disabled={
                        row.assigningDriver ||
                        !row.transport_id ||
                        !row.driver_id ||
                        submittingAllotment
                      }
                      className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-bold transition shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        isDriverSaved
                          ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                          : "bg-[#536EFF] hover:bg-[#3f59e0] text-white"
                      }`}
                    >
                      {row.assigningDriver ? (
                        <>
                          <Spinner size="xs" color="white" />
                          Assigning...
                        </>
                      ) : (
                        <>
                          <HiOutlineUserAdd className="text-sm shrink-0" />
                          {isDriverSaved ? "Update Driver" : "Assign Driver"}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Is Allot Toggle */}
        <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/70 flex items-center justify-between gap-4">
          <div>
            <Label
              htmlFor="allot_is_allot"
              value="Is Allot"
              className="font-semibold text-gray-800 text-sm block"
            />
            <p className="text-xs text-gray-500 mt-0.5">
              Toggle on to mark this booking and its assigned vehicles as allotted
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              id="allot_is_allot"
              type="button"
              role="switch"
              aria-checked={Boolean(isAllot)}
              onClick={() => setIsAllot((prev) => !prev)}
              className={`w-12 h-6 flex items-center rounded-full p-0.5 cursor-pointer transition-colors duration-300 ${
                isAllot ? "bg-green-500" : "bg-gray-300 hover:bg-gray-400"
              }`}
            >
              <span
                className={`bg-white w-5 h-5 rounded-full shadow-md transform transition-transform duration-300 ${
                  isAllot ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>
            <span
              className={`text-xs font-semibold px-2.5 py-0.5 rounded-full min-w-[92px] text-center ${
                isAllot
                  ? "bg-green-50 text-green-700 border border-green-200"
                  : "bg-amber-50 text-amber-700 border border-amber-200"
              }`}
            >
              {isAllot ? "Allotted" : "Not Allotted"}
            </span>
          </div>
        </div>

        {/* Bottom Final Allotment Footer */}
        <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-3">
          <Button
            type="button"
            color="gray"
            onClick={() => navigate("/booking")}
            disabled={submittingAllotment}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={
              submittingAllotment ||
              loadingTransportTypes ||
              loadingVehicles ||
              loadingDrivers ||
              vehicleRows.some((r) => r.assigningDriver)
            }
            className="bg-amber-500 hover:bg-amber-600 text-white font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            {submittingAllotment ? (
              <>
                <Spinner size="sm" color="white" className="mr-1.5" />
                Saving Allotment...
              </>
            ) : (
              <>
                <HiOutlineClipboardCheck className="text-base mr-1" />
                {hasExistingAllotment ? "Update Allotment" : "Allotment"}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default BookingAllotment;
