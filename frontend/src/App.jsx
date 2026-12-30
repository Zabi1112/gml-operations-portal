import LoadOptions from './Pages/LoadOptions.jsx';
import HRLetters from "./Pages/HRLetters.jsx";
import PartnerAgreements from "./Pages/PartnerAgreements.jsx";
import PublicPartnerAgreement from "./Pages/PublicPartnerAgreement.jsx";
import SalesDepartment from "./Pages/SalesDepartment.jsx";
import { Routes, Route, Navigate } from "react-router-dom";
import { BranchProvider, BranchContext } from "./context/BranchContext.jsx";
import Login from "./Pages/Login.jsx";
import Dashboard from "./Pages/Dashboard.jsx";
import UserManagement from "./Pages/UserManagement.jsx";
import Employees from "./Pages/Employees.jsx";
import Drivers from "./Pages/Drivers.jsx";
import SalarySlips from "./Pages/SalarySlips.jsx";
import History from "./Pages/History.jsx";
import Invoices from "./Pages/Invoices.jsx";
import Companies from "./Pages/Companies.jsx";
import LoadReports from "./Pages/LoadReports.jsx";
import FinanceSettings from "./Pages/FinanceSettings.jsx";
import DailyReport from "./Pages/DailyReport.jsx";
import Settlements from "./Pages/Settlements.jsx";

import Interviews from "./Pages/Interviews.jsx";
import InterviewCandidate from "./Pages/InterviewCandidate.jsx";
import Paychecks from "./Pages/Paychecks.jsx";
import Contracts from "./Pages/Contracts.jsx";
import PublicAgreement from "./Pages/PublicAgreement.jsx";

import Attendance from "./Pages/Attendance.jsx";
function App() {
  const token = localStorage.getItem("token");
  const user = JSON.parse(localStorage.getItem("user"));

  if (token && user?.role === "STAFF") {
    return <BranchContext.Provider value={{selectedBranch:null}}>
      <Routes>
        <Route path="/attendance" element={<Attendance />} />
        <Route path="*" element={<Navigate replace to="/attendance" />} />
      </Routes>
    </BranchContext.Provider>;
  }

  return (
    <BranchProvider>
      <Routes>
        <Route path="/attendance" element={token ? <Attendance /> : <Navigate to="/login" />} />
        <Route path="/load-options" element={<LoadOptions />} />
        <Route path="/hr-letters" element={token && ["ADMIN", "MANAGER"].includes(user?.role) ? <HRLetters /> : <Navigate to={token ? "/dashboard" : "/login"} />} />
        <Route path="/partner-agreement/:token" element={<PublicPartnerAgreement />} />
        <Route path="/partner-agreements" element={token && user?.role === "ADMIN" ? <PartnerAgreements /> : <Navigate to={token ? "/dashboard" : "/login"} />} />
        <Route path="/sales" element={token && ["ADMIN", "MANAGER", "EDITOR"].includes(user?.role) ? <SalesDepartment /> : <Navigate to="/login" />} />
        <Route path="/interview/:token" element={<InterviewCandidate />} />
        <Route path="/interviews" element={token && ["ADMIN", "MANAGER"].includes(user?.role) ? <Interviews /> : <Navigate to={token ? "/dashboard" : "/login"} />} />
        <Route path="/interview-review" element={<Navigate to="/interviews" replace />} />
        <Route path="/interview-preview" element={<Navigate to="/interviews" replace />} />
        <Route path="/paychecks" element={token && ["ADMIN", "MANAGER", "EDITOR"].includes(user?.role) ? <Paychecks /> : <Navigate to="/login" />} />
        <Route path="/agreement/:token" element={<PublicAgreement />} />
        <Route path="/contracts" element={token && ["ADMIN", "MANAGER", "EDITOR"].includes(user?.role) ? <Contracts /> : <Navigate to="/login" />} />
        <Route path="/login" element={token ? <Navigate to="/dashboard" /> : <Login />} />
        <Route path="/dashboard" element={token ? <Dashboard /> : <Navigate to="/login" />} />

        <Route
          path="/users"
          element={token && user?.role === "ADMIN" ? <UserManagement /> : <Navigate to="/dashboard" />}
        />

        <Route
          path="/employees"
          element={token ? <Employees /> : <Navigate to="/login" />}
        />

        <Route
          path="/drivers"
          element={token ? <Drivers /> : <Navigate to="/login" />}
        />

        <Route
          path="/salary-slips"
          element={
            token && (user?.role === "ADMIN" || user?.role === "EDITOR")
              ? <SalarySlips />
              : <Navigate to="/dashboard" />
          }
        />

        <Route
          path="/history"
          element={
            token && (user?.role === "ADMIN" || user?.role === "MANAGER")
              ? <History />
              : <Navigate to="/dashboard" />
          }
        />

        <Route
          path="/invoices"
          element={token ? <Invoices /> : <Navigate to="/login" />}
        />

        <Route
          path="/companies"
          element={token ? <Companies /> : <Navigate to="/login" />}
        />

        <Route
          path="/load-reports"
          element={token ? <LoadReports /> : <Navigate to="/login" />}
        />

        <Route
          path="/finance-settings"
          element={
            token && user?.role === "ADMIN"
              ? <FinanceSettings />
              : <Navigate to="/dashboard" />
          }
        />

        <Route
          path="/daily-report"
          element={token ? <DailyReport /> : <Navigate to="/login" />}
        />

        <Route
          path="/settlements"
          element={
            token && (user?.role === "ADMIN" || user?.role === "MANAGER")
              ? <Settlements />
              : <Navigate to="/dashboard" />
          }
        />

        <Route path="*" element={<Navigate to={token ? "/dashboard" : "/login"} />} />
      </Routes>
    </BranchProvider>
  );
}

export default App;