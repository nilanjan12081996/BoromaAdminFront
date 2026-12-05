import React from "react";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { useNavigate } from "react-router-dom";
import { MdArrowBack } from "react-icons/md";
import VehicleDocumentsList from "./VehicleDocumentsList";

const VehicleDocumentsPage = () => {
  const navigate = useNavigate();

  return (
    <div>
      <ToastContainer position="top-right" autoClose={3000} />
      <div className="wrapper_area my-0 mx-auto p-6 rounded-2xl bg-white shadow-sm border border-gray-100">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-5 pb-4 border-b border-gray-100">
          <div>
            <h2 className="text-2xl font-bold text-gray-800 tracking-tight">
              Vehicle Papers &amp; Compliance Listing
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              Complete status overview of RC, Fitness, Insurance, PUC, Permit &amp; Road Tax for every vehicle
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/transport")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-700 transition cursor-pointer"
          >
            <MdArrowBack className="text-base" />
            Back to Transport
          </button>
        </div>

        <VehicleDocumentsList />
      </div>
    </div>
  );
};

export default VehicleDocumentsPage;
