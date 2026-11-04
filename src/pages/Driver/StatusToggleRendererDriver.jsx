import React, { useState, useEffect } from "react";

const StatusToggleRendererDriver = (props) => {
  const [status, setStatus] = useState(Boolean(props?.value === 1 || props?.value === true));

  useEffect(() => {
    setStatus(Boolean(props?.value === 1 || props?.value === true));
  }, [props?.value]);

  const handleToggle = (e) => {
    if (e && e.stopPropagation) e.stopPropagation();

    const newStatus = !status;
    setStatus(newStatus);

    const driver = props?.data?.raw || props?.data;
    if (props?.data?.onStatusToggle) {
      props.data.onStatusToggle(driver, newStatus ? 1 : 0);
    }
  };

  return (
    <div className="flex items-center gap-2 h-full py-1">
      <div
        onClick={handleToggle}
        title={status ? "Click to Deactivate" : "Click to Activate"}
        className={`w-11 h-5.5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors duration-200 ${
          status ? "bg-green-500" : "bg-gray-300 hover:bg-gray-400"
        }`}
      >
        <div
          className={`bg-white w-4.5 h-4.5 rounded-full shadow-sm transform transition-transform duration-200 ${
            status ? "translate-x-5.5" : "translate-x-0"
          }`}
        />
      </div>
      <span
        className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
          status
            ? "bg-green-50 text-green-700 border border-green-200"
            : "bg-gray-100 text-gray-500 border border-gray-200"
        }`}
      >
        {status ? "Active" : "Inactive"}
      </span>
    </div>
  );
};

export default StatusToggleRendererDriver;
