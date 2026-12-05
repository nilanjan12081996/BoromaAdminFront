import React, { useState } from "react";
import { Button, Label, Modal, Select, TextInput } from "flowbite-react";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { addCategory, getCategory } from "../../Reducer/CategorySlice";
import { toast } from "react-toastify";
import { CgAdd } from "react-icons/cg";
import nodeApi from "../../store/nodeApi";

export const KEY_NAME_OPTIONS = [
  "transport_type",
  "car_type",
  "bus_type",
  "car_model",
  "bus_model",
  "fuel_type",
];

const AddCategory = ({ isOpen, onClose, onCategoryAdded }) => {
  const [submitting, setSubmitting] = useState(false);
  const [availableKeys, setAvailableKeys] = useState(KEY_NAME_OPTIONS);
  const [isCustomKey, setIsCustomKey] = useState(false);
  const [customKeyText, setCustomKeyText] = useState("");
  const dispatch = useDispatch();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      category_name: "",
      short_name: "",
      status: "1",
    },
  });

  // React.useEffect(() => {
  //   if (!isOpen) return;
  //   setIsCustomKey(false);
  //   setCustomKeyText("");
  //   nodeApi
  //     .get("/category/allowed-short-names")
  //     .then((res) => {
  //       if (Array.isArray(res?.data?.data)) {
  //         const merged = Array.from(new Set([...KEY_NAME_OPTIONS, ...res.data.data]));
  //         setAvailableKeys(merged);
  //       }
  //     })
  //     .catch(() => {});
  // }, [isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;

    setIsCustomKey(false);
    setCustomKeyText("");

    // Dropdown options will come only from frontend
    setAvailableKeys(KEY_NAME_OPTIONS);
  }, [isOpen]);

  const onSubmit = async (data) => {
    setSubmitting(true);
    const finalShortName = isCustomKey
      ? customKeyText.trim()
      : (data.short_name || "").trim();
    if (!finalShortName) {
      toast.error("Key Name is required");
      setSubmitting(false);
      return;
    }

    const newCategoryPayload = {
      category_name: data.category_name.trim(),
      short_name: finalShortName,
      status: parseInt(data.status, 10),
    };

    try {
      const res = await dispatch(addCategory(newCategoryPayload)).unwrap();

      toast.success("Category added successfully!");
      if (onCategoryAdded) {
        onCategoryAdded(res?.data || newCategoryPayload);
      }
      reset();
      onClose();
      dispatch(getCategory({ force: true }));
    } catch (err) {
      console.error("Add category error:", err);
      const msg =
        typeof err === "string"
          ? err
          : err?.message || "Failed to add category";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleModalClose = () => {
    reset();
    onClose();
  };

  return (
    <Modal show={isOpen} size="md" onClose={handleModalClose}>
      <form onSubmit={handleSubmit(onSubmit)}>
        <Modal.Header className="border-b border-gray-100 py-3.5 px-6">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-red-50 flex items-center justify-center text-[#bf0300] shrink-0">
              <CgAdd className="text-xl" />
            </div>
            <div>
              <span className="text-lg font-bold text-gray-800">
                Add New Category
              </span>
              <p className="text-xs text-gray-400">
                Create category and select appropriate key name
              </p>
            </div>
          </div>
        </Modal.Header>

        <Modal.Body className="p-6">
          <div className="space-y-4">
            {/* 1. Category Name */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="category_name"
                  value="Category Name *"
                  className="font-medium text-gray-700"
                />
              </div>
              <TextInput
                id="category_name"
                type="text"
                placeholder="e.g. Bus, Sedan, SUV, Swift, Diesel"
                {...register("category_name", {
                  required: "Category Name is required",
                  minLength: {
                    value: 2,
                    message: "Category Name must be at least 2 characters",
                  },
                })}
                color={errors.category_name ? "failure" : undefined}
                helperText={errors.category_name?.message}
              />
            </div>

            {/* 2. Key Name */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <Label
                  htmlFor="short_name"
                  value="Key Name *"
                  className="font-medium text-gray-700"
                />
                {/* <button
                  type="button"
                  onClick={() => {
                    setIsCustomKey(!isCustomKey);
                    if (!isCustomKey) {
                      setValue("short_name", "");
                    }
                  }}
                  className="text-xs text-blue-600 hover:underline cursor-pointer font-medium"
                >
                  {isCustomKey ? "← Select from list" : "+ Enter new key name"}
                </button> */}
              </div>
              {isCustomKey ? (
                <TextInput
                  id="custom_short_name"
                  type="text"
                  placeholder="e.g. Sneha, Transmission, Permit_Type"
                  value={customKeyText}
                  onChange={(e) => setCustomKeyText(e.target.value)}
                  required
                />
              ) : (
                <Select
                  id="short_name"
                  {...register("short_name", {
                    required: !isCustomKey ? "Key Name is required" : false,
                  })}
                  color={errors.short_name ? "failure" : undefined}
                  helperText={errors.short_name?.message}
                >
                  <option value="">Select Key Name</option>
                  {availableKeys.map((key) => (
                    <option key={key} value={key}>
                      {key}
                    </option>
                  ))}
                </Select>
              )}
            </div>

            {/* 3. Status */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="status"
                  value="Status *"
                  className="font-medium text-gray-700"
                />
              </div>
              <Select
                id="status"
                {...register("status", {
                  required: "Status is required",
                })}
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
            onClick={handleModalClose}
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
            {submitting ? "Adding..." : "Add Category"}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default AddCategory;
