import { useState } from "react";
import { Button, Label, Modal, Select, TextInput } from "flowbite-react";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { createCompany, getAllCompany } from "../../Reducer/CompanySlice";
import {
  createCompanyOperator,
  getAllCompanyOperators,
} from "../../Reducer/CompanyOperatorSlice";
import { toast } from "react-toastify";
import { CgAdd } from "react-icons/cg";
import {
  HiOutlineOfficeBuilding,
  HiOutlineMail,
  HiOutlineUser,
  HiOutlinePhone,
} from "react-icons/hi";
import { MdDelete } from "react-icons/md";
import { isValidEmail, saveStoredCompanyAdmins } from "./companyAdminHelpers";

const EMPTY_ADMIN = () => ({
  id: Date.now() + Math.random(),
  admin_name: "",
  admin_email: "",
  admin_phone: "",
});

const AddCompanyModal = ({ isOpen, onClose, onCompanyAdded }) => {
  const [submitting, setSubmitting] = useState(false);
  const dispatch = useDispatch();

  // Dynamic multiple admins list (Admin Name, Email & Phone)
  const [admins, setAdmins] = useState([
    { id: 1, admin_name: "", admin_email: "", admin_phone: "" },
  ]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      company_name: "",
      company_email: "",
      status: "1",
    },
  });

  // Handler: Add another admin
  const handleAddAdmin = () => {
    setAdmins((prev) => [...prev, EMPTY_ADMIN()]);
  };

  // Handler: Remove an admin
  const handleRemoveAdmin = (id) => {
    if (admins.length <= 1) {
      setAdmins([EMPTY_ADMIN()]);
    } else {
      setAdmins((prev) => prev.filter((a) => a.id !== id));
    }
  };

  // Handler: Update admin field
  const handleAdminChange = (id, field, value) => {
    setAdmins((prev) =>
      prev.map((a) => (a.id === id ? { ...a, [field]: value } : a))
    );
  };

  const onSubmit = async (data) => {
    // Validate admins if any field in an admin row is entered
    const enteredAdmins = admins
      .map((a) => ({
        admin_name: a.admin_name?.trim() || "",
        admin_email: a.admin_email?.trim().toLowerCase() || "",
        admin_phone: a.admin_phone?.trim() || "",
      }))
      .filter((a) => a.admin_name || a.admin_email || a.admin_phone);

    const seenEmails = new Set();
    for (let i = 0; i < enteredAdmins.length; i++) {
      const adm = enteredAdmins[i];
      const label = `Admin ${i + 1}`;
      if (!adm.admin_name) {
        toast.error(`Please enter name for ${label}`);
        return;
      }
      if (!adm.admin_email) {
        toast.error(`Please enter email for ${label}`);
        return;
      }
      if (!isValidEmail(adm.admin_email)) {
        toast.error(`Please enter a valid email address for ${label}`);
        return;
      }
      if (seenEmails.has(adm.admin_email)) {
        toast.error(`Duplicate admin email "${adm.admin_email}" in form`);
        return;
      }
      seenEmails.add(adm.admin_email);

      if (!adm.admin_phone) {
        toast.error(`Please enter phone number for ${label}`);
        return;
      }
    }

    setSubmitting(true);
    const payload = {
      company_name: data.company_name.trim(),
      company_email: data.company_email.trim().toLowerCase(),
      status: parseInt(data.status, 10),
      admins: enteredAdmins,
      admin_name: enteredAdmins[0]?.admin_name || "",
      admin_email: enteredAdmins[0]?.admin_email || "",
      admin_phone: enteredAdmins[0]?.admin_phone || "",
    };

    try {
      const res = await dispatch(createCompany(payload));

      if (
        res?.meta?.requestStatus === "fulfilled" ||
        res?.payload?.success ||
        res?.payload?.status === 201
      ) {
        const createdData = res?.payload?.data || payload;
        const newCompanyId = createdData?.id || Date.now();

        // Register each entered company admin via /company-operator/create
        const savedOperators = [];
        const failedAdmins = [];

        for (const adm of enteredAdmins) {
          const opRes = await dispatch(
            createCompanyOperator({
              full_name: adm.admin_name,
              email: adm.admin_email,
              mobile: adm.admin_phone,
              ...(createdData?.id ? { company_id: createdData.id } : {}),
            })
          );

          if (
            opRes?.meta?.requestStatus === "fulfilled" &&
            opRes?.payload?.data
          ) {
            const op = opRes.payload.data;
            savedOperators.push({
              id: op.id,
              operator_id: op.id,
              admin_name: op.full_name || adm.admin_name,
              admin_email: op.email || adm.admin_email,
              admin_phone: op.mobile || adm.admin_phone,
            });
          } else {
            const errMsg =
              opRes?.payload?.message ||
              opRes?.payload?.error ||
              "Failed to create company admin";
            failedAdmins.push({ email: adm.admin_email, message: errMsg });
          }
        }

        // Persist linked operator IDs/details for this company
        if (savedOperators.length > 0) {
          saveStoredCompanyAdmins(newCompanyId, savedOperators);
        }

        if (enteredAdmins.length === 0) {
          toast.success(
            `Company "${payload.company_name}" created successfully!`
          );
        } else if (failedAdmins.length === 0) {
          toast.success(
            `Company "${payload.company_name}" & ${savedOperators.length} admin(s) created! Login credentials emailed.`
          );
        } else {
          toast.success(
            `Company "${payload.company_name}" created (${savedOperators.length}/${enteredAdmins.length} admin(s) registered).`
          );
          failedAdmins.forEach((f) => {
            toast.error(`Admin (${f.email}): ${f.message}`);
          });
        }

        if (onCompanyAdded) {
          onCompanyAdded({
            ...createdData,
            admins: savedOperators,
            admin_name: savedOperators[0]?.admin_name || "",
            admin_email: savedOperators[0]?.admin_email || "",
            admin_phone: savedOperators[0]?.admin_phone || "",
          });
        }
        handleModalClose();
        dispatch(getAllCompany({ force: true }));
        if (savedOperators.length > 0) {
          dispatch(getAllCompanyOperators());
        }
      } else {
        const errorMsg =
          res?.payload?.message ||
          res?.payload?.error ||
          "Failed to create company. Please check input values.";
        toast.error(errorMsg);
      }
    } catch (err) {
      console.error("Create company error:", err);
      toast.error("Failed to create company. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleModalClose = () => {
    reset();
    setAdmins([{ id: 1, admin_name: "", admin_email: "", admin_phone: "" }]);
    onClose();
  };

  return (
    <Modal show={isOpen} size="lg" onClose={handleModalClose}>
      <form onSubmit={handleSubmit(onSubmit)}>
        {/* Modal Header */}
        <Modal.Header className="border-b border-gray-100 py-3 px-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-red-50 flex items-center justify-center text-[#bf0300] shrink-0">
              <CgAdd className="text-xl" />
            </div>
            <div>
              <span className="text-base sm:text-lg font-bold text-gray-800 leading-tight block">
                Add New Company
              </span>
              <p className="text-xs text-gray-400 font-normal">
                Enter company registration details and admin contacts
              </p>
            </div>
          </div>
        </Modal.Header>

        {/* Modal Body with scroll protection */}
        <Modal.Body className="p-5 max-h-[75vh] overflow-y-auto space-y-4">
          {/* Company Details Section */}
          <div className="space-y-4">
            {/* Company Name */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="company_name"
                  value="Company Name"
                  className="font-medium text-gray-700 text-xs"
                />
                <span className="text-red-500 ml-1">*</span>
              </div>
              <div className="relative">
                <TextInput
                  id="company_name"
                  type="text"
                  icon={HiOutlineOfficeBuilding}
                  placeholder="e.g. Boroma Transport Logistics Ltd."
                  {...register("company_name", {
                    required: "Company name is required",
                    minLength: {
                      value: 3,
                      message: "Company name must be at least 3 characters",
                    },
                  })}
                  color={errors.company_name ? "failure" : "gray"}
                />
              </div>
              {errors.company_name && (
                <p className="text-red-500 text-xs mt-1">
                  {errors.company_name.message}
                </p>
              )}
            </div>

            {/* Company Email */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="company_email"
                  value="Company Email"
                  className="font-medium text-gray-700 text-xs"
                />
                <span className="text-red-500 ml-1">*</span>
              </div>
              <div className="relative">
                <TextInput
                  id="company_email"
                  type="email"
                  icon={HiOutlineMail}
                  placeholder="e.g. contact@boromatransport.com"
                  {...register("company_email", {
                    required: "Company email is required",
                    pattern: {
                      value:
                        /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
                      message: "Please enter a valid email address",
                    },
                  })}
                  color={errors.company_email ? "failure" : "gray"}
                />
              </div>
              {errors.company_email && (
                <p className="text-red-500 text-xs mt-1">
                  {errors.company_email.message}
                </p>
              )}
            </div>
          </div>

          {/* ======================================================== */}
          {/* Company Admin (Multiple / Dynamic Add & Remove)          */}
          {/* ======================================================== */}
          <div className="pt-3 border-t border-gray-100">
            <div className="flex items-center justify-between mb-3">
              <div>
                <Label
                  value="Company Admin"
                  className="text-xs font-bold uppercase tracking-wider text-gray-800 block"
                />
                <p className="text-[11px] text-gray-400">
                  Add admin names, emails and phone numbers
                </p>
              </div>

              {/* Add More Admin Button */}
              <button
                type="button"
                onClick={handleAddAdmin}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-[#536EFF] bg-indigo-50 hover:bg-[#536EFF] hover:text-white border border-indigo-100 transition-colors cursor-pointer shadow-2xs shrink-0"
              >
                <CgAdd className="text-base" />
                <span>Add More Admin</span>
              </button>
            </div>

            {/* Dynamic Admin Rows */}
            <div className="space-y-3">
              {admins.map((adm, idx) => (
                <div
                  key={adm.id}
                  className="p-3 bg-gray-50/70 border border-gray-200/90 rounded-xl relative transition-all hover:border-indigo-200"
                >
                  <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-gray-200/70">
                    <span className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                      <HiOutlineUser className="text-[#536EFF] text-sm" />
                      <span>Admin {idx + 1}</span>
                    </span>

                    {/* Remove button if more than 1 admin */}
                    {admins.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveAdmin(adm.id)}
                        title="Remove this admin"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:text-red-800 hover:bg-red-50 px-2 py-0.5 rounded transition cursor-pointer"
                      >
                        <MdDelete className="text-sm" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Admin Name */}
                    <div>
                      <div className="mb-1 block">
                        <Label
                          value="Admin Name"
                          className="text-xs font-medium text-gray-700"
                        />
                      </div>
                      <TextInput
                        type="text"
                        icon={HiOutlineUser}
                        sizing="sm"
                        placeholder="e.g. Rahul Sharma"
                        value={adm.admin_name}
                        onChange={(e) =>
                          handleAdminChange(adm.id, "admin_name", e.target.value)
                        }
                      />
                    </div>

                    {/* Admin Phone */}
                    <div>
                      <div className="mb-1 block">
                        <Label
                          value="Admin Phone Number"
                          className="text-xs font-medium text-gray-700"
                        />
                      </div>
                      <TextInput
                        type="tel"
                        icon={HiOutlinePhone}
                        sizing="sm"
                        placeholder="e.g. 9830123456"
                        maxLength={15}
                        value={adm.admin_phone}
                        onChange={(e) =>
                          handleAdminChange(adm.id, "admin_phone", e.target.value)
                        }
                      />
                    </div>

                    {/* Admin Email */}
                    <div className="sm:col-span-2">
                      <div className="mb-1 flex items-center justify-between">
                        <Label
                          value="Admin Email"
                          className="text-xs font-medium text-gray-700"
                        />
                        {idx === 0 && (
                          <span className="text-[10px] text-gray-400">
                            Login credentials will be sent to this email
                          </span>
                        )}
                      </div>
                      <TextInput
                        type="email"
                        icon={HiOutlineMail}
                        sizing="sm"
                        placeholder="e.g. rahul@boromatransport.com"
                        value={adm.admin_email}
                        onChange={(e) =>
                          handleAdminChange(adm.id, "admin_email", e.target.value)
                        }
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Status - At the very end of the modal body */}
          <div className="pt-3 border-t border-gray-100">
            <div className="mb-1.5 block">
              <Label
                htmlFor="status"
                value="Status"
                className="font-medium text-gray-700 text-xs"
              />
            </div>
            <Select id="status" {...register("status")}>
              <option value="1">Active</option>
              <option value="0">Inactive</option>
            </Select>
          </div>
        </Modal.Body>

        {/* Modal Footer */}
        <Modal.Footer className="border-t border-gray-100 py-3 px-5 flex justify-end gap-2 bg-gray-50/50">
          <Button
            type="button"
            color="gray"
            size="sm"
            onClick={handleModalClose}
            disabled={submitting}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={submitting}
            className="bg-[#bf0300] hover:bg-[#a01618] text-white flex items-center justify-center transition-colors duration-200 cursor-pointer font-semibold"
          >
            {submitting ? (
              <span className="flex items-center gap-2">
                <svg
                  className="animate-spin h-4 w-4 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v8H4z"
                  />
                </svg>
                Saving...
              </span>
            ) : (
              "Save Company"
            )}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default AddCompanyModal;
