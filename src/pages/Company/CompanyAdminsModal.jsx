import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Label, Modal, Spinner, TextInput } from "flowbite-react";
import { useDispatch } from "react-redux";
import { toast } from "react-toastify";
import {
  createCompanyOperator,
  getAllCompanyOperators,
  getCompanyOperatorById,
  updateCompanyOperator,
  toggleCompanyOperatorStatus,
  deleteCompanyOperator,
} from "../../Reducer/CompanyOperatorSlice";
import { getCompanyById } from "../../Reducer/CompanySlice";
import {
  getStoredCompanyAdmins,
  linkOperatorToCompany,
  unlinkOperatorFromCompany,
  removeOperatorFromAllCompanies,
  syncUpdatedOperatorAcrossCompanies,
  getLinkedCompaniesForOperator,
  isValidEmail,
} from "./companyAdminHelpers";
import { MdAdminPanelSettings, MdDelete } from "react-icons/md";
import { BiSolidMessageSquareEdit } from "react-icons/bi";
import { CgAdd } from "react-icons/cg";
import {
  HiOutlineOfficeBuilding,
  HiOutlineMail,
  HiOutlineUser,
  HiOutlinePhone,
  HiOutlineKey,
  HiOutlineUsers,
  HiOutlineX,
} from "react-icons/hi";

const CompanyAdminsModal = ({
  isOpen,
  onClose,
  company = null,
  companies = [],
  onAdminsUpdated,
}) => {
  const dispatch = useDispatch();
  const isCompanyScoped = Boolean(company?.id);

  // Server data states
  const [operators, setOperators] = useState([]);
  const [companyDetail, setCompanyDetail] = useState(null);
  const [fetchOk, setFetchOk] = useState(false);
  const [loadingList, setLoadingList] = useState(false);

  // Inline Add / Edit form state
  const [isAddingAdmin, setIsAddingAdmin] = useState(false);
  const [editingOperator, setEditingOperator] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    mobile: "",
    password: "",
  });
  const [submittingForm, setSubmittingForm] = useState(false);

  // Per-row action states
  const [togglingStatusId, setTogglingStatusId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // Tick to refresh localStorage memos
  const [localSyncTick, setLocalSyncTick] = useState(0);

  const extractOperatorList = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.data?.operators)) return payload.data.operators;
    if (Array.isArray(payload?.data?.rows)) return payload.data.rows;
    if (Array.isArray(payload?.operators)) return payload.operators;
    if (Array.isArray(payload?.result)) return payload.result;
    return [];
  };

  const fetchOperators = useCallback(async () => {
    setLoadingList(true);
    try {
      const params = isCompanyScoped ? { company_id: company.id } : {};
      const [opRes, compRes] = await Promise.all([
        dispatch(getAllCompanyOperators(params)),
        isCompanyScoped ? dispatch(getCompanyById(company.id)) : Promise.resolve(null),
      ]);

      if (opRes?.meta?.requestStatus === "fulfilled") {
        const list = extractOperatorList(opRes?.payload);
        setOperators(list);
        setFetchOk(true);
      } else {
        setFetchOk(false);
        toast.error(opRes?.payload?.message || "Failed to load company admins.");
      }

      if (compRes?.meta?.requestStatus === "fulfilled") {
        const detail =
          compRes?.payload?.data ||
          compRes?.payload?.company ||
          compRes?.payload ||
          null;
        setCompanyDetail(detail);
      }
    } catch (err) {
      setFetchOk(false);
      toast.error("Failed to load company admins.");
    } finally {
      setLoadingList(false);
    }
  }, [dispatch, isCompanyScoped, company?.id]);

  useEffect(() => {
    if (isOpen) {
      setIsAddingAdmin(false);
      setEditingOperator(null);
      setCompanyDetail(null);
      setFormData({ full_name: "", email: "", mobile: "", password: "" });
      setConfirmDeleteId(null);
      fetchOperators();
    }
  }, [isOpen, company?.id, fetchOperators]);

  // Stored admins linked to the selected company
  const storedCompanyAdmins = useMemo(() => {
    if (!company?.id) return [];
    void localSyncTick;
    return getStoredCompanyAdmins(company.id);
  }, [company?.id, localSyncTick]);

  // Helper to extract any backend-assigned company IDs on an operator record
  const getOperatorCompanyIds = (op) => {
    const ids = [];
    const direct = op?.company_id ?? op?.companyId ?? op?.company?.id ?? null;
    if (direct !== null && direct !== undefined && direct !== "") {
      ids.push(Number(direct));
    }
    const listFields = [
      op?.company_ids,
      op?.companies,
      op?.company_operators,
      op?.company_mappings,
    ];
    listFields.forEach((arr) => {
      if (!Array.isArray(arr)) return;
      arr.forEach((entry) => {
        const val =
          typeof entry === "object"
            ? entry?.company_id ?? entry?.companyId ?? entry?.id
            : entry;
        if (val !== null && val !== undefined && val !== "") {
          ids.push(Number(val));
        }
      });
    });
    return ids.filter((n) => !Number.isNaN(n));
  };

  // Final list to render: strictly this company's admins (if company-scoped) or all operators (global)
  const displayedOperators = useMemo(() => {
    if (!isCompanyScoped) {
      return operators.map((op) => ({ ...op, _synced: true }));
    }

    const targetCompanyId = Number(company.id);
    const result = [];
    const seenIds = new Set();
    const seenEmails = new Set();

    const addOperator = (item) => {
      if (!item) return;
      const numId = item.id !== undefined && item.id !== null ? Number(item.id) : null;
      const emailKey = item.email ? String(item.email).trim().toLowerCase() : "";
      if (numId !== null && !Number.isNaN(numId) && seenIds.has(numId)) return;
      if (emailKey && seenEmails.has(emailKey)) return;
      if (numId !== null && !Number.isNaN(numId)) seenIds.add(numId);
      if (emailKey) seenEmails.add(emailKey);
      result.push(item);
    };

    // 1. Operators explicitly linked to this company in backend response
    operators.forEach((op) => {
      const opCompanyIds = getOperatorCompanyIds(op);
      if (opCompanyIds.includes(targetCompanyId)) {
        addOperator({ ...op, _synced: true });
      }
    });

    // 2. Admins/operators attached directly on company object (from /company/get-all or /company/get-by-id/:id)
    const companySource = companyDetail || company?.raw || company || {};
    const backendCompanyAdmins = [
      ...(Array.isArray(companySource.admins) ? companySource.admins : []),
      ...(Array.isArray(companySource.operators) ? companySource.operators : []),
      ...(Array.isArray(companySource.company_operators) ? companySource.company_operators : []),
      ...(Array.isArray(companySource.companyOperators) ? companySource.companyOperators : []),
      ...(Array.isArray(companySource.company_operator_admins)
        ? companySource.company_operator_admins
        : []),
    ];

    backendCompanyAdmins.forEach((adm) => {
      const admOpId = adm?.operator_id ?? adm?.id ?? null;
      const admEmail = (adm?.email || adm?.admin_email || "").trim().toLowerCase();
      const live = operators.find(
        (op) =>
          (admOpId && Number(op.id) === Number(admOpId)) ||
          (admEmail && op.email?.toLowerCase() === admEmail)
      );
      if (live) {
        addOperator({ ...live, _synced: true });
      } else if (adm?.full_name || adm?.admin_name || admEmail) {
        addOperator({
          id: admOpId || `backend-${admEmail || Math.random()}`,
          full_name: adm.full_name || adm.admin_name || adm.name || "Unnamed Admin",
          email: admEmail,
          mobile: adm.mobile || adm.admin_phone || adm.phone || "",
          is_active: adm.is_active ?? 1,
          _synced: Boolean(admOpId),
        });
      }
    });

    // 3. Stored admins linked to THIS company in localStorage, synced with live operators
    storedCompanyAdmins.forEach((stored) => {
      const live = operators.find(
        (op) =>
          (stored.operator_id && Number(op.id) === Number(stored.operator_id)) ||
          (stored.admin_email &&
            op.email?.toLowerCase() === stored.admin_email.toLowerCase())
      );

      if (live) {
        const liveCompanyIds = getOperatorCompanyIds(live);
        // Only skip if backend explicitly says this operator belongs to another company
        if (liveCompanyIds.length > 0 && !liveCompanyIds.includes(targetCompanyId)) {
          return;
        }
        addOperator({
          ...live,
          _synced: true,
          _stored: stored,
        });
      } else if (!(stored.operator_id && fetchOk)) {
        addOperator({
          id: stored.id,
          full_name: stored.admin_name || "Unnamed Admin",
          email: stored.admin_email || "",
          mobile: stored.admin_phone || "",
          is_active: 1,
          _synced: false,
          _stored: stored,
        });
      }
    });

    return result;
  }, [isCompanyScoped, company, companyDetail, storedCompanyAdmins, operators, fetchOk]);

  // Open Add form for this company
  const handleOpenAdd = () => {
    setEditingOperator(null);
    setIsAddingAdmin(true);
    setConfirmDeleteId(null);
    setFormData({ full_name: "", email: "", mobile: "", password: "" });
  };

  // Open Edit form — fetches latest record via GET /company-operator/get/:id
  const handleOpenEdit = async (op) => {
    setIsAddingAdmin(false);
    setEditingOperator(op);
    setConfirmDeleteId(null);
    setFormData({
      full_name: op.full_name || "",
      email: op.email || "",
      mobile: op.mobile || "",
      password: "",
    });

    if (op?.id && op?._synced !== false) {
      setLoadingDetail(true);
      try {
        const res = await dispatch(getCompanyOperatorById(op.id));
        const fresh = res?.payload?.data;
        if (fresh) {
          setEditingOperator({ ...fresh, _synced: true });
          setFormData({
            full_name: fresh.full_name || "",
            email: fresh.email || "",
            mobile: fresh.mobile || "",
            password: "",
          });
        }
      } catch (err) {
        console.warn("Could not refetch admin by id:", err);
      } finally {
        setLoadingDetail(false);
      }
    }
  };

  const handleCloseEdit = () => {
    setIsAddingAdmin(false);
    setEditingOperator(null);
    setFormData({ full_name: "", email: "", mobile: "", password: "" });
  };

  // Submit Add / Edit Admin Form
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!isAddingAdmin && !editingOperator) return;

    const fullName = formData.full_name.trim();
    const email = formData.email.trim().toLowerCase();
    const mobile = formData.mobile.trim();
    const password = formData.password.trim();

    if (!fullName) {
      toast.error("Admin name is required.");
      return;
    }
    if (!email) {
      toast.error("Admin email is required.");
      return;
    }
    if (!isValidEmail(email)) {
      toast.error("Please enter a valid email address.");
      return;
    }
    if (!mobile) {
      toast.error("Admin phone number is required.");
      return;
    }

    setSubmittingForm(true);
    try {
      // Create new admin for this company
      if (isAddingAdmin) {
        const res = await dispatch(
          createCompanyOperator({
            full_name: fullName,
            email,
            mobile,
            ...(company?.id ? { company_id: company.id } : {}),
          })
        );
        if (res?.meta?.requestStatus === "fulfilled" && res?.payload?.data) {
          const created = res.payload.data;
          if (company?.id) {
            linkOperatorToCompany(company.id, created);
            setLocalSyncTick((t) => t + 1);
          }
          toast.success(`Admin "${created.full_name}" added successfully!`);
          handleCloseEdit();
          await fetchOperators();
          if (onAdminsUpdated) onAdminsUpdated();
        } else {
          toast.error(
            res?.payload?.message ||
              res?.payload?.error ||
              "Failed to add admin."
          );
        }
        return;
      }

      // If editing an unsynced legacy entry, register it via /company-operator/create
      if (editingOperator._synced === false) {
        const res = await dispatch(
          createCompanyOperator({
            full_name: fullName,
            email,
            mobile,
            ...(company?.id ? { company_id: company.id } : {}),
          })
        );
        if (res?.meta?.requestStatus === "fulfilled" && res?.payload?.data) {
          const created = res.payload.data;
          if (company?.id) {
            // Replace old unsynced entry with synced record
            const remaining = getStoredCompanyAdmins(company.id).filter(
              (item) => item.id !== editingOperator.id
            );
            localStorage.setItem(
              `boroma_company_admins_${company.id}`,
              JSON.stringify(remaining)
            );
            linkOperatorToCompany(company.id, created);
            setLocalSyncTick((t) => t + 1);
          }
          toast.success(`Admin "${created.full_name}" saved successfully!`);
          handleCloseEdit();
          await fetchOperators();
          if (onAdminsUpdated) onAdminsUpdated();
        } else {
          toast.error(
            res?.payload?.message ||
              res?.payload?.error ||
              "Failed to save admin."
          );
        }
        return;
      }

      const updatePayload = {
        id: editingOperator.id,
        full_name: fullName,
        email,
        mobile,
        ...(company?.id ? { company_id: company.id } : {}),
      };
      if (password) {
        updatePayload.password = password;
      }

      const res = await dispatch(updateCompanyOperator(updatePayload));
      if (res?.meta?.requestStatus === "fulfilled" && res?.payload?.data) {
        const updated = res.payload.data;
        syncUpdatedOperatorAcrossCompanies(updated);
        setLocalSyncTick((t) => t + 1);
        toast.success(`Admin "${updated.full_name}" updated successfully!`);
        handleCloseEdit();
        await fetchOperators();
        if (onAdminsUpdated) onAdminsUpdated();
      } else {
        toast.error(
          res?.payload?.message ||
            res?.payload?.error ||
            "Failed to update admin."
        );
      }
    } catch (err) {
      toast.error("Failed to update admin. Please try again.");
    } finally {
      setSubmittingForm(false);
    }
  };

  // Toggle Active / Inactive Status (PATCH /company-operator/toggle-status/:id)
  const handleToggleStatus = async (op) => {
    if (!op?.id || op?._synced === false) {
      toast.info("Please edit and save an email for this admin first.");
      return;
    }
    if (togglingStatusId === op.id) return;

    const currentStatus = Number(op.is_active) === 1 ? 1 : 0;
    const optimisticStatus = currentStatus === 1 ? 0 : 1;

    setTogglingStatusId(op.id);
    setOperators((prev) =>
      prev.map((item) =>
        Number(item.id) === Number(op.id)
          ? { ...item, is_active: optimisticStatus }
          : item
      )
    );

    try {
      const res = await dispatch(toggleCompanyOperatorStatus(op.id));
      if (res?.meta?.requestStatus === "fulfilled") {
        const newStatus = res?.payload?.data?.is_active ?? optimisticStatus;
        setOperators((prev) =>
          prev.map((item) =>
            Number(item.id) === Number(op.id)
              ? { ...item, is_active: newStatus }
              : item
          )
        );
        toast.info(
          `Admin "${op.full_name || ""}" status set to ${
            Number(newStatus) === 1 ? "Active" : "Inactive"
          }`
        );
      } else {
        setOperators((prev) =>
          prev.map((item) =>
            Number(item.id) === Number(op.id)
              ? { ...item, is_active: currentStatus }
              : item
          )
        );
        toast.error(res?.payload?.message || "Failed to toggle admin status.");
      }
    } catch (err) {
      setOperators((prev) =>
        prev.map((item) =>
          Number(item.id) === Number(op.id)
            ? { ...item, is_active: currentStatus }
            : item
        )
      );
      toast.error("Failed to toggle admin status.");
    } finally {
      setTogglingStatusId(null);
    }
  };

  // Delete Operator (DELETE /company-operator/delete/:id)
  const handleDeleteOperator = async (op) => {
    if (!op) return;

    // Unsynced local-only entry
    if (op._synced === false && company?.id) {
      unlinkOperatorFromCompany(company.id, null, op.email);
      const remaining = getStoredCompanyAdmins(company.id).filter(
        (item) => item.id !== op.id
      );
      try {
        localStorage.setItem(
          `boroma_company_admins_${company.id}`,
          JSON.stringify(remaining)
        );
      } catch (e) {
        console.warn(e);
      }
      setLocalSyncTick((t) => t + 1);
      setConfirmDeleteId(null);
      if (editingOperator?.id === op.id) handleCloseEdit();
      toast.success(`Removed admin "${op.full_name}".`);
      if (onAdminsUpdated) onAdminsUpdated();
      return;
    }

    setDeletingId(op.id);
    try {
      const res = await dispatch(deleteCompanyOperator(op.id));
      if (res?.meta?.requestStatus === "fulfilled") {
        removeOperatorFromAllCompanies(op.id, op.email);
        setLocalSyncTick((t) => t + 1);
        setConfirmDeleteId(null);
        if (editingOperator?.id === op.id) handleCloseEdit();
        toast.success(
          res?.payload?.message || `Admin "${op.full_name}" deleted successfully.`
        );
        await fetchOperators();
        if (onAdminsUpdated) onAdminsUpdated();
      } else {
        toast.error(res?.payload?.message || "Failed to delete admin.");
      }
    } catch (err) {
      toast.error("Failed to delete admin.");
    } finally {
      setDeletingId(null);
    }
  };

  const getInitials = (name) => {
    const parts = String(name || "A")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (parts.length === 0) return "AD";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  };

  return (
    <Modal show={isOpen} size="2xl" onClose={onClose}>
      {/* Header */}
      <Modal.Header className="border-b border-gray-100 py-3.5 px-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-[#536EFF] shrink-0 border border-indigo-100">
            <MdAdminPanelSettings className="text-2xl" />
          </div>
          <div>
            <p className="text-lg font-bold text-gray-800 leading-tight">
              {isCompanyScoped ? "Company Admins" : "All Company Admins"}
            </p>
            <div className="flex items-center gap-1.5 mt-0.5">
              {isCompanyScoped ? (
                <>
                  <HiOutlineOfficeBuilding className="text-gray-400 text-sm" />
                  <span className="text-xs text-gray-600 font-semibold capitalize">
                    {company?.company_name || "—"}
                  </span>
                </>
              ) : (
                <>
                  <HiOutlineUsers className="text-gray-400 text-sm" />
                  <span className="text-xs text-gray-500 font-medium">
                    Registered company admins
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </Modal.Header>

      <Modal.Body className="p-4 max-h-[68vh] overflow-y-auto space-y-3">
        {isCompanyScoped && !isAddingAdmin && !editingOperator && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#7c3aed] text-white hover:bg-[#6d28d9] transition cursor-pointer shadow-2xs"
            >
              <CgAdd className="text-sm" />
              <span>Add Admin</span>
            </button>
          </div>
        )}

        {/* Inline Add / Edit Form */}
        {(isAddingAdmin || editingOperator) && (
          <form
            onSubmit={handleEditSubmit}
            className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/30 space-y-3 shadow-2xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-indigo-100">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#536EFF]">
                  {isAddingAdmin ? "Add Company Admin" : "Edit Admin"}
                </span>
                {loadingDetail && <Spinner size="xs" color="purple" />}
              </div>
              <button
                type="button"
                onClick={handleCloseEdit}
                className="text-gray-400 hover:text-gray-700 p-1 rounded cursor-pointer"
                title="Close"
              >
                <HiOutlineX className="text-base" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label
                  value="Full Name *"
                  className="text-xs font-medium text-gray-700 mb-1 block"
                />
                <TextInput
                  type="text"
                  sizing="sm"
                  icon={HiOutlineUser}
                  placeholder="e.g. Rahul Sharma"
                  value={formData.full_name}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      full_name: e.target.value,
                    }))
                  }
                  required
                />
              </div>

              <div>
                <Label
                  value="Phone Number *"
                  className="text-xs font-medium text-gray-700 mb-1 block"
                />
                <TextInput
                  type="tel"
                  sizing="sm"
                  icon={HiOutlinePhone}
                  placeholder="e.g. 9830123456"
                  maxLength={15}
                  value={formData.mobile}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      mobile: e.target.value,
                    }))
                  }
                  required
                />
              </div>

              <div>
                <Label
                  value="Email *"
                  className="text-xs font-medium text-gray-700 mb-1 block"
                />
                <TextInput
                  type="email"
                  sizing="sm"
                  icon={HiOutlineMail}
                  placeholder="e.g. rahul@boromatransport.com"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      email: e.target.value,
                    }))
                  }
                  required
                />
              </div>

              {!isAddingAdmin && editingOperator?._synced !== false && (
                <div>
                  <Label
                    value="New Password (Optional)"
                    className="text-xs font-medium text-gray-700 mb-1 block"
                  />
                  <TextInput
                    type="password"
                    sizing="sm"
                    icon={HiOutlineKey}
                    placeholder="Leave blank to keep existing"
                    value={formData.password}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        password: e.target.value,
                      }))
                    }
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                color="gray"
                size="xs"
                onClick={handleCloseEdit}
                disabled={submittingForm}
                className="cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="xs"
                disabled={submittingForm || loadingDetail}
                className="bg-[#536EFF] hover:bg-[#3d56e0] text-white font-semibold cursor-pointer"
              >
                {submittingForm ? (
                  <span className="flex items-center gap-1.5">
                    <Spinner size="xs" color="white" />
                    {isAddingAdmin ? "Adding..." : "Updating..."}
                  </span>
                ) : isAddingAdmin ? (
                  "Add Admin"
                ) : (
                  "Update Admin"
                )}
              </Button>
            </div>
          </form>
        )}

        {/* Admins Details List */}
        {loadingList ? (
          <div className="flex flex-col items-center justify-center py-14 gap-3">
            <Spinner size="lg" color="purple" />
            <p className="text-sm text-gray-500 font-medium">
              Loading admins...
            </p>
          </div>
        ) : displayedOperators.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center text-gray-300 mb-3">
              <HiOutlineUsers className="text-3xl" />
            </div>
            <p className="text-sm font-semibold text-gray-700">
              {isCompanyScoped
                ? `No admins found for ${company?.company_name || "this company"}`
                : "No company admins found"}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {displayedOperators.map((op) => {
              const isSynced = op._synced !== false;
              const isActive = Number(op.is_active) === 1;
              const linkedCompanies = !isCompanyScoped
                ? getLinkedCompaniesForOperator(op, companies)
                : [];

              return (
                <div
                  key={`${op.id}-${op.email || op.full_name}`}
                  className="p-3.5 rounded-xl border border-gray-200 bg-white hover:border-indigo-200 transition-all shadow-2xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    {/* Admin Details */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#bf0300] to-[#7a0605] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                        {getInitials(op.full_name)}
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-bold text-gray-800 truncate capitalize">
                          {op.full_name || "—"}
                        </p>
                        <div className="flex flex-col sm:flex-row sm:items-center sm:gap-4 gap-0.5 text-xs text-gray-600">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <HiOutlineMail className="text-gray-400 shrink-0" />
                            <span className="truncate">{op.email || "—"}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <HiOutlinePhone className="text-gray-400 shrink-0" />
                            <span>{op.mobile || "—"}</span>
                          </span>
                        </div>
                        {linkedCompanies.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 pt-1">
                            {linkedCompanies.map((c) => (
                              <span
                                key={c.id}
                                className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-[#536EFF] border border-indigo-100"
                              >
                                <HiOutlineOfficeBuilding className="text-xs" />
                                {c.company_name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons: ONLY Active/Inactive Switch, Edit, Delete */}
                    <div className="flex items-center gap-2.5 shrink-0">
                      {/* Active / Inactive Switch (On / Off) */}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isActive}
                          onClick={() => handleToggleStatus(op)}
                          disabled={!isSynced || togglingStatusId === op.id}
                          title={
                            !isSynced
                              ? "Add email via Edit to enable status toggle"
                              : togglingStatusId === op.id
                              ? "Updating status..."
                              : isActive
                              ? "Click to Deactivate"
                              : "Click to Activate"
                          }
                          className={`w-12 h-6 flex items-center rounded-full p-0.5 cursor-pointer transition-colors duration-300 ${
                            !isSynced || togglingStatusId === op.id
                              ? "opacity-60 cursor-not-allowed"
                              : ""
                          } ${
                            isActive
                              ? "bg-green-500"
                              : "bg-gray-300 hover:bg-gray-400"
                          }`}
                        >
                          <span
                            className={`bg-white w-5 h-5 rounded-full shadow-md transform transition-transform duration-300 ${
                              isActive ? "translate-x-6" : "translate-x-0"
                            }`}
                          />
                        </button>
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-full min-w-[66px] text-center ${
                            isActive
                              ? "bg-green-50 text-green-700 border border-green-200"
                              : "bg-gray-100 text-gray-500 border border-gray-200"
                          }`}
                        >
                          {isActive ? "Active" : "Inactive"}
                        </span>
                      </div>

                      {/* Edit Button */}
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(op)}
                        title="Edit Admin"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-[#536EFF] text-[#536EFF] bg-white hover:bg-[#536EFF] hover:text-white transition cursor-pointer"
                      >
                        <BiSolidMessageSquareEdit className="text-sm" />
                        <span>Edit</span>
                      </button>

                      {/* Delete Button / Inline Confirm */}
                      {confirmDeleteId === op.id ? (
                        <div className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded-md px-2 py-0.5">
                          <span className="text-[11px] font-bold text-red-700">
                            Delete?
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteOperator(op)}
                            disabled={deletingId === op.id}
                            className="px-2 py-0.5 rounded bg-[#bf0300] text-white text-[11px] font-bold hover:bg-[#a01618] cursor-pointer disabled:opacity-50"
                          >
                            {deletingId === op.id ? "..." : "Yes"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            disabled={deletingId === op.id}
                            className="px-2 py-0.5 rounded bg-white border border-gray-300 text-gray-600 text-[11px] font-semibold hover:bg-gray-100 cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(op.id)}
                          title="Delete Admin"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-[#bf0300] text-[#bf0300] bg-white hover:bg-[#bf0300] hover:text-white transition cursor-pointer"
                        >
                          <MdDelete className="text-sm" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Modal.Body>

      {/* Footer */}
      <Modal.Footer className="border-t border-gray-100 flex justify-between items-center py-3 px-5 bg-gray-50/40">
        <span className="text-xs text-gray-600 font-medium">
          Total Admins:{" "}
          <strong className="text-gray-900 font-bold">
            {displayedOperators.length}
          </strong>
        </span>
        <Button
          color="gray"
          type="button"
          onClick={onClose}
          className="border border-gray-300 font-medium text-xs px-3 py-1 cursor-pointer"
        >
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default CompanyAdminsModal;
