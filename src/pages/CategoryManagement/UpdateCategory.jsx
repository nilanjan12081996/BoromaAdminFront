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
      (opt) => opt.toLowerCase() === currentShortName.toLowerCase()
    );

  // Pre-fill form when category is opened
  useEffect(() => {
    if (category) {
      setValue("category_name", category.category_name || "");
      setValue("short_name", currentShortName);
      setValue("status", category.status === 1 || category.status === "1" ? "1" : "0");
    }
  }, [category, currentShortName, setValue]);

  const onSubmit = async (data) => {
    setSubmitting(true);
    const updatedPayload = {
      id: category?.id,
      category_id: category?.id,
      category_name: data.category_name.trim(),
      short_name: data.short_name.trim(),
      status: parseInt(data.status, 10),
    };

    try {
      const res = await dispatch(updateCategory(updatedPayload)).unwrap();

      toast.success("Category updated successfully!");
      if (onCategoryUpdated) {
        onCategoryUpdated(res?.data || updatedPayload);
      }
      onClose();
      dispatch(getCategory({ force: true }));
    } catch (err) {
      console.error("Update category error:", err);
      const msg =
        typeof err === "string"
          ? err
          : err?.message || "Failed to update category";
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
            <div className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
              <FiEdit2 className="text-lg" />
            </div>
            <div>
              <span className="text-lg font-bold text-gray-800">
                Edit Category
              </span>
              <p className="text-xs text-gray-400">
                Update category name, key name, or status
              </p>
            </div>
          </div>
        </Modal.Header>

        <Modal.Body className="p-6">
          <div className="space-y-4">
            {/* Category Name */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="edit_category_name"
                  value="Category Name *"
                  className="font-medium text-gray-700"
                />
              </div>
              <TextInput
                id="edit_category_name"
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

            {/* Key Name */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="edit_short_name"
                  value="Key Name *"
                  className="font-medium text-gray-700"
                />
              </div>
              <Select
                id="edit_short_name"
                {...register("short_name", {
                  required: "Key Name is required",
                })}
                color={errors.short_name ? "failure" : undefined}
                helperText={errors.short_name?.message}
              >
                <option value="">Select Key Name</option>
                {KEY_NAME_OPTIONS.map((key) => (
                  <option key={key} value={key}>
                    {key}
                  </option>
                ))}
                {isCustomOption && (
                  <option value={currentShortName}>{currentShortName}</option>
                )}
              </Select>
            </div>

            {/* Status */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="edit_status"
                  value="Status *"
                  className="font-medium text-gray-700"
                />
              </div>
              <Select
                id="edit_status"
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
            {submitting ? "Saving..." : "Save Changes"}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default UpdateCategory;
