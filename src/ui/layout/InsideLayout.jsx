import { useState } from "react";
import { Navigate, Outlet, useNavigate } from "react-router-dom";
import { MdArrowBack } from "react-icons/md";
import Header from "../layout/header";
import Sidebar from "../layout/Sidebar";
import { getDecryptedToken } from "../../utils/Tokenutils";

const InsideLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const token = getDecryptedToken();

  if (!token) {
    return <Navigate to="/" replace />;
  }

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/dashboard");
    }
  };

  return (
    <>
      <div className="dark:bg-boxdark-2 dark:text-bodydark">
        {/* <!-- ===== Page Wrapper Start ===== --> */}
        <div className="lg:flex overflow-hidden pl-5 temp_bg pt-5">
          {/* <!-- ===== Sidebar Start ===== --> */}
          <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
          {/* <!-- ===== Sidebar End ===== --> */}

          {/* <!-- ===== Content Area Start ===== --> */}
          <div className="relative flex flex-1 flex-col mb-24 py-0 mr-6 ml-12">
            {/* <!-- ===== Header Start ===== --> */}
            <Header sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
            {/* <!-- ===== Header End ===== --> */}

            {/* <!-- ===== Main Content Start ===== --> */}
            <main>
              <div className="mx-auto lg:p-4 md:p-6 2xl:p-0">
                <div className="mb-3 flex items-center">
                  <button
                    type="button"
                    onClick={handleBack}
                    title="Go back to previous page"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 hover:border-gray-300 text-xs font-semibold text-gray-700 shadow-2xs transition cursor-pointer"
                  >
                    <MdArrowBack className="text-base text-[#bf0300]" />
                    Back
                  </button>
                </div>
                <Outlet />
              </div>
            </main>
            {/* <!-- ===== Main Content End ===== --> */}
          </div>
          {/* <!-- ===== Content Area End ===== --> */}
        </div>
        {/* <!-- ===== Page Wrapper End ===== --> */}
      </div>
    </>
  );
};

export default InsideLayout;
