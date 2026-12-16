/**
 * Shared helpers for Fixed Booking pages and modals.
 */

export const getTodayDateStr = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const formatDateDisplay = (rawDate) => {
  if (!rawDate) return "Ongoing";
  const str = String(rawDate).trim().split("T")[0];
  const parts = str.split("-");
  if (parts.length !== 3) return str;
  const [y, m, d] = parts.map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return str;
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

export const getReplacementState = (replaceItems = [], today = getTodayDateStr()) => {
  const list = Array.isArray(replaceItems)
    ? [...replaceItems].sort((a, b) => Number(b?.id || 0) - Number(a?.id || 0))
    : [];

  const activeReplacement =
    list.find((item) => {
      if (Number(item?.status) !== 1) return false;
      const start = item?.start_date ? String(item.start_date).slice(0, 10) : null;
      const end = item?.end_date ? String(item.end_date).slice(0, 10) : null;
      if (start && start > today) return false;
      if (end && end < today) return false;
      return true;
    }) || null;

  const scheduledReplacement =
    !activeReplacement
      ? list.find((item) => {
          if (Number(item?.status) !== 1) return false;
          const start = item?.start_date ? String(item.start_date).slice(0, 10) : null;
          const end = item?.end_date ? String(item.end_date).slice(0, 10) : null;
          if (end && end < today) return false;
          return Boolean(start && start > today);
        }) || null
      : null;

  return {
    list,
    historyCount: list.length,
    activeReplacement,
    scheduledReplacement,
    hasActiveReplacement: Boolean(activeReplacement),
    latestReplacement: activeReplacement || scheduledReplacement,
  };
};

export const getReplacementRecordStatus = (record, today = getTodayDateStr()) => {
  const start = record?.start_date ? String(record.start_date).slice(0, 10) : null;
  const end = record?.end_date ? String(record.end_date).slice(0, 10) : null;
  if (end && end < today) return "completed";
  if (Number(record?.status) !== 1) return "inactive";
  if (start && start > today) return "scheduled";
  return "active";
};

export const toDateInputValue = (rawDate) => {
  if (!rawDate) return "";
  const str = String(rawDate).trim().split("T")[0];
  return /^\d{4}-\d{2}-\d{2}$/.test(str) ? str : "";
};

export const isFixedBookingExpired = (record, today = getTodayDateStr()) => {
  const endStr = toDateInputValue(record?.end_date);
  return Boolean(endStr && endStr < today);
};

export const formatTime12h = (rawTime) => {
  if (!rawTime || rawTime === "—") return "—";
  const parts = String(rawTime).trim().split(":");
  if (parts.length < 2) return rawTime;
  const hourNum = Number(parts[0]);
  const minuteStr = parts[1].padStart(2, "0");
  if (Number.isNaN(hourNum)) return rawTime;
  const period = hourNum >= 12 ? "PM" : "AM";
  const hour12 = hourNum % 12 === 0 ? 12 : hourNum % 12;
  return `${String(hour12).padStart(2, "0")}:${minuteStr} ${period}`;
};

export const toTimeInputValue = (rawTime) => {
  if (!rawTime) return "";
  const match = /^([01]\d|2[0-3]):([0-5]\d)/.exec(String(rawTime).trim());
  return match ? `${match[1]}:${match[2]}` : "";
};

export const extractVehicleMeta = (vehicle = {}) => {
  const cats = Array.isArray(vehicle?.categories) ? vehicle.categories : [];
  const transCat = cats.find(
    (c) => (c.short_name || "").toLowerCase() === "transport_type"
  );
  const typeCat = cats.find((c) => {
    const sn = (c.short_name || "").toLowerCase();
    return sn === "car_type" || sn === "bus_type";
  });
  const modelCat = cats.find((c) => {
    const sn = (c.short_name || "").toLowerCase();
    return sn === "car_model" || sn === "bus_model";
  });

  return {
    transportType: vehicle?.transport_type || transCat?.category_name || "—",
    vehicleType: vehicle?.vehicle_type || typeCat?.category_name || "—",
    vehicleModel: modelCat?.category_name || "",
  };
};

export const formatVehicleOptionLabel = (v) => {
  const vehicleNo = v?.vehicle_no || `Vehicle #${v?.transport_id || v?.id}`;
  const { vehicleType } = extractVehicleMeta(v);
  const meta = [];
  if (vehicleType && vehicleType !== "—") meta.push(vehicleType);
  if (v?.no_of_seat) meta.push(`${v.no_of_seat} Seats`);
  return meta.length > 0 ? `${vehicleNo} — ${meta.join(" • ")}` : vehicleNo;
};

export const formatDriverOptionLabel = (d) => {
  const name = d?.driver_name || d?.name || d?.full_name || `Driver #${d?.id}`;
  const phone = d?.driver_phone || d?.phone || d?.mobile || d?.phone_number;
  return phone ? `${name} (${phone})` : name;
};

export const extractTransportItems = (payload) => {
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

export const filterVehiclesByTransportType = (vehicles, selectedType) => {
  if (!selectedType) {
    return { options: vehicles, usingFallback: false };
  }
  const target = selectedType.trim().toLowerCase();
  const matches = vehicles.filter((v) => {
    const { transportType, vehicleType } = extractVehicleMeta(v);
    return (
      transportType.trim().toLowerCase() === target ||
      vehicleType.trim().toLowerCase() === target
    );
  });
  if (matches.length > 0) {
    return { options: matches, usingFallback: false };
  }
  return { options: vehicles, usingFallback: true };
};

export const buildTransportTypeOptions = (rawCategories = [], vehicles = []) => {
  const map = new Map();
  const addType = (label, idVal) => {
    const clean = String(label || "").trim();
    if (clean && clean !== "—" && !map.has(clean.toLowerCase())) {
      map.set(clean.toLowerCase(), {
        id: idVal || clean,
        value: clean,
        label: clean,
      });
    }
  };

  rawCategories.forEach((c) => {
    const label =
      typeof c === "string"
        ? c
        : c?.category_name || c?.name || c?.label || c?.short_name || "";
    addType(label, typeof c === "object" ? c?.id : label);
  });

  vehicles.forEach((v) => {
    const { transportType } = extractVehicleMeta(v);
    addType(transportType, transportType);
  });

  return Array.from(map.values());
};

export const buildAvailabilityParams = ({ excludeId = null, startDate = "", endDate = "" } = {}) => {
  const params = {};
  if (excludeId) params.exclude_id = excludeId;
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;
  return params;
};

export const fetchFixedBookingAvailability = async (
  nodeApi,
  { excludeId = null, startDate = "", endDate = "" } = {}
) => {
  const params = buildAvailabilityParams({ excludeId, startDate, endDate });
  const [vehRes, drvRes] = await Promise.allSettled([
    nodeApi.get("/company-reserve-cars/available-transports", { params }),
    nodeApi.get("/company-reserve-cars/available-drivers", { params }),
  ]);

  const availableVehicles =
    vehRes.status === "fulfilled" && Array.isArray(vehRes.value?.data?.data)
      ? vehRes.value.data.data
      : [];

  const availableDrivers =
    drvRes.status === "fulfilled" && Array.isArray(drvRes.value?.data?.data)
      ? drvRes.value.data.data
      : [];

  return { availableVehicles, availableDrivers };
};

export const fetchFixedBookingDropdownData = async (
  nodeApi,
  {
    excludeId = null,
    startDate = "",
    endDate = "",
    includeInactiveCompanies = false,
    currentCompanyId = null,
  } = {}
) => {
  const params = buildAvailabilityParams({ excludeId, startDate, endDate });

  const [compRes, catRes, vehRes, drvRes] = await Promise.allSettled([
    nodeApi.get("/company/get-all"),
    nodeApi.get("/category/by-short-name"),
    nodeApi.get("/company-reserve-cars/available-transports", { params }),
    nodeApi.get("/company-reserve-cars/available-drivers", { params }),
  ]);

  let companies = [];
  if (compRes.status === "fulfilled") {
    const rawCompanies =
      compRes.value?.data?.data ||
      compRes.value?.data?.companies ||
      compRes.value?.data?.result ||
      (Array.isArray(compRes.value?.data) ? compRes.value.data : []);
    companies = Array.isArray(rawCompanies)
      ? rawCompanies.filter((c) => {
          if (!c) return false;
          const isActive =
            Number(c.status) !== 0 && c.status !== false && c.isActive !== false;
          if (includeInactiveCompanies) {
            return (
              isActive ||
              (currentCompanyId && Number(c.id) === Number(currentCompanyId))
            );
          }
          return isActive;
        })
      : [];
  }

  const rawCategories =
    catRes.status === "fulfilled" ? extractTransportItems(catRes.value?.data) : [];

  const availableVehicles =
    vehRes.status === "fulfilled" && Array.isArray(vehRes.value?.data?.data)
      ? vehRes.value.data.data
      : [];

  const availableDrivers =
    drvRes.status === "fulfilled" && Array.isArray(drvRes.value?.data?.data)
      ? drvRes.value.data.data
      : [];

  return {
    companies,
    rawCategories,
    availableVehicles,
    availableDrivers,
  };
};

