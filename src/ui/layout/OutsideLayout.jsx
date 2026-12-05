import { Suspense } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { getDecryptedToken } from "../../utils/Tokenutils";

const OutsideLayout = () => {
  const token = getDecryptedToken();

  if (token) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <>
      <Suspense fallback={"loading ..."}>
        <Outlet />
      </Suspense>
    </>
  );
};

export default OutsideLayout;
