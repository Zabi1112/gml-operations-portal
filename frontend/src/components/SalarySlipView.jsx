import AccountsOfficeSignature, {waitForAccountsSignature} from "./AccountsOfficeSignature";
import axios from "axios";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { API } from "../api";
import "./SalarySlipView.css";

function SalarySlipView({ slip, onClose, onSaved, isPreview = false }) {
  if (!slip) return null;

  const token = localStorage.getItem("token");

  const auth = {
    headers: { Authorization: `Bearer ${token}` }
  };

  const saveSlip = async () => {
    if (!isPreview || slip.id) {
      return slip;
    }

    const res = await axios.post(`${API}/salary-slips`, slip, auth);
    return res.data.slip;
  };

  const handleSave = async () => {
    try {
      await saveSlip();
      alert("Salary slip saved in history");
      if (onSaved) onSaved();
    } catch (error) {
      alert(error.response?.data?.message || "Failed to save salary slip");
    }
  };

  const handlePrint = async () => {
  try {
    const element = document.querySelector(".salary-slip-print");
    if (!element) return;
    await waitForAccountsSignature(element);
    const savedSlip = await saveSlip();

    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff"
    });

    const imgData = canvas.toDataURL("image/png");
    const pdfWidth = 210;
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

    const pdf = new jsPDF({
      orientation: "p",
      unit: "mm",
      format: [pdfWidth, pdfHeight]
    });

    pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);

    pdf.save(
      `salary-slip-${savedSlip?.employeeName || slip.employeeName || "employee"}.pdf`
    );

    if (onSaved) onSaved();
  } catch (error) {
    alert(error.response?.data?.message || error.message || "Failed to create PDF");
  }
};

  return (
    <div className="slip-modal">
      <div className="slip-actions no-print">
        <button onClick={onClose}>Close / Edit</button>

        {isPreview && (
          <button onClick={handleSave}>Save to History</button>
        )}

        <button onClick={handlePrint}>
          Download PDF
        </button>
      </div>

      <div className="salary-slip-print">
        <div className="slip-header">
          <img src="/east-west-logo.png" alt="EASTWEST Logistics logo" />
          <div>
            <h2>Salary Slip</h2>
            <p>EASTWEST Logistics</p>
          </div>
        </div>

        <div className="slip-info">
          <div>
            <strong>Employee:</strong> {slip.employeeName}
          </div>
          <div>
            <strong>Designation:</strong> {slip.designation || "-"}
          </div>
          <div>
            <strong>CNIC:</strong> {slip.cnic || "-"}
          </div>
          <div>
            <strong>Salary Type:</strong> {slip.salaryType === "FIXED_COMMISSION" ? "Fixed + Commission" : slip.salaryType}
          </div>
          <div>
            <strong>Period:</strong>{" "}
            {new Date(slip.periodStart).toLocaleDateString()} -{" "}
            {new Date(slip.periodEnd).toLocaleDateString()}
          </div>
        </div>

        <table className="slip-table">
          <tbody>
            {["COMMISSION", "FIXED_COMMISSION"].includes(slip.salaryType) && (
              <>
                <tr>
                  <td>Dispatch Company</td>
                  <td>{slip.dispatchCompany || "-"}</td>
                </tr>
                <tr>
                  <td>Dispatch Amount USD</td>
                  <td>${Number(slip.dispatchAmountUSD || 0).toFixed(2)}</td>
                </tr>
                <tr>
                  <td>Commission %</td>
                  <td>{slip.commissionPercent}%</td>
                </tr>
                <tr>
                  <td>Employee Share USD</td>
                  <td>${Number(slip.employeeShareUSD || 0).toFixed(2)}</td>
                </tr>
                <tr>
                  <td>USD Rate</td>
                  <td>{slip.usdRate}</td>
                </tr>
                <tr><td>Commission PKR</td><td>{(Number(slip.employeeShareUSD || 0) * Number(slip.usdRate || 0)).toFixed(2)}</td></tr>
              </>
            )}

            {["FIXED", "FIXED_COMMISSION"].includes(slip.salaryType) && (
              <tr>
                <td>Fixed Salary PKR{Number(slip.fixedSalaryPKR || 0) === 0 ? " (not included)" : ""}</td>
                <td>{Number(slip.fixedSalaryPKR || 0).toFixed(2)}</td>
              </tr>
            )}

            <tr>
              <td>Gross Salary PKR</td>
              <td>{Number(slip.grossSalaryPKR || 0).toFixed(2)}</td>
            </tr>

            <tr>
              <td>Bonus PKR</td>
              <td>{Number(slip.bonus || 0).toFixed(2)}</td>
            </tr>

            <tr>
              <td>Loan Deduction</td>
              <td>{Number(slip.loanDeduction || 0).toFixed(2)}</td>
            </tr>

            <tr>
              <td>Advance Deduction</td>
              <td>{Number(slip.advanceDeduction || 0).toFixed(2)}</td>
            </tr>

            <tr>
              <td>Other Deduction</td>
              <td>{Number(slip.otherDeduction || 0).toFixed(2)}</td>
            </tr>

            <tr className="net-row">
              <td>Net Salary PKR</td>
              <td>{Number(slip.netSalaryPKR || 0).toFixed(2)}</td>
            </tr>
          </tbody>
        </table>

        {slip.notes && (
          <div className="slip-notes">
            <strong>Notes:</strong> {slip.notes}
          </div>
        )}

        <div className="slip-footer">
          <p>Generated by EASTWEST Logistics Portal</p>
          <AccountsOfficeSignature />
        </div>
      </div>
    </div>
  );
}

export default SalarySlipView;