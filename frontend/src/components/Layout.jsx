import { useContext } from "react";
import OperationNotice from "./OperationNotice.jsx";
import { BranchContext } from "../context/BranchContext.jsx";
import "../Pages/Dashboard.css";

function Layout({ title, children, allowNoBranch = false }) {
  const user = JSON.parse(localStorage.getItem("user"));
  const { selectedBranch } = useContext(BranchContext);

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("selectedBranch");
    localStorage.removeItem("branchId");
    window.location.href = "/login";
  };

  if (user?.role === "STAFF") {
    return <main style={{maxWidth:640,margin:"auto",padding:20}}>
      <div className="topbar">
        <div><p className="company-name">EAST WEST LOGISTICS LLC</p><h2>Attendance</h2></div>
        <button className="logout" onClick={logout}>Logout</button>
      </div>
      {children}
    </main>;
  }

  const go = (path) => {
    window.location.href = path;
  };

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <img src="/east-west-logo.png" alt="EASTWEST Logistics" className="sidebar-logo" />

        <button onClick={() => go("/dashboard")}>Dashboard</button>
        {user?.role === "ADMIN" && (
          <button onClick={() => go("/salary-slips")}>Salary Slips</button>
        )}

        <button onClick={() => go("/load-options")}>Load Options</button>
        <button onClick={() => go("/load-reports")}>Load Reports</button>
        {(user?.role === "ADMIN" || user?.role === "MANAGER" || user?.role === "EDITOR") && (
          <button onClick={() => go("/daily-report")}>Daily Report</button>
        )}
        {(user?.role === "ADMIN" || user?.role === "MANAGER" || user?.role === "EDITOR") && (
          <button onClick={() => go("/invoices")}>Invoices</button>
        )}

        {(user?.role === "ADMIN" || user?.role === "MANAGER") && (
          <button onClick={() => go("/settlements")}>Settlements</button>
        )}
        
        {["ADMIN", "MANAGER", "EDITOR"].includes(user?.role) && <button onClick={() => go("/contracts")}>Contracts</button>}
        {["ADMIN", "MANAGER", "EDITOR"].includes(user?.role) && <button onClick={() => go("/paychecks")}>Paychecks</button>}
        {["ADMIN", "MANAGER"].includes(user?.role) && <button onClick={() => go("/interviews")}>Interviews</button>}
        {["ADMIN", "MANAGER", "EDITOR"].includes(user?.role) && <button onClick={() => go("/sales")}>Sales Department</button>}
        {["ADMIN", "MANAGER"].includes(user?.role) && <button onClick={() => go("/hr-letters")}>HR Letters</button>}
        <button onClick={() => go("/attendance")}>Attendance</button>
        <button onClick={() => go("/employees")}>Staff</button>
        <button onClick={() => go("/companies")}>Companies</button>

        {user?.role === "ADMIN" && (
          <button onClick={() => go("/users")}>User Management</button>
        )}

        {user?.role === "ADMIN" && (
          <button onClick={() => go("/finance-settings")}>Finance Settings</button>
        )}

         {(user?.role === "ADMIN" || user?.role === "MANAGER") && (
          <button onClick={() => go("/history")}>History</button>
        )}
      </aside>

      <main className="content">
        <div className="topbar">
          <div>
            <p className="company-name">EASTWEST Logistics</p>
            <h2>{title}</h2>
            <p>
              Welcome, {user?.name} — {user?.role}
              {selectedBranch && (
                <>
                  {" "} | Branch: <strong>{selectedBranch.branchName}</strong>
                </>
              )}
            </p>
          </div>

          <button className="logout" onClick={logout}>Logout</button>
        </div>

        <OperationNotice />

        {!selectedBranch && !allowNoBranch && title !== "Dashboard" ? (
          <div className="warning-message">
            Please select a branch from Dashboard first.
          </div>
        ) : (
          children
        )}
      </main>
    </div>
  );
}

export default Layout;