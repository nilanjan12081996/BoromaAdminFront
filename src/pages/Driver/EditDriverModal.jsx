import React, { useEffect, useState } from "react";
import { Button, Label, Modal, Select, TextInput } from "flowbite-react";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import { useDispatch } from "react-redux";
import { BiSolidMessageSquareEdit } from "react-icons/bi";
import {
  HiOutlineUser,
  HiOutlinePhone,
  HiOutlineMail,
} from "react-icons/hi";
import { updateDriver } from "../../Reducer/DriverSlice";

const EditDriverModal = ({ isOpen, onClose, driver, onDriverUpdated }) => {
  const dispatch = useDispatch();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      driver_name: "",
      driver_phone: "",
      driver_email: "",
      status: "1",
    },
  });

  useEffect(() => {
    if (driver && isOpen) {
      reset({
        driver_name: driver.driver_name || driver.name || "",
        driver_phone: driver.driver_phone || driver.phone || driver.phone_number || "",
        driver_email: driver.driver_email || driver.email || "",
        status: String(driver.status ?? 1),
      });
    }
  }, [driver, isOpen, reset]);

  const onSubmit = async (data) => {
    if (!driver?.id) return;
    setSubmitting(true);

    const payload = {
      id: driver.id,
      driver_name: data.driver_name.trim(),
      driver_phone: data.driver_phone.trim(),
      driver_email: data.driver_email ? data.driver_email.trim() : null,
      status: Number(data.status),
    };

    try {
      const res = await dispatch(updateDriver(payload));

      if (res?.meta?.requestStatus === "fulfilled" || res?.payload?.success) {
        toast.success(`Driver "${payload.driver_name}" updated successfully!`);
        if (onDriverUpdated) {
          onDriverUpdated(res?.payload?.data || payload);
        }
        onClose();
      } else {
        const errMsg =
          res?.payload?.message || "Failed to update driver. Please check your inputs.";
        toast.error(errMsg);
      }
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
        <Modal.Header className="border-b border-gray-100 py-3.5 px-6">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center text-[#536EFF] shrink-0">
              <BiSolidMessageSquareEdit className="text-xl" />
            </div>
            <div>
              <span className="text-lg font-bold text-gray-800">
                Edit Driver Details
              </span>
              <p className="text-xs text-gray-400 font-normal">
                Update driver profile, contact number, and fleet status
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
                htmlFor="edit_driver_name"
                value="Driver Full Name *"
                className="text-xs font-semibold text-gray-700"
              />
            </div>
            <TextInput
              id="edit_driver_name"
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
                htmlFor="edit_driver_phone"
                value="Phone Number (10 digits) *"
                className="text-xs font-semibold text-gray-700"
              />
            </div>
            <TextInput
              id="edit_driver_phone"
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
                htmlFor="edit_driver_email"
                value="Email Address (Optional)"
                className="text-xs font-semibold text-gray-700"
              />
            </div>
            <TextInput
              id="edit_driver_email"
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
                htmlFor="edit_status"
                value="Driver Status *"
                className="text-xs font-semibold text-gray-700"
              />
            </div>
            <Select
              id="edit_status"
              value={watch("status") || "1"}
              onChange={(e) => setValue("status", e.target.value)}
            >
              <option value="1">Active</option>
              <option value="0">Inactive / Pending</option>
            </Select>
          </div>
        </Modal.Body>

        <Modal.Footer className="border-t border-gray-100 py-3.5 px-6 flex justify-end gap-3">
          <Button
            color="gray"
            onClick={onClose}
            disabled={submitting}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={submitting}
            className="bg-[#536EFF] hover:bg-[#4359d9] text-white font-semibold cursor-pointer"
          >
            {submitting ? "Saving Changes..." : "Save Changes"}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default EditDriverModal;
