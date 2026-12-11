import {createAccountsTeamPdf,createAccountantsPdf} from "../finance/accountsTeamPdf.js";
import { receivedInvoiceFeeUSD, partnerReceiptGross, accountsTeamSummary, accountantsSummary } from "../finance/invoiceAccountsFees.js";
import {loadLetterLogo} from '../hr/letterPdf';
import {createPartnerStatementPdf,loadAccountsSignature} from "../finance/partnerStatementPdf";
import { useState } from "react";
import AccountsOfficeSignature, {waitForAccountsSignature} from "./AccountsOfficeSignature";
import "./SettlementView.css";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

const formatSettlementDate = (value) => {
  if (!value) return "-";
  const dateOnly = typeof value === "string" ? /^(\d{4}-\d{2}-\d{2})/.exec(value)?.[1] : null;
  const date = dateOnly ? new Date(`${dateOnly}T00:00:00`) : new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString();
};

function SettlementView({ settlement, onClose }) {
  const [partnerStatement, setPartnerStatement] = useState(null);
  const [printing, setPrinting] = useState(false);
  if (!settlement) return null;

  const partnerSplits = Array.isArray(settlement.partnerSplits)
    ? settlement.partnerSplits
    : [];

  const dispatcherSplits = Array.isArray(settlement.dispatcherSplits)
    ? settlement.dispatcherSplits
    : [];

  const totalAmountPKR = Number(settlement.totalAmountPKR ?? 0);
  const invoiceAmountUSD = Number(settlement.invoiceAmountUSD ?? 0);
  const usdRate = Number(settlement.usdRate ?? 0);
  const dispatcherValue = Number(settlement.dispatcherValue ?? 0);
  const accountsValue = Number(settlement.accountsValue ?? 0);
  const dispatcherAmountPKR = Number(settlement.dispatcherAmountPKR ?? 0);
  const accountants = accountantsSummary(settlement);
  const accountsTeam = accountsTeamSummary(settlement);
  const accountsAmountPKR = Number(settlement.accountsAmountPKR ?? 0);
  const invoiceFeeUSD = receivedInvoiceFeeUSD(settlement);
  const partnerGross = partnerReceiptGross(settlement);
  const invoiceFeePKR = Math.round(invoiceFeeUSD * usdRate * 100) / 100;
  const partnerAccountsPKR = Math.round((accountsAmountPKR - invoiceFeePKR) * 100) / 100;
  const partnerProfitPKR = Number(settlement.partnerProfitPKR ?? 0);

  const accountsLabel =
    settlement.accountsType === "ABSOLUTE"
      ? `Accounts Team (Fixed PKR)`
      : `Accounts Team (${accountsValue}%)`;
  const accountsPartner = partnerSplits.find(
    (partner) => Number(partner.partnerId) === Number(settlement.accountsPartnerId)
  );

  const dispatcherLabel =
    settlement.dispatcherType === "ABSOLUTE"
      ? `Dispatcher (Fixed PKR)`
      : `Dispatcher (${dispatcherValue}%)`;

  const printSettlement = async (partner = null) => {
    if(partner){setPrinting(true);try{const doc=createPartnerStatementPdf(settlement,partner,{signature:await loadAccountsSignature(),logo:await loadLetterLogo()});doc.save(`settlement-${settlement.id}-${String(partner.name||"partner").replace(/[^a-z0-9_-]+/gi,"-")}.pdf`);}catch(error){alert(error.message||"Unable to create partner PDF");}finally{setPrinting(false);}return;}
    setPrinting(true);
    if (partner) {
      setPartnerStatement(partner);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    } else {
      setPartnerStatement(null);
    }

    const element = document.querySelector(".settlement-print");
    if (!element) {
      setPrinting(false);
      return;
    }

    if (!partner) {
      try {
        await waitForAccountsSignature(element);
      } catch {
        alert("The accounts office signature could not load. Please refresh and try again.");
        setPrinting(false);
        return;
      }
    }

    try {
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
      const safePartnerName = partner?.name
        ?.replace(/[^a-z0-9_-]+/gi, "-")
        .replace(/^-|-$/g, "");
      pdf.save(
        partner
          ? `settlement-${settlement.invoiceNumber || "report"}-${safePartnerName || "partner"}.pdf`
          : `settlement-${settlement.invoiceNumber || "report"}.pdf`
      );
    } finally {
      setPartnerStatement(null);
      setPrinting(false);
    }
  };

  return (
    <div className="settlement-view-modal">
      <div className="settlement-view-actions no-print">
        <button onClick={onClose}>Close</button>
        <button disabled={printing} onClick={() => printSettlement()}>
          Download Full Settlement PDF
        </button>
        <button disabled={printing} onClick={()=>{try{createAccountsTeamPdf(settlement).save(`accounts-team-${settlement.id}.pdf`);}catch(error){alert(error.message || "Unable to create Accounts Team PDF");}}}>Download Accounts Team Settlement</button>
        <button disabled={printing} onClick={()=>{try{createAccountantsPdf(settlement).save(`accountants-${settlement.id}.pdf`);}catch(error){alert(error.message || "Unable to create Accountants PDF");}}}>Download Accountants Settlement</button>
        {partnerSplits.map((partner, index) => (
          <button
            key={partner.partnerId ?? `${partner.name}-${index}`}
            disabled={printing}
            onClick={() => printSettlement(partner)}
          >
            Download {partner.name || "Partner"} Statement
          </button>
        ))}
      </div>

      <div className="settlement-print">
        {partnerStatement ? (
          <>
            <div className="settlement-header">
              <img src="/east-west-logo.png" alt="EASTWEST Logistics logo" />
              <div>
                <h1>Partner Settlement Statement</h1>
                <p>EASTWEST Logistics</p>
              </div>
            </div>

            <div className="settlement-info">
              <div>
                <strong>Invoice #:</strong> {settlement.invoiceNumber || "-"}
              </div>
              <div>
                <strong>Company:</strong> {settlement.companyName || "-"}
              </div>
              <div>
                <strong>Clearance Date:</strong>{" "}
                {formatSettlementDate(settlement.settlementDate || settlement.clearedAt)}
              </div>
              <div>
                <strong>Payment Method:</strong> {settlement.paymentMethod || "-"}
              </div>
              <div>
                <strong>Partner:</strong> {partnerStatement.name || "Partner"}
              </div>
            </div>

            <h3>Settlement Summary</h3>
            <table className="settlement-table">
              <tbody>
                <tr>
                  <td>Company Generated</td>
                  <td>{partnerGross.pkr.toLocaleString()} PKR</td>
                </tr>
                <tr>
                  <td>Given to Dispatch</td>
                  <td>{dispatcherAmountPKR.toLocaleString()} PKR</td>
                </tr>
                <tr className="settlement-net-row">
                  <td>Your Partner Share</td>
                  <td>
                    {Number(partnerStatement.amountPKR || 0).toLocaleString()} PKR
                  </td>
                </tr>
              </tbody>
            </table>
          </>
        ) : (
          <>
        <div className="settlement-header">
          <img src="/east-west-logo.png" alt="EASTWEST Logistics logo" />
          <div>
            <h1>Invoice Settlement</h1>
            <p>EASTWEST Logistics</p>
          </div>
        </div>

        <div className="settlement-info">
          <div>
            <strong>Invoice #:</strong> {settlement.invoiceNumber || "-"}
          </div>
          <div>
            <strong>Company:</strong> {settlement.companyName || "-"}
          </div>
          <div>
            <strong>Cleared By:</strong> {settlement.clearedBy || "-"}
          </div>
          <div>
            <strong>Clearance Date:</strong>{" "}
            {formatSettlementDate(settlement.settlementDate || settlement.clearedAt)}
          </div>
          <div>
            <strong>Payment Method:</strong> {settlement.paymentMethod || "-"}
          </div>
        </div>

        <h3>Settlement Breakdown</h3>

        <table className="settlement-table">
          <tbody>
            <tr>
              <td>Customer payment before platform fee (USD)</td>
              <td>{invoiceAmountUSD > 0 ? `$${invoiceAmountUSD.toFixed(2)}` : "-"}</td>
            </tr>

            <tr><td>Platform Fee (USD)</td><td>${Number(settlement.platformFeeUSD||0).toFixed(2)}</td></tr>
            <tr><td>Net Received (USD)</td><td>${(invoiceAmountUSD-Number(settlement.platformFeeUSD||0)).toFixed(2)}</td></tr>
            <tr>
              <td>USD Rate</td>
              <td>{usdRate > 0 ? usdRate.toFixed(2) : "-"}</td>
            </tr>

            <tr>
              <td>Net Amount Received (PKR)</td>
              <td>{totalAmountPKR.toLocaleString()}</td>
            </tr>

            <tr>
              <td>{dispatcherLabel}</td>
              <td>{dispatcherAmountPKR.toLocaleString()}</td>
            </tr>

            <tr>
                  <td>
                    {accountsLabel}
                    {accountsPartner ? ` - deducted from ${accountsPartner.name}` : ""}
                  </td>
              <td>{partnerAccountsPKR.toLocaleString()}</td>
            </tr>

            {invoiceFeeUSD > 0 && <tr><td>Accountants - invoice fees received ({invoiceFeeUSD.toFixed(2)} USD)</td><td>{invoiceFeePKR.toLocaleString()}</td></tr>}
            <tr className="settlement-net-row">
              <td>Partner Profit</td>
              <td>{partnerProfitPKR.toLocaleString()}</td>
            </tr>
          </tbody>
        </table>

        {dispatcherSplits.length > 0 && (
          <>
            <h3>Dispatcher Split</h3>

            <table className="settlement-table">
              <thead>
                <tr>
                  <th>Dispatcher</th>
                  <th>Generated USD</th>
                  <th>Commission USD</th>
                  <th>Amount PKR</th>
                </tr>
              </thead>

              <tbody>
                {dispatcherSplits.map((dispatcher, index) => (
                  <tr key={index}>
                    <td>{dispatcher.name}</td>
                    <td>{dispatcher.generatedUSD != null ? "$"+Number(dispatcher.generatedUSD).toFixed(2)+(dispatcher.grossRatePercent===2.5?" gross ? 2.5%":" service revenue (legacy)") : "-"}</td>
                    <td>{dispatcher.commissionUSD != null ? "$"+Number(dispatcher.commissionUSD).toFixed(2) : "-"}</td>
                    <td>{Number(dispatcher.amountPKR || 0).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        <h3>Accounts Team</h3>
        <p>Deducted from partner shares: {accountsTeam.totalPKR.toLocaleString()} PKR</p>
        <h3>Accountants</h3>
        <p>Invoice fees received: {accountants.totalPKR.toLocaleString()} PKR</p>
        <table className="settlement-table"><thead><tr><th>Name</th><th>Amount PKR</th></tr></thead><tbody>
          {accountants.splits.map((row,index)=><tr key={index}><td>{row.name}</td><td>{Number(row.amountPKR).toLocaleString()}</td></tr>)}
          {accountants.unassignedPKR>0 && <tr><td>Accountants - unassigned</td><td>{accountants.unassignedPKR.toLocaleString()}</td></tr>}
        </tbody></table>
        <h3>Partner Split</h3>

        <table className="settlement-table">
          <thead>
            <tr>
              <th>Partner</th>
              <th>Percentage</th>
              <th>Amount PKR</th>
            </tr>
          </thead>

          <tbody>
            {partnerSplits.map((partner, index) => (
              <tr key={index}>
                <td>{partner.name}</td>
                <td>{partner.percent}%</td>
                <td>{Number(partner.amountPKR || 0).toLocaleString()}</td>
              </tr>
            ))}

            {partnerSplits.length === 0 && (
              <tr>
                <td colSpan="3">No partner split found.</td>
              </tr>
            )}
          </tbody>
        </table>

        {settlement.notes && (
          <div className="settlement-notes">
            <strong>Notes:</strong> {settlement.notes}
          </div>
        )}

        <div className="signature-section">
          <AccountsOfficeSignature />
        </div>
          </>
        )}
      </div>
    </div>
  );
}

export default SettlementView;