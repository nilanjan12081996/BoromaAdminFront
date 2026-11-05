import React, { useEffect, useState } from "react";
import { Button, Label, Modal, Select, TextInput } from "flowbite-react";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { updateVehicleInfo, getAllVehicleInfo } from "../../Reducer/VehicleInfoSlice";
import { toast } from "react-toastify";
import { FiEdit2 } from "react-icons/fi";
import { validateVehicleNumber } from "../../utils/vehicleValidation";
import nodeApi from "../../store/nodeApi";

const EditVehicleModal = ({ isOpen, onClose, vehicle, onVehicleUpdated }) => {
  const [submitting, setSubmitting] = useState(false);
  const dispatch = useDispatch();

  // 1. Transport types: GET /api/category/transport-types
  const [transportTypes, setTransportTypes] = useState([
    { id: 1, value: "car", label: "Car" },
    { id: 2, value: "bus", label: "Bus" },
  ]);

  // 2. Car types: GET /api/category/car-types
  const [carTypes, setCarTypes] = useState([
    { id: 3, value: "sedan", label: "Sedan" },
    { id: 4, value: "suv", label: "SUV" },
    { id: 5, value: "prem-sed", label: "Premium Sedan (prem-sed)" },
    { id: 6, value: "prem-suv", label: "Premium SUV (prem-suv)" },
  ]);

  // 3. Bus types: GET /api/category/bus-types
  const [busTypes, setBusTypes] = useState([
    { id: 7, value: "10-15 seater", label: "10-15 Seater" },
    { id: 8, value: "15-17 seater", label: "15-17 Seater" },
    { id: 9, value: "17-26 seater", label: "17-26 Seater" },
    { id: 10, value: "26-33 seater", label: "26-33 Seater" },
    { id: 11, value: "33-41 seater", label: "33-41 Seater" },
    { id: 12, value: "41-55 seater", label: "41-55 Seater" },
  ]);

  // 4. Fuel types: GET /api/category/fuel-types
  const [fuelTypes, setFuelTypes] = useState([
    { id: 13, value: "petrol", label: "Petrol" },
    { id: 14, value: "diesel", label: "Diesel" },
    { id: 15, value: "cng", label: "CNG" },
    { id: 16, value: "ev", label: "Electric Vehicle (EV)" },
  ]);

  // 5. Car models: GET /api/category/car-model
  const [carModels, setCarModels] = useState([
    { id: 17, value: "swift", label: "Swift" },
    { id: 18, value: "dzire", label: "Dzire" },
    { id: 19, value: "wagon-r", label: "Wagon-R" },
    { id: 20, value: "innova", label: "Innova" },
  ]);

  // 6. Bus models: GET /api/category/bus-model
  const [busModels, setBusModels] = useState([
    { id: 21, value: "bharat-benz", label: "Bharat Benz" },
    { id: 22, value: "royal-cruiser", label: "Royal Cruiser" },
  ]);

  // Dynamic category groups for any extra short_names added in DB (e.g. Sneha, etc.)
  const [dynamicCategoryGroups, setDynamicCategoryGroups] = useState([]);
  const [dynamicValues, setDynamicValues] = useState({});

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      transport_type: "",
      vehicle_type: "",
      vehicle_model: "",
      fuel_type: "",
      vehicle_no: "",
      no_of_seat: "",
      status: "1",
    },
  });

  const selectedTransportType = watch("transport_type");

  const populateDynamicValues = (groups, cats) => {
    if (!Array.isArray(groups) || !Array.isArray(cats)) return {};
    const vals = {};
    groups.forEach((g) => {
      const gKeyLower = g.key.toLowerCase().trim();
      const matched = cats.find(
        (c) =>
          (c.short_name || "").toLowerCase().trim() === gKeyLower ||
          g.options.some((opt) => String(opt.id) === String(c.id))
      );
      if (matched) {
        vals[g.key] = String(matched.id);
      }
    });
    return vals;
  };

  const latestVehicleRef = React.useRef(vehicle);
  latestVehicleRef.current = vehicle;

  const extractPrefillValues = (v, customPools) => {
    if (!v) return null;
    const rawCats = Array.isArray(v.categories)
      ? v.categories
      : v.raw?.categories || [];

    const activePools = {
      transportTypes: customPools?.transportTypes || transportTypes,
      carTypes: customPools?.carTypes || carTypes,
      busTypes: customPools?.busTypes || busTypes,
      fuelTypes: customPools?.fuelTypes || fuelTypes,
      carModels: customPools?.carModels || carModels,
      busModels: customPools?.busModels || busModels,
    };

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

    const findCategoryObj = (groupKeys, legacyKeys) => {
      return rawCats.find((c) => {
        const s = (c.short_name || "").toLowerCase().trim();
        const n = (c.category_name || "").toLowerCase().trim();
        return (
          groupKeys.includes(s) ||
          legacyKeys.includes(s) ||
          legacyKeys.some((k) => n === k || n.includes(k) || k.includes(n))
        );
      });
    };

    const typeCat = findCategoryObj(["car_type", "bus_type"], VEHICLE_TYPE_KEYS);
    const modelCat = findCategoryObj(["car_model", "bus_model"], VEHICLE_MODEL_KEYS);
    const fuelCat = findCategoryObj(["fuel_type"], FUEL_TYPE_KEYS);
    const transCat = findCategoryObj(["transport_type"], TRANSPORT_KEYS);

    const findMatchingValue = (pool = [], candidates = []) => {
      const GROUP_KEYS = [
        "transport_type", "car_type", "bus_type", "bus_model", "car_model", "fuel_type",
        "frequency_type", "other", ""
      ];

      const clean = candidates
        .filter(Boolean)
        .map((c) => String(c).toLowerCase().trim())
        .filter((c) => !GROUP_KEYS.includes(c));

      if (clean.length === 0) return "";

      // 1. Exact match with pool value, label, or id
      for (const cand of clean) {
        const found = pool.find((item) => {
          const val = String(item.value || "").toLowerCase().trim();
          const lab = String(item.label || "").toLowerCase().trim();
          const id = String(item.id || "");
          return cand === val || cand === lab || cand === id;
        });
        if (found) return found.value;
      }

      // 2. Substring match
      for (const cand of clean) {
        const found = pool.find((item) => {
          const val = String(item.value || "").toLowerCase().trim();
          const lab = String(item.label || "").toLowerCase().trim();
          return (
            (val && (cand.includes(val) || val.includes(cand))) ||
            (lab && (cand.includes(lab) || lab.includes(cand)))
          );
        });
        if (found) return found.value;
      }

      return clean[0] || "";
    };

    const isBus =
      (v.transport_type || "").toLowerCase() === "bus" ||
      (v.transport_type_key || "").toLowerCase() === "bus" ||
      (transCat?.category_name || "").toLowerCase() === "bus" ||
      rawCats.some((c) => {
        const s = (c.short_name || "").toLowerCase();
        const n = (c.category_name || "").toLowerCase();
        return (
          s === "bus_type" ||
          s === "bus_model" ||
          s.includes("seater") ||
          s.includes("benz") ||
          s.includes("cruiser") ||
          s === "bus" ||
          n.includes("seater") ||
          n.includes("benz") ||
          n.includes("cruiser") ||
          n === "bus"
        );
      }) ||
      Number(v.no_of_seat || v.no_of_seats) > 8;

    const deducedTransport = isBus ? "bus" : "car";

    const typePool = deducedTransport === "bus" ? activePools.busTypes : activePools.carTypes;
    const modelPool = deducedTransport === "bus" ? activePools.busModels : activePools.carModels;
    const fuelPool = activePools.fuelTypes;

    const vTypeVal = findMatchingValue(typePool, [
      v.vehicle_type,
      v.vehicle_type_key,
      typeCat?.category_name,
      typeCat?.short_name,
    ]);

    const vModelVal = findMatchingValue(modelPool, [
      v.vehicle_model,
      v.vehicle_model_key,
      modelCat?.category_name,
      modelCat?.short_name,
    ]);

    const fTypeVal = findMatchingValue(fuelPool, [
      v.fuel_type,
      v.fuel_type_key,
      fuelCat?.category_name,
      fuelCat?.short_name,
    ]);

    return {
      transport_type: deducedTransport,
      vehicle_type: vTypeVal,
      vehicle_model: vModelVal,
      fuel_type: fTypeVal,
      vehicle_no: v.vehicle_no || v.vehicleNo || "",
      no_of_seat:
        v.no_of_seat !== undefined && v.no_of_seat !== null && v.no_of_seat !== "NA"
          ? String(v.no_of_seat)
          : v.no_of_seats !== undefined && v.no_of_seats !== null && v.no_of_seats !== "NA"
          ? String(v.no_of_seats)
          : "",
      status: v.status === 1 || v.status === true || v.status === "1" ? "1" : "0",
    };
  };

  // Fetch dropdown APIs
  useEffect(() => {
    if (!isOpen) return;

    // Single unified API to fetch all categories grouped by short_name
    nodeApi
      .get("/category/by-short-name")
      .then((res) => {
        const groups = res?.data?.data || {};

        const mapItems = (rawList) => {
          if (!Array.isArray(rawList)) return [];
          return rawList.map((i) => ({
            id: i.id,
            value: (i.category_name || i.short_name || "").toLowerCase().trim(),
            label: i.category_name || i.short_name,
          }));
        };

        const tTypes = mapItems(groups.Transport_Type || groups.transport_type);
        if (tTypes.length > 0) setTransportTypes(tTypes);

        const cTypes = mapItems(groups.Car_Type || groups.car_type);
        if (cTypes.length > 0) setCarTypes(cTypes);

        const bTypes = mapItems(groups.Bus_Type || groups.bus_type);
        if (bTypes.length > 0) setBusTypes(bTypes);

        const fTypes = mapItems(groups.Fuel_Type || groups.fuel_type);
        if (fTypes.length > 0) setFuelTypes(fTypes);

        const cModels = mapItems(groups.Car_Model || groups.car_model);
        if (cModels.length > 0) setCarModels(cModels);

        const bModels = mapItems(groups.Bus_Model || groups.bus_model);
        if (bModels.length > 0) setBusModels(bModels);

        // Core fixed keys mapped to top 4 dropdowns
        const CORE_GROUP_KEYS = [
          "transport_type",
          "car_type",
          "bus_type",
          "fuel_type",
          "car_model",
          "bus_model",
          "frequency_type",
        ];

        // Any other short_name in groups will be dynamically rendered as a dropdown!
        const dynGroups = [];
        Object.entries(groups).forEach(([key, items]) => {
          const lowerKey = key.toLowerCase().trim();
          if (!CORE_GROUP_KEYS.includes(lowerKey) && Array.isArray(items) && items.length > 0) {
            const label = key
              .replace(/[-_]/g, " ")
              .replace(/\b\w/g, (c) => c.toUpperCase());

            dynGroups.push({
              key,
              label,
              options: items.map((i) => ({
                id: i.id,
                value: String(i.id),
                label: i.category_name || i.short_name,
              })),
            });
          }
        });
        setDynamicCategoryGroups(dynGroups);

        // Re-apply prefill with newly fetched dropdown pools so options match immediately
        if (latestVehicleRef.current) {
          const fresh = extractPrefillValues(latestVehicleRef.current, {
            transportTypes: tTypes.length > 0 ? tTypes : undefined,
            carTypes: cTypes.length > 0 ? cTypes : undefined,
            busTypes: bTypes.length > 0 ? bTypes : undefined,
            fuelTypes: fTypes.length > 0 ? fTypes : undefined,
            carModels: cModels.length > 0 ? cModels : undefined,
            busModels: bModels.length > 0 ? bModels : undefined,
          });
          if (fresh) reset(fresh);
        }
      })
      .catch((err) => console.warn("by-short-name API error:", err));
  }, [isOpen]);

  // Pre-fill form immediately and fetch fresh vehicle details from server
  useEffect(() => {
    if (isOpen && vehicle) {
      latestVehicleRef.current = vehicle;
      // 1. Immediate prefill from vehicle prop
      const initial = extractPrefillValues(vehicle);
      if (initial) {
        reset(initial);
        const rawCats = Array.isArray(vehicle?.categories)
          ? vehicle.categories
          : vehicle.raw?.categories || [];
        setDynamicValues(populateDynamicValues(dynamicCategoryGroups, rawCats));
      }

      // 2. Fetch fresh details from server to ensure all classifications and mapped categories are populated
      const vId = vehicle.id || vehicle.vehical_id || vehicle.vehicle_id;
      if (vId) {
        nodeApi
          .get(`/category-vehicle-map/vehicle-details/${vId}`)
          .then((res) => {
            const data = res?.data?.data || res?.data?.result;
            if (data) {
              const merged = { ...vehicle, ...data };
              latestVehicleRef.current = merged;
              const fresh = extractPrefillValues(merged);
              if (fresh) reset(fresh);
              const rawCats = Array.isArray(merged?.categories)
                ? merged.categories
                : merged.raw?.categories || [];
              setDynamicValues(populateDynamicValues(dynamicCategoryGroups, rawCats));
            }
          })
          .catch(() => {
            nodeApi
              .get(`/vehicle-info/vehicle-details/${vId}`)
              .then((res) => {
                const data = res?.data?.data || res?.data?.result;
                if (data) {
                  const merged = { ...vehicle, ...data };
                  latestVehicleRef.current = merged;
                  const fresh = extractPrefillValues(merged);
                  if (fresh) reset(fresh);
                }
              })
              .catch(() => {});
          });
      }
    }
  }, [isOpen, vehicle, reset]);

  const onSubmit = async (data) => {
    if (!vehicle?.id) return;
    setSubmitting(true);

    const selectedTransport = transportTypes.find(
      (t) => t.value === data.transport_type || String(t.id) === String(data.transport_type)
    );

    const typePool = data.transport_type === "bus" ? busTypes : carTypes;
    const selectedType = typePool.find(
      (t) => t.value === data.vehicle_type || String(t.id) === String(data.vehicle_type)
    );

    const modelPool = data.transport_type === "bus" ? busModels : carModels;
    const selectedModel = modelPool.find(
      (m) => m.value === data.vehicle_model || String(m.id) === String(data.vehicle_model)
    );

    const selectedFuel = fuelTypes.find(
      (f) => f.value === data.fuel_type || String(f.id) === String(data.fuel_type)
    );

    const dynamicCatIds = Object.values(dynamicValues)
      .map(Number)
      .filter((id) => !isNaN(id) && id > 0);

    const allCatIds = [
      selectedTransport?.id,
      selectedType?.id,
      selectedModel?.id,
      selectedFuel?.id,
      ...dynamicCatIds,
    ].filter((id) => id !== undefined && id !== null && !isNaN(Number(id)));

    const primaryCatId = selectedType?.id || selectedTransport?.id || (allCatIds.length > 0 ? allCatIds[0] : null);

    const displayCategoryName =
      selectedType?.label ||
      selectedTransport?.label ||
      vehicle.category_name ||
      "Vehicle";

    const payload = {
      id: vehicle.id,
      vehicle_no: data.vehicle_no.trim().toUpperCase(),
      no_of_seat: data.no_of_seat ? parseInt(data.no_of_seat, 10) : null,
      status: parseInt(data.status, 10),
      category_id: primaryCatId ? Number(primaryCatId) : null,
      category_ids: allCatIds.length > 0 ? allCatIds : undefined,
      category_name: displayCategoryName,
      transport_type: data.transport_type,
      vehicle_type: data.vehicle_type,
      vehicle_model: data.vehicle_model,
      fuel_type: data.fuel_type,
    };

    try {
      const res = await dispatch(updateVehicleInfo(payload));
      if (
        res?.meta?.requestStatus === "fulfilled" ||
        res?.payload?.success ||
        res?.payload?.status_code === 200
      ) {
        toast.success("Vehicle updated successfully!");
        if (onVehicleUpdated) onVehicleUpdated(payload);
        onClose();
        dispatch(getAllVehicleInfo({ force: true }));
      } else {
        const errMsg =
          res?.payload?.message ||
          res?.payload?.error ||
          "Failed to update vehicle details.";
        toast.error(errMsg);
      }
    } catch (err) {
      console.error("Update vehicle error:", err);
      toast.error("An error occurred while updating the vehicle.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    reset();
    setDynamicValues({});
    onClose();
  };

  return (
    <Modal show={isOpen} size="2xl" onClose={handleClose}>
      <form onSubmit={handleSubmit(onSubmit)}>
        <Modal.Header className="border-b border-gray-100 py-3.5 px-6">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center text-[#536EFF] shrink-0">
              <FiEdit2 className="text-lg" />
            </div>
            <div>
              <span className="text-lg font-bold text-gray-800">
                Edit Vehicle Info
              </span>
              <p className="text-xs text-gray-400">
                Update transport type, vehicle specifications, and status
              </p>
            </div>
          </div>
        </Modal.Header>

        <Modal.Body className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 1. Transport Type */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="edit_transport_type"
                  value="1. Transport Type *"
                  className="text-xs font-semibold text-gray-700"
                />
              </div>
              <Select
                id="edit_transport_type"
                value={watch("transport_type") || ""}
                {...register("transport_type", {
                  required: "Transport Type is required",
                })}
                onChange={(e) => {
                  const newVal = e.target.value;
                  setValue("transport_type", newVal, { shouldValidate: true });
                  setValue("vehicle_type", "", { shouldValidate: true });
                  setValue("vehicle_model", "", { shouldValidate: true });
                }}
                color={errors.transport_type ? "failure" : undefined}
                helperText={errors.transport_type?.message}
              >
                <option value="">Select Transport Type</option>
                {transportTypes.map((t) => (
                  <option key={t.id || t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
                {watch("transport_type") &&
                  !transportTypes.some(
                    (t) => t.value?.toLowerCase() === watch("transport_type")?.toLowerCase()
                  ) && (
                    <option value={watch("transport_type")}>
                      {watch("transport_type")}
                    </option>
                  )}
              </Select>
            </div>

            {/* 2. Car Type or Bus Type (or Type) */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="edit_vehicle_type"
                  value={
                    selectedTransportType === "car"
                      ? "2. Car Type *"
                      : selectedTransportType === "bus"
                      ? "2. Bus Type *"
                      : "2. Type *"
                  }
                  className="text-xs font-semibold text-gray-700"
                />
              </div>
              <Select
                id="edit_vehicle_type"
                disabled={!selectedTransportType}
                value={watch("vehicle_type") || ""}
                {...register("vehicle_type", {
                  required: "Vehicle Type is required",
                })}
                onChange={(e) => {
                  setValue("vehicle_type", e.target.value, { shouldValidate: true });
                }}
                color={errors.vehicle_type ? "failure" : undefined}
                helperText={errors.vehicle_type?.message}
              >
                <option value="">
                  {!selectedTransportType
                    ? "Select Transport Type first"
                    : selectedTransportType === "car"
                    ? "Select Car Type"
                    : "Select Bus Type"}
                </option>
                {selectedTransportType === "car" &&
                  carTypes.map((t) => (
                    <option key={t.id || t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                {selectedTransportType === "bus" &&
                  busTypes.map((t) => (
                    <option key={t.id || t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                {watch("vehicle_type") &&
                  !(selectedTransportType === "bus" ? busTypes : carTypes).some(
                    (t) => t.value?.toLowerCase() === watch("vehicle_type")?.toLowerCase()
                  ) && (
                    <option value={watch("vehicle_type")}>
                      {watch("vehicle_type")}
                    </option>
                  )}
              </Select>
            </div>

            {/* 3. Car Model or Bus Model (or Model) */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="edit_vehicle_model"
                  value={
                    selectedTransportType === "car"
                      ? "3. Car Model *"
                      : selectedTransportType === "bus"
                      ? "3. Bus Model *"
                      : "3. Model *"
                  }
                  className="text-xs font-semibold text-gray-700"
                />
              </div>
              <Select
                id="edit_vehicle_model"
                disabled={!selectedTransportType}
                value={watch("vehicle_model") || ""}
                {...register("vehicle_model", {
                  required:
                    selectedTransportType === "car"
                      ? "Car Model is required"
                      : selectedTransportType === "bus"
                      ? "Bus Model is required"
                      : "Model is required",
                })}
                onChange={(e) => {
                  setValue("vehicle_model", e.target.value, { shouldValidate: true });
                }}
                color={errors.vehicle_model ? "failure" : undefined}
                helperText={errors.vehicle_model?.message}
              >
                <option value="">
                  {!selectedTransportType
                    ? "Select Transport Type first"
                    : selectedTransportType === "car"
                    ? "Select Car Model"
                    : "Select Bus Model"}
                </option>
                {selectedTransportType === "car" &&
                  carModels.map((m) => (
                    <option key={m.id || m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                {selectedTransportType === "bus" &&
                  busModels.map((m) => (
                    <option key={m.id || m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                {watch("vehicle_model") &&
                  !(selectedTransportType === "bus" ? busModels : carModels).some(
                    (m) => m.value?.toLowerCase() === watch("vehicle_model")?.toLowerCase()
                  ) && (
                    <option value={watch("vehicle_model")}>
                      {watch("vehicle_model")}
                    </option>
                  )}
              </Select>
            </div>

            {/* 4. Fuel Type */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="edit_fuel_type"
                  value="4. Fuel Type *"
                  className="text-xs font-semibold text-gray-700"
                />
              </div>
              <Select
                id="edit_fuel_type"
                value={watch("fuel_type") || ""}
                {...register("fuel_type", {
                  required: "Fuel Type is required",
                })}
                onChange={(e) => {
                  setValue("fuel_type", e.target.value, { shouldValidate: true });
                }}
                color={errors.fuel_type ? "failure" : undefined}
                helperText={errors.fuel_type?.message}
              >
                <option value="">Select Fuel Type</option>
                {fuelTypes.map((f) => (
                  <option key={f.id || f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
                {watch("fuel_type") &&
                  !fuelTypes.some(
                    (f) => f.value?.toLowerCase() === watch("fuel_type")?.toLowerCase()
                  ) && (
                    <option value={watch("fuel_type")}>
                      {watch("fuel_type")}
                    </option>
                  )}
              </Select>
            </div>

            {/* Dynamic Dropdowns for any extra short_name categories in DB (e.g. Sneha) */}
            {dynamicCategoryGroups.map((group, idx) => (
              <div key={group.key}>
                <div className="mb-1.5 block">
                  <Label
                    htmlFor={`dynamic_${group.key}`}
                    value={`${5 + idx}. ${group.label}`}
                    className="text-xs font-semibold text-gray-700"
                  />
                </div>
                <Select
                  id={`dynamic_${group.key}`}
                  value={dynamicValues[group.key] || ""}
                  onChange={(e) =>
                    setDynamicValues((prev) => ({
                      ...prev,
                      [group.key]: e.target.value,
                    }))
                  }
                >
                  <option value="">Select {group.label}</option>
                  {group.options.map((opt) => (
                    <option key={opt.id} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </div>
            ))}

            {/* Vehicle Number */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="edit_vehicle_no"
                  value="Vehicle Number *"
                  className="text-xs font-semibold text-gray-700"
                />
              </div>
              <TextInput
                id="edit_vehicle_no"
                type="text"
                placeholder="e.g. WB-01-AB-1234"
                className="uppercase"
                {...register("vehicle_no", {
                  required: "Vehicle Number is required",
                  validate: validateVehicleNumber,
                })}
                color={errors.vehicle_no ? "failure" : undefined}
                helperText={errors.vehicle_no?.message}
              />
            </div>

            {/* 6. Number of Seats */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="edit_no_of_seat"
                  value="Number of Seats *"
                  className="text-xs font-semibold text-gray-700"
                />
              </div>
              <TextInput
                id="edit_no_of_seat"
                type="number"
                min="1"
                placeholder="e.g. 5 or 40"
                {...register("no_of_seat", {
                  required: "Number of Seats is required",
                  min: { value: 1, message: "Seats must be at least 1" },
                })}
                color={errors.no_of_seat ? "failure" : undefined}
                helperText={errors.no_of_seat?.message}
              />
            </div>

            {/* 7. Status */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="edit_status"
                  value="Status *"
                  className="text-xs font-semibold text-gray-700"
                />
              </div>
              <Select
                id="edit_status"
                value={watch("status") || "1"}
                {...register("status", {
                  required: "Status is required",
                })}
                onChange={(e) => {
                  setValue("status", e.target.value, { shouldValidate: true });
                }}
                color={errors.status ? "failure" : undefined}
                helperText={errors.status?.message}
              >
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </Select>
            </div>
          </div>
        </Modal.Body>

        <Modal.Footer className="flex justify-end gap-3 border-t border-gray-100 py-3.5 px-6">
          <Button
            color="gray"
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="border border-gray-300 font-medium"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={submitting}
            className="bg-[#bf0300] hover:bg-[#a01618] text-white font-medium focus:ring-4 focus:ring-red-200"
          >
            {submitting ? "Saving..." : "Save Changes"}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default EditVehicleModal;
