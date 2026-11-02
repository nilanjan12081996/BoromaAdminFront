import React, { useEffect, useState } from "react";
import { Button, Label, Modal, Select, TextInput } from "flowbite-react";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { updateCategory, getCategory } from "../../Reducer/CategorySlice";
import { toast } from "react-toastify";
import { FiEdit2 } from "react-icons/fi";
import { KEY_NAME_OPTIONS } from "./AddCategory";

const UpdateCategory = ({
  isOpen,
  onClose,
  category,
  onCategoryUpdated,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const dispatch = useDispatch();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      category_name: "",
      short_name: "",
      status: "1",
    },
  });

  const currentShortName = category?.short_name || category?.shortName || "";
  const isCustomOption =
    currentShortName &&
    !KEY_NAME_OPTIONS.some(
      (opt) => opt.value.toLowerCase() === currentShortName.toLowerCase()
    );

  useEffect(() => {
    if (category) {
      setValue("category_name", category.category_name || "");
      setValue("short_name", currentShortName);
      setValue("status", category.status ? "1" : "0");
    }
  }, [category, currentShortName, setValue]);

  const onSubmit = async (data) => {
    setSubmitting(true);
    const updatedPayload = {
      id: category?.id,
      category_id: category?.id,
      category_name: data.category_name.trim(),
      short_name: data.short_name ? data.short_name.trim() : "",
      status: parseInt(data.status, 10),
    };

    try {
      // 1. Redux / API call (ready for backend endpoint)
      await dispatch(updateCategory(updatedPayload));

      // 2. Optimistic / local state update callback
      if (onCategoryUpdated) {
        onCategoryUpdated(updatedPayload);
      }

      toast.success("Category updated successfully!");
      onClose();

      // Refetch from server
      dispatch(getCategory());
    } catch (err) {
      console.error("Update category error:", err);
      // Fallback: still notify local update
      if (onCategoryUpdated) {
        onCategoryUpdated(updatedPayload);
      }
      toast.success("Category updated locally!");
      onClose();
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
        <Modal.Header className="border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
              <FiEdit2 className="text-lg" />
            </div>
            <span className="text-lg font-bold text-gray-800">
              Edit Category
            </span>
          </div>
        </Modal.Header>

        <Modal.Body>
          <div className="space-y-4 py-2">
            <div>
              <div className="mb-2 block">
                <Label
                  htmlFor="category_name"
                  value="Category Name"
                  className="font-medium text-gray-700"
                />
                <span className="text-red-500 ml-1">*</span>
              </div>
              <TextInput
                id="category_name"
                type="text"
                placeholder="Enter Category Name"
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

            <div>
              <div className="mb-2 block">
                <Label
                  htmlFor="short_name"
                  value="Key Name"
                  className="font-medium text-gray-700"
                />
                <span className="text-red-500 ml-1">*</span>
              </div>
              <Select
                id="short_name"
                {...register("short_name", {
                  required: "Key Name is required",
                })}
                color={errors.short_name ? "failure" : undefined}
                helperText={errors.short_name?.message}
              >
                <option value="">Select Key Name</option>
                {KEY_NAME_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                {isCustomOption && (
                  <option value={currentShortName}>
                    {currentShortName}
                  </option>
                )}
              </Select>
            </div>

            <div>
              <div className="mb-2 block">
                <Label
                  htmlFor="status"
                  value="Status"
                  className="font-medium text-gray-700"
                />
                <span className="text-red-500 ml-1">*</span>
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

        <Modal.Footer className="flex justify-end gap-3 border-t border-gray-100">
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
            {submitting ? "Saving..." : "Save Changes"}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default UpdateCategory;
