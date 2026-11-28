import { Suspense, useEffect } from "react";
import { useSelector } from "react-redux";
import { useDispatch } from "react-redux";
import { Outlet, useNavigate } from "react-router-dom";
import { getSubdomain } from "../../Reducer/AuthSlice";
import { DomainReplace } from "../../utils/domainReplace";
import { getDecryptedToken } from "../../utils/Tokenutils";

const OutsideLayout = () => {
  const parseToken = getDecryptedToken();
  const nevigate = useNavigate();
  // useEffect(() => {
  //   if (parseToken !== null || parseToken !== null) {
  //     nevigate("/dashboard");
  //   }
  // }, []);

  return (
    <>
      <Suspense fallback={"loading ..."}>
        <Outlet />
      </Suspense>
    </>
  );
};

export default OutsideLayout;
