import React, { useEffect, useState } from "react";
import { Button, Label, Modal, Select, TextInput } from "flowbite-react";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import { BiSolidMessageSquareEdit } from "react-icons/bi";
import {
  HiOutlineUser,
  HiOutlinePhone,
  HiOutlineIdentification,
  HiOutlineCreditCard,
} from "react-icons/hi";

const EditDriverModal = ({ isOpen, onClose, driver, onDriverUpdated }) => {
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: "",
      phone_number: "",
      driving_licence_number: "",
      adhaar_card_number: "",
      status: "1",
    },
  });

  useEffect(() => {
    if (driver) {
      reset({
        name: driver.name || "",
        phone_number: driver.phone_number || "",
        driving_licence_number: driver.driving_licence_number || "",
        adhaar_card_number: driver.adhaar_card_number || "",
        status: String(driver.status ?? 1),
      });
    }
  }, [driver, reset]);

  const onSubmit = async (data) => {
    if (!driver?.id) return;
    setSubmitting(true);

    const updatedData = {
      ...driver,
      name: data.name.trim(),
      phone_number: data.phone_number.trim(),
      driving_licence_number: data.driving_licence_number.trim().toUpperCase(),
      adhaar_card_number: data.adhaar_card_number.trim(),
      status: parseInt(data.status, 10),
    };

    try {
      if (onDriverUpdated) {
        onDriverUpdated(updatedData);
      }
      toast.success(`Driver "${updatedData.name}" updated successfully!`);
      onClose();
    } catch (err) {
      console.error("Update driver error:", err);
      toast.error("Failed to update driver.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal show={isOpen} size="md" onClose={onClose}>
      <form onSubmit={handleSubmit(onSubmit)}>
        <Modal.Header className="border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center text-[#536EFF]">
              <BiSolidMessageSquareEdit className="text-xl" />
            </div>
            <div>
              <span className="text-lg font-bold text-gray-800">
                Edit Driver Details
              </span>
              <p className="text-xs text-gray-400 font-normal">
                Update driver credentials and verification numbers
              </p>
            </div>
          </div>
        </Modal.Header>

        <Modal.Body>
          <div className="space-y-4 py-2">
            {/* Driver Name */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="edit_driver_name"
                  value="Driver Full Name *"
                  className="font-medium text-gray-700"
                />
              </div>
              <TextInput
                id="edit_driver_name"
                icon={HiOutlineUser}
                placeholder="Driver full name"
                {...register("name", {
                  required: "Driver full name is required",
                  minLength: {
                    value: 2,
                    message: "Name must be at least 2 characters",
                  },
                })}
                color={errors.name ? "failure" : "gray"}
                helperText={errors.name && errors.name.message}
              />
            </div>

            {/* Phone Number */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="edit_phone_number"
                  value="Phone Number *"
                  className="font-medium text-gray-700"
                />
              </div>
              <TextInput
                id="edit_phone_number"
                icon={HiOutlinePhone}
                type="tel"
                placeholder="Phone number"
                {...register("phone_number", {
                  required: "Phone number is required",
                  pattern: {
                    value: /^[0-9+ -]{8,15}$/,
                    message: "Please enter a valid phone number",
                  },
                })}
                color={errors.phone_number ? "failure" : "gray"}
                helperText={errors.phone_number && errors.phone_number.message}
              />
            </div>

            {/* Driving Licence Number */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="edit_driving_licence_number"
                  value="Driving Licence Number *"
                  className="font-medium text-gray-700"
                />
              </div>
              <TextInput
                id="edit_driving_licence_number"
                icon={HiOutlineIdentification}
                placeholder="Driving licence number"
                className="uppercase"
                {...register("driving_licence_number", {
                  required: "Driving licence number is required",
                  minLength: {
                    value: 5,
                    message: "DL number must be at least 5 characters",
                  },
                })}
                color={errors.driving_licence_number ? "failure" : "gray"}
                helperText={
                  errors.driving_licence_number &&
                  errors.driving_licence_number.message
                }
              />
            </div>

            {/* Aadhaar Card Number */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="edit_adhaar_card_number"
                  value="Aadhaar Card Number *"
                  className="font-medium text-gray-700"
                />
              </div>
              <TextInput
                id="edit_adhaar_card_number"
                icon={HiOutlineCreditCard}
                placeholder="Aadhaar card number"
                {...register("adhaar_card_number", {
                  required: "Aadhaar card number is required",
                  minLength: {
                    value: 8,
                    message: "Please enter a valid Aadhaar card number",
                  },
                })}
                color={errors.adhaar_card_number ? "failure" : "gray"}
                helperText={
                  errors.adhaar_card_number &&
                  errors.adhaar_card_number.message
                }
              />
            </div>

            {/* Status */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="edit_status"
                  value="Status"
                  className="font-medium text-gray-700"
                />
              </div>
              <Select id="edit_status" {...register("status")}>
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </Select>
            </div>
          </div>
        </Modal.Body>

        <Modal.Footer className="border-t border-gray-100 flex justify-end gap-2">
          <Button
            color="gray"
            type="button"
            onClick={onClose}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={submitting}
            className="bg-[#536EFF] hover:bg-[#4359d6] text-white flex items-center justify-center transition-colors duration-200"
          >
            {submitting ? "Saving..." : "Save Changes"}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default EditDriverModal;

