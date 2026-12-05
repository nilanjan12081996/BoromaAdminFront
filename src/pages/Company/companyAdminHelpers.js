export const COMPANY_ADMIN_STORAGE_PREFIX = "boroma_company_admins_";

export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export const isValidEmail = (email) => EMAIL_REGEX.test(String(email || "").trim());

export const normalizeAdminRecord = (a = {}, idx = 0) => ({
  id: a.operator_id ?? a.id ?? `temp-${idx + 1}`,
  operator_id: a.operator_id ?? null,
  admin_name: (a.admin_name || a.full_name || a.name || "").trim(),
  admin_email: (a.admin_email || a.email || "").trim().toLowerCase(),
  admin_phone: (a.admin_phone || a.mobile || a.phone || "").trim(),
});

export const getStoredCompanyAdmins = (companyId) => {
  if (!companyId) return [];
  try {
    const raw = localStorage.getItem(`${COMPANY_ADMIN_STORAGE_PREFIX}${companyId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((a, idx) => normalizeAdminRecord(a, idx))
      : [];
  } catch (e) {
    console.warn("Failed to read stored company admins:", e);
    return [];
  }
};

export const saveStoredCompanyAdmins = (companyId, admins = []) => {
  if (!companyId) return;
  try {
    const cleaned = (Array.isArray(admins) ? admins : [])
      .map((a, idx) => normalizeAdminRecord(a, idx))
      .filter((a) => a.admin_name || a.admin_email || a.admin_phone);

    localStorage.setItem(
      `${COMPANY_ADMIN_STORAGE_PREFIX}${companyId}`,
      JSON.stringify(cleaned)
    );
  } catch (e) {
    console.warn("Failed to save stored company admins:", e);
  }
};

export const removeStoredCompanyAdminsKey = (companyId) => {
  if (!companyId) return;
  try {
    localStorage.removeItem(`${COMPANY_ADMIN_STORAGE_PREFIX}${companyId}`);
  } catch (e) {
    console.warn("Failed to remove company admins key:", e);
  }
};

export const linkOperatorToCompany = (companyId, operator) => {
  if (!companyId || !operator) return;
  const existing = getStoredCompanyAdmins(companyId);
  const opId = operator.id ?? operator.operator_id ?? null;
  const opEmail = (operator.email || operator.admin_email || "").trim().toLowerCase();

  const mapped = {
    id: opId || Date.now(),
    operator_id: opId,
    admin_name: (operator.full_name || operator.admin_name || operator.name || "").trim(),
    admin_email: opEmail,
    admin_phone: (operator.mobile || operator.admin_phone || operator.phone || "").trim(),
  };

  const matchIdx = existing.findIndex(
    (item) =>
      (opId && item.operator_id && Number(item.operator_id) === Number(opId)) ||
      (opEmail && item.admin_email && item.admin_email.toLowerCase() === opEmail)
  );

  if (matchIdx >= 0) {
    existing[matchIdx] = { ...existing[matchIdx], ...mapped };
  } else {
    existing.push(mapped);
  }

  saveStoredCompanyAdmins(companyId, existing);
};

export const unlinkOperatorFromCompany = (companyId, operatorId, email) => {
  if (!companyId) return;
  const targetEmail = (email || "").trim().toLowerCase();
  const existing = getStoredCompanyAdmins(companyId);
  const filtered = existing.filter((item) => {
    const matchById =
      operatorId && item.operator_id && Number(item.operator_id) === Number(operatorId);
    const matchByEmail =
      targetEmail && item.admin_email && item.admin_email.toLowerCase() === targetEmail;
    return !matchById && !matchByEmail;
  });
  saveStoredCompanyAdmins(companyId, filtered);
};

export const removeOperatorFromAllCompanies = (operatorId, email) => {
  try {
    const targetEmail = (email || "").trim().toLowerCase();
    Object.keys(localStorage).forEach((key) => {
      if (!key.startsWith(COMPANY_ADMIN_STORAGE_PREFIX)) return;
      const companyId = key.slice(COMPANY_ADMIN_STORAGE_PREFIX.length);
      unlinkOperatorFromCompany(companyId, operatorId, targetEmail);
    });
  } catch (e) {
    console.warn("Failed cleaning operator across companies:", e);
  }
};

export const syncUpdatedOperatorAcrossCompanies = (operator) => {
  if (!operator?.id) return;
  try {
    const opId = Number(operator.id);
    const opEmail = (operator.email || "").trim().toLowerCase();
    Object.keys(localStorage).forEach((key) => {
      if (!key.startsWith(COMPANY_ADMIN_STORAGE_PREFIX)) return;
      const companyId = key.slice(COMPANY_ADMIN_STORAGE_PREFIX.length);
      const list = getStoredCompanyAdmins(companyId);
      let changed = false;
      const updated = list.map((item) => {
        const matchId = item.operator_id && Number(item.operator_id) === opId;
        const matchEmail =
          !item.operator_id && opEmail && item.admin_email?.toLowerCase() === opEmail;
        if (matchId || matchEmail) {
          changed = true;
          return {
            ...item,
            id: opId,
            operator_id: opId,
            admin_name: (operator.full_name || item.admin_name || "").trim(),
            admin_email: opEmail || item.admin_email,
            admin_phone: (operator.mobile || item.admin_phone || "").trim(),
          };
        }
        return item;
      });
      if (changed) {
        saveStoredCompanyAdmins(companyId, updated);
      }
    });
  } catch (e) {
    console.warn("Failed syncing updated operator across companies:", e);
  }
};

export const getLinkedCompaniesForOperator = (operator, companies = []) => {
  if (!operator || !Array.isArray(companies) || companies.length === 0) return [];
  const opId = operator.id ? Number(operator.id) : null;
  const opEmail = (operator.email || "").trim().toLowerCase();

  return companies.filter((c) => {
    const admins = getStoredCompanyAdmins(c.id);
    return admins.some(
      (a) =>
        (opId && a.operator_id && Number(a.operator_id) === opId) ||
        (opEmail && a.admin_email && a.admin_email.toLowerCase() === opEmail)
    );
  });
};

export const isOperatorLinkedToOtherCompany = (operator, currentCompanyId) => {
  if (!operator) return false;
  const opId = operator.id ? Number(operator.id) : null;
  const opEmail = (operator.email || "").trim().toLowerCase();

  try {
    return Object.keys(localStorage).some((key) => {
      if (!key.startsWith(COMPANY_ADMIN_STORAGE_PREFIX)) return false;
      const companyId = key.slice(COMPANY_ADMIN_STORAGE_PREFIX.length);
      if (String(companyId) === String(currentCompanyId)) return false;

      const admins = getStoredCompanyAdmins(companyId);
      return admins.some(
        (a) =>
          (opId && a.operator_id && Number(a.operator_id) === opId) ||
          (opEmail && a.admin_email && a.admin_email.toLowerCase() === opEmail)
      );
    });
  } catch (e) {
    console.warn("Failed checking operator company links:", e);
    return false;
  }
};

