import { useEffect, useState } from "react";
import { Button, Label, Modal, Select, TextInput, Spinner } from "flowbite-react";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { updateCompany, getAllCompany } from "../../Reducer/CompanySlice";
import {
  createCompanyOperator,
  updateCompanyOperator,
  deleteCompanyOperator,
  getAllCompanyOperators,
} from "../../Reducer/CompanyOperatorSlice";
import { toast } from "react-toastify";
import { BiSolidMessageSquareEdit } from "react-icons/bi";
import { CgAdd } from "react-icons/cg";
import {
  HiOutlineOfficeBuilding,
  HiOutlineMail,
  HiOutlineUser,
  HiOutlinePhone,
} from "react-icons/hi";
import { MdDelete } from "react-icons/md";
import { AiOutlineExclamationCircle } from "react-icons/ai";
import {
  getStoredCompanyAdmins,
  saveStoredCompanyAdmins,
  removeOperatorFromAllCompanies,
  syncUpdatedOperatorAcrossCompanies,
  isValidEmail,
} from "./companyAdminHelpers";

const EMPTY_ADMIN = () => ({
  id: Date.now() + Math.random(),
  operator_id: null,
  admin_name: "",
  admin_email: "",
  admin_phone: "",
  is_active: null,
  is_approved: null,
});

const EditCompanyModal = ({ isOpen, onClose, company, onCompanyUpdated }) => {
  const [submitting, setSubmitting] = useState(false);
  const [loadingAdmins, setLoadingAdmins] = useState(false);
  const dispatch = useDispatch();

  // Dynamic multiple admins list
  const [admins, setAdmins] = useState([EMPTY_ADMIN()]);
  const [removedOperatorIds, setRemovedOperatorIds] = useState([]);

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

  useEffect(() => {
    let active = true;

    const loadInitialData = async () => {
      if (!company || !isOpen) return;

      reset({
        company_name: company.company_name || "",
        company_email: company.company_email || "",
        status: company.status !== undefined ? String(company.status) : "1",
      });
      setRemovedOperatorIds([]);

      // Load local/company initial admins
      let initialAdmins = [];
      const storedAdmins = company?.id ? getStoredCompanyAdmins(company.id) : [];
      if (storedAdmins.length > 0) {
        initialAdmins = storedAdmins;
      } else if (Array.isArray(company?.admins) && company.admins.length > 0) {
        initialAdmins = company.admins.map((a, idx) => ({
          id: a.operator_id || a.id || idx + 1,
          operator_id: a.operator_id || null,
          admin_name: a.admin_name || a.full_name || a.name || "",
          admin_email: (a.admin_email || a.email || "").toLowerCase(),
          admin_phone: a.admin_phone || a.mobile || a.phone || "",
        }));
      } else if (company?.admin_name || company?.admin_email || company?.admin_phone) {
        initialAdmins = [
          {
            id: 1,
            operator_id: null,
            admin_name: company.admin_name || "",
            admin_email: (company.admin_email || "").toLowerCase(),
            admin_phone: company.admin_phone || "",
          },
        ];
      }

      // Sync with live operators from /company-operator/get-all (company-wise)
      setLoadingAdmins(true);
      try {
        const opRes = await dispatch(
          getAllCompanyOperators({ company_id: company.id })
        );
        const liveList = opRes?.payload?.data;
        if (active && Array.isArray(liveList)) {
          const matchedFromBackend = liveList
            .filter((op) => {
              const opCid = op?.company_id ?? op?.companyId ?? op?.company?.id ?? null;
              return opCid !== null && Number(opCid) === Number(company.id);
            })
            .map((live) => ({
              id: live.id,
              operator_id: live.id,
              admin_name: live.full_name || "",
              admin_email: (live.email || "").toLowerCase(),
              admin_phone: live.mobile || "",
              is_active: live.is_active,
              is_approved: live.is_approved,
            }));

          const syncedInitial = initialAdmins
            .map((adm) => {
              const live = liveList.find(
                (op) =>
                  (adm.operator_id && Number(op.id) === Number(adm.operator_id)) ||
                  (adm.admin_email &&
                    op.email?.toLowerCase() === adm.admin_email.toLowerCase())
              );
              if (live) {
                return {
                  id: live.id,
                  operator_id: live.id,
                  admin_name: live.full_name || adm.admin_name || "",
                  admin_email: (live.email || adm.admin_email || "").toLowerCase(),
                  admin_phone: live.mobile || adm.admin_phone || "",
                  is_active: live.is_active,
                  is_approved: live.is_approved,
                };
              }
              if (adm.operator_id) {
                return null;
              }
              return adm;
            })
            .filter(Boolean);

          const merged = [...matchedFromBackend];
          syncedInitial.forEach((item) => {
            const exists = merged.some(
              (m) =>
                (item.operator_id && Number(m.operator_id) === Number(item.operator_id)) ||
                (item.admin_email && m.admin_email === item.admin_email)
            );
            if (!exists) merged.push(item);
          });
          initialAdmins = merged;
        }
      } catch (err) {
        console.warn("Could not sync live operators in EditCompanyModal:", err);
      } finally {
        if (active) setLoadingAdmins(false);
      }

      if (active) {
        setAdmins(initialAdmins.length > 0 ? initialAdmins : [EMPTY_ADMIN()]);
      }
    };

    loadInitialData();
    return () => {
      active = false;
    };
  }, [company, isOpen, reset, dispatch]);

  // Handler: Add another admin
  const handleAddAdmin = () => {
    setAdmins((prev) => [...prev, EMPTY_ADMIN()]);
  };

  // Handler: Remove an admin
  const handleRemoveAdmin = (adm) => {
    if (adm?.operator_id) {
      setRemovedOperatorIds((prev) =>
        prev.includes(adm.operator_id) ? prev : [...prev, adm.operator_id]
      );
    }

    if (admins.length <= 1) {
      setAdmins([EMPTY_ADMIN()]);
    } else {
      setAdmins((prev) => prev.filter((a) => a.id !== adm.id));
    }
  };

  // Handler: Update admin field
  const handleAdminChange = (id, field, value) => {
    setAdmins((prev) =>
      prev.map((a) => (a.id === id ? { ...a, [field]: value } : a))
    );
  };

  const onSubmit = async (data) => {
    if (!company?.id) return;

    // Validate entered admin rows
    const enteredAdmins = admins
      .map((a) => ({
        operator_id: a.operator_id || null,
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
      id: company.id,
      company_name: data.company_name.trim(),
      company_email: data.company_email.trim().toLowerCase(),
      status: parseInt(data.status, 10),
      admins: enteredAdmins,
      admin_name: enteredAdmins[0]?.admin_name || "",
      admin_email: enteredAdmins[0]?.admin_email || "",
      admin_phone: enteredAdmins[0]?.admin_phone || "",
    };

    try {
      const res = await dispatch(updateCompany(payload));

      if (
        res?.meta?.requestStatus === "fulfilled" ||
        res?.payload?.success ||
        res?.payload?.status === 200
      ) {
        // 1. Delete any persisted operators removed in the UI
        const activeOpIds = new Set(
          enteredAdmins.map((a) => a.operator_id).filter(Boolean)
        );
        for (const remId of removedOperatorIds) {
          if (!activeOpIds.has(remId)) {
            await dispatch(deleteCompanyOperator(remId));
            removeOperatorFromAllCompanies(remId);
          }
        }

        // 2. Create or update operators via /company-operator endpoints
        const syncedAdmins = [];
        const failedAdmins = [];

        for (const adm of enteredAdmins) {
          if (adm.operator_id) {
            const updRes = await dispatch(
              updateCompanyOperator({
                id: adm.operator_id,
                full_name: adm.admin_name,
                email: adm.admin_email,
                mobile: adm.admin_phone,
                company_id: company.id,
              })
            );
            if (updRes?.meta?.requestStatus === "fulfilled" && updRes?.payload?.data) {
              const op = updRes.payload.data;
              syncUpdatedOperatorAcrossCompanies(op);
              syncedAdmins.push({
                id: op.id,
                operator_id: op.id,
                admin_name: op.full_name || adm.admin_name,
                admin_email: op.email || adm.admin_email,
                admin_phone: op.mobile || adm.admin_phone,
              });
            } else {
              const errMsg =
                updRes?.payload?.message ||
                updRes?.payload?.error ||
                "Failed to update admin";
              failedAdmins.push({ email: adm.admin_email, message: errMsg });
              // Retain previous mapping
              syncedAdmins.push({
                id: adm.operator_id,
                operator_id: adm.operator_id,
                admin_name: adm.admin_name,
                admin_email: adm.admin_email,
                admin_phone: adm.admin_phone,
              });
            }
          } else {
            const crtRes = await dispatch(
              createCompanyOperator({
                full_name: adm.admin_name,
                email: adm.admin_email,
                mobile: adm.admin_phone,
                company_id: company.id,
              })
            );
            if (crtRes?.meta?.requestStatus === "fulfilled" && crtRes?.payload?.data) {
              const op = crtRes.payload.data;
              syncedAdmins.push({
                id: op.id,
                operator_id: op.id,
                admin_name: op.full_name || adm.admin_name,
                admin_email: op.email || adm.admin_email,
                admin_phone: op.mobile || adm.admin_phone,
              });
            } else {
              const errMsg =
                crtRes?.payload?.message ||
                crtRes?.payload?.error ||
                "Failed to create admin";
              failedAdmins.push({ email: adm.admin_email, message: errMsg });
            }
          }
        }

        // Save synced operator references to localStorage for this company
        saveStoredCompanyAdmins(company.id, syncedAdmins);

        if (failedAdmins.length === 0) {
          toast.success(
            `Company "${payload.company_name}" updated successfully!`
          );
        } else {
          toast.success(`Company "${payload.company_name}" details updated.`);
          failedAdmins.forEach((f) => {
            toast.error(`Admin (${f.email}): ${f.message}`);
          });
        }

        const updatedData = res?.payload?.data || {
          ...company,
          ...payload,
          admins: syncedAdmins,
        };
        if (onCompanyUpdated) {
          onCompanyUpdated({ ...updatedData, admins: syncedAdmins });
        }
        onClose();
        dispatch(getAllCompany({ force: true }));
        dispatch(getAllCompanyOperators());
      } else {
        const errorMsg =
          res?.payload?.message ||
          res?.payload?.error ||
          "Failed to update company. Please check inputs.";
        toast.error(errorMsg);
      }
    } catch (err) {
      console.error("Update company error:", err);
      toast.error("Failed to update company. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const isInactive =
    company && (company.status === 0 || company.status === false);

  return (
    <Modal show={isOpen} size="lg" onClose={onClose}>
      <form onSubmit={handleSubmit(onSubmit)}>
        {/* Modal Header */}
        <Modal.Header className="border-b border-gray-100 py-3 px-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center text-[#536EFF] shrink-0">
              <BiSolidMessageSquareEdit className="text-xl" />
            </div>
            <div>
              <span className="text-base sm:text-lg font-bold text-gray-800 leading-tight block">
                Edit Company
              </span>
              <p className="text-xs text-gray-400 font-normal">
                Update company registration and admin details
              </p>
            </div>
          </div>
        </Modal.Header>

        {/* Modal Body */}
        <Modal.Body className="p-5 max-h-[75vh] overflow-y-auto space-y-4">
          <div className="space-y-4">
            {isInactive && (
              <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-xs">
                <AiOutlineExclamationCircle className="text-base shrink-0 mt-0.5 text-amber-600" />
                <span>
                  <strong>Notice:</strong> This company is currently{" "}
                  <em>Inactive</em>. Backend requires the company to be Active to
                  apply updates. You can still manage Admins directly using the{" "}
                  <strong>Admins</strong> button.
                </span>
              </div>
            )}

            {/* Company Name */}
            <div>
              <div className="mb-1.5 block">
                <Label
                  htmlFor="edit_company_name"
                  value="Company Name"
                  className="font-medium text-gray-700 text-xs"
                />
                <span className="text-red-500 ml-1">*</span>
              </div>
              <div className="relative">
                <TextInput
                  id="edit_company_name"
                  type="text"
                  icon={HiOutlineOfficeBuilding}
                  placeholder="Company name"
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
                  htmlFor="edit_company_email"
                  value="Company Email"
                  className="font-medium text-gray-700 text-xs"
                />
                <span className="text-red-500 ml-1">*</span>
              </div>
              <div className="relative">
                <TextInput
                  id="edit_company_email"
                  type="email"
                  icon={HiOutlineMail}
                  placeholder="contact@company.com"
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
                <div className="flex items-center gap-2">
                  <Label
                    value="Company Admin"
                    className="text-xs font-bold uppercase tracking-wider text-gray-800 block"
                  />
                  {loadingAdmins && <Spinner size="xs" color="purple" />}
                </div>
                <p className="text-[11px] text-gray-400">
                  Update or add admin names, emails and phone numbers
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
              {admins.map((adm, idx) => {
                const hasContent = Boolean(
                  adm.operator_id ||
                  adm.admin_name ||
                  adm.admin_email ||
                  adm.admin_phone
                );
                return (
                  <div
                    key={adm.id}
                    className="p-3 bg-gray-50/70 border border-gray-200/90 rounded-xl relative transition-all hover:border-indigo-200"
                  >
                    <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-gray-200/70">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                          <HiOutlineUser className="text-[#536EFF] text-sm" />
                          <span>Admin {idx + 1}</span>
                        </span>
                      </div>

                      {/* Remove button if >1 admin or single row has data */}
                      {(admins.length > 1 || hasContent) && (
                        <button
                          type="button"
                          onClick={() => handleRemoveAdmin(adm)}
                          title={
                            adm.operator_id
                              ? "Will delete this admin on Update Company"
                              : "Remove this admin"
                          }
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
                        <div className="mb-1 block">
                          <Label
                            value="Admin Email"
                            className="text-xs font-medium text-gray-700"
                          />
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
                );
              })}
            </div>
          </div>

          {/* Status - At the very end of the modal body */}
          <div className="pt-3 border-t border-gray-100">
            <div className="mb-1.5 block">
              <Label
                htmlFor="edit_status"
                value="Status"
                className="font-medium text-gray-700 text-xs"
              />
            </div>
            <Select id="edit_status" {...register("status")}>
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
            onClick={onClose}
            disabled={submitting}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={submitting}
            className="bg-[#536EFF] hover:bg-[#3d56e0] text-white flex items-center justify-center transition-colors duration-200 cursor-pointer font-semibold"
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
                Updating...
              </span>
            ) : (
              "Update Company"
            )}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default EditCompanyModal;
