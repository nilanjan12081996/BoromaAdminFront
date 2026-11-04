import React, { useState } from "react";
import { Button, Label, Modal, Select, TextInput } from "flowbite-react";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import { useDispatch } from "react-redux";
import { CgAdd } from "react-icons/cg";
import {
  HiOutlineUser,
  HiOutlinePhone,
  HiOutlineMail,
} from "react-icons/hi";
import { createDriver } from "../../Reducer/DriverSlice";

const AddDriverModal = ({ isOpen, onClose, onDriverAdded }) => {
  const dispatch = useDispatch();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      driver_name: "",
      driver_phone: "",
      driver_email: "",
      status: "1",
    },
  });

  const onSubmit = async (data) => {
    setSubmitting(true);

    const payload = {
      driver_name: data.driver_name.trim(),
      driver_phone: data.driver_phone.trim(),
      driver_email: data.driver_email ? data.driver_email.trim() : null,
      status: Number(data.status),
    };

    try {
      const res = await dispatch(createDriver(payload));

      if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
        const createdData = res?.payload?.data || payload;
        toast.success(`Driver "${payload.driver_name}" added successfully!`);

        if (onDriverAdded) {
          onDriverAdded(createdData);
        }
        reset();
        onClose();
      } else {
        const errMsg =
          res?.payload?.message || "Failed to add driver. Please check your inputs.";
        toast.error(errMsg);
      }
    } catch (err) {
      console.error("Add driver error:", err);
      toast.error("Failed to add driver. Please try again.");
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
                Add New Driver
              </span>
              <p className="text-xs text-gray-400 font-normal">
                Register driver profile, contact number, and fleet status
              </p>
            </div>
          </div>
        </Modal.Header>

        {/* Vertically stacked fields (tolai tolai thakbe) */}
        <Modal.Body className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* 1. Driver Full Name */}
          <div>
            <div className="mb-1.5 block">
              <Label
                htmlFor="driver_name"
                value="Driver Full Name *"
                className="text-xs font-semibold text-gray-700"
              />
            </div>
            <TextInput
              id="driver_name"
              icon={HiOutlineUser}
              placeholder="e.g. Rahul Sharma"
              {...register("driver_name", {
                required: "Driver full name is required",
                minLength: {
                  value: 2,
                  message: "Name must be at least 2 characters",
                },
              })}
              color={errors.driver_name ? "failure" : undefined}
              helperText={errors.driver_name?.message}
            />
          </div>

          {/* 2. Phone Number */}
          <div>
            <div className="mb-1.5 block">
              <Label
                htmlFor="driver_phone"
                value="Phone Number (10 digits) *"
                className="text-xs font-semibold text-gray-700"
              />
            </div>
            <TextInput
              id="driver_phone"
              icon={HiOutlinePhone}
              type="tel"
              placeholder="e.g. 9830123456"
              maxLength={10}
              {...register("driver_phone", {
                required: "Phone number is required",
                pattern: {
                  value: /^[6-9]\d{9}$/,
                  message: "Enter a valid 10-digit Indian phone number",
                },
              })}
              color={errors.driver_phone ? "failure" : undefined}
              helperText={errors.driver_phone?.message}
            />
          </div>

          {/* 3. Email Address */}
          <div>
            <div className="mb-1.5 block">
              <Label
                htmlFor="driver_email"
                value="Email Address (Optional)"
                className="text-xs font-semibold text-gray-700"
              />
            </div>
            <TextInput
              id="driver_email"
              icon={HiOutlineMail}
              type="email"
              placeholder="e.g. driver@baromatransport.com"
              {...register("driver_email", {
                pattern: {
                  value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                  message: "Enter a valid email address",
                },
              })}
              color={errors.driver_email ? "failure" : undefined}
              helperText={errors.driver_email?.message}
            />
          </div>

          {/* 4. Status */}
          <div>
            <div className="mb-1.5 block">
              <Label
                htmlFor="status"
                value="Driver Status *"
                className="text-xs font-semibold text-gray-700"
              />
            </div>
            <Select id="status" {...register("status")}>
              <option value="1">Active</option>
              <option value="0">Inactive / Pending</option>
            </Select>
          </div>
        </Modal.Body>

        <Modal.Footer className="border-t border-gray-100 py-3.5 px-6 flex justify-end gap-3">
          <Button
            color="gray"
            onClick={handleModalClose}
            disabled={submitting}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={submitting}
            className="bg-[#bf0300] hover:bg-[#a01618] text-white font-semibold cursor-pointer"
          >
            {submitting ? "Saving Driver..." : "Save Driver"}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default AddDriverModal;
