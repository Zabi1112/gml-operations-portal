import {dispatcherPool} from "../finance/dispatcherRevenue";
import DocumentEditModal from "../components/DocumentEditModal.jsx";
import { paymentFeePreview, accountsTeamSummary, accountantsSummary } from "../finance/invoiceAccountsFees.js";
import { useContext, useEffect, useState } from "react";
import axios from "axios";
import { API } from "../api";
import Layout from "../components/Layout.jsx";
import SalarySlipView from "../components/SalarySlipView.jsx";
import InvoiceView from "../components/InvoiceView.jsx";
import LoadReportView from "../components/LoadReportView.jsx";
import SettlementView from "../components/SettlementView.jsx";
import DispatcherSplitEditor from "../components/DispatcherSplitEditor.jsx";
import SettlementEditModal from "../components/SettlementEditModal.jsx";
import { allocatePartnerAmounts, defaultAccountsPartner } from "../finance/settlementAllocation.js";
import { BranchContext } from "../context/BranchContext.jsx";
import "./History.css";

const localDateInput = () => {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
};

const formatClearanceDate = (value) => {
  if (!value) return "-";
  const dateOnly = typeof value === "string" ? /^(\d{4}-\d{2}-\d{2})/.exec(value)?.[1] : null;
  const date = dateOnly ? new Date(`${dateOnly}T00:00:00`) : new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString();
};

function History() {
  const token = localStorage.getItem("token");
  const user = JSON.parse(localStorage.getItem("user"));
  const { selectedBranch } = useContext(BranchContext);

  const auth = {
    headers: { Authorization: `Bearer ${token}` }
  };

  const isAdmin = user?.role === "ADMIN";
  const canViewSettlements = isAdmin || user?.role === "MANAGER";

  const [activeTab, setActiveTab] = useState(isAdmin ? "salary" : "invoice");

  const [employees, setEmployees] = useState([]);
  const [companies, setCompanies] = useState([]);

  const [salarySlips, setSalarySlips] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loadReports, setLoadReports] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [partners, setPartners] = useState([]);
  const [dispatchers, setDispatchers] = useState([]);

  const [selectedSlip, setSelectedSlip] = useState(null);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [selectedLoadReport, setSelectedLoadReport] = useState(null);
  const [selectedSettlement, setSelectedSettlement] = useState(null);
  const [documentEdit,setDocumentEdit]=useState(null);
  const [editingSettlement, setEditingSettlement] = useState(null);

  const [correctionInvoice,setCorrectionInvoice]=useState(null);
  const [correctionReason,setCorrectionReason]=useState("");
  const [correctionBusy,setCorrectionBusy]=useState(false);
  const [correctionError,setCorrectionError]=useState("");
  const [invoiceRevisions,setInvoiceRevisions]=useState(null);
  const [editInvoiceData, setEditInvoiceData] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [savingInvoice,setSavingInvoice]=useState(false);

  const [clearInvoiceData, setClearInvoiceData] = useState(null);

  const [settlementForm, setSettlementForm] = useState({
    amountReceivedUSD: "",
    includesAccountsFee: "",
    accountantsSplits: [],
    accountsFeeReceivedUSD: "",
    paymentRequestId: "",
    usdRate: "",
    platformFeeUSD: 0,
    dispatcherPercent: "",
    dispatcherType: "PERCENTAGE",
    dispatcherSplits: [],
    accountsValue: "",
    accountsType: "PERCENTAGE",
    accountsPartnerId: "",
    paymentMethod: "",
    otherPaymentMethod: "",
    settlementDate: localDateInput(),
    notes: ""
  });

  const [salaryFilters, setSalaryFilters] = useState({ employeeId: "" });
  const [invoiceFilters, setInvoiceFilters] = useState({ companyId: "" });
  const [loadReportFilters, setLoadReportFilters] = useState({ companyId: "" });

  const loadEmployees = async () => {
    if (!selectedBranch?.id) return setEmployees([]);
    const res = await axios.get(
      `${API}/employees?branchId=${selectedBranch.id}`,
      auth
    );
    setEmployees(res.data);
  };

  const loadCompanies = async () => {
    if (!selectedBranch?.id) return setCompanies([]);
    const res = await axios.get(
      `${API}/companies?branchId=${selectedBranch.id}`,
      auth
    );
    setCompanies(res.data);
  };

  const loadSalaryHistory = async () => {
    if (!selectedBranch?.id || !isAdmin) return setSalarySlips([]);
    const params = new URLSearchParams();
    params.append("branchId", selectedBranch.id);
    if (salaryFilters.employeeId) {
      params.append("employeeId", salaryFilters.employeeId);
    }
    const res = await axios.get(
      `${API}/salary-slips?${params.toString()}`,
      auth
    );
    setSalarySlips(res.data);
  };

  const loadInvoiceHistory = async () => {
    if (!selectedBranch?.id) return setInvoices([]);
    const params = new URLSearchParams();
    params.append("branchId", selectedBranch.id);
    if (invoiceFilters.companyId) {
      params.append("companyId", invoiceFilters.companyId);
    }
    const res = await axios.get(`${API}/invoices?${params.toString()}`, auth);
    setInvoices(res.data);
  };

  const loadLoadReportHistory = async () => {
    if (!selectedBranch?.id) return setLoadReports([]);
    const params = new URLSearchParams();
    params.append("branchId", selectedBranch.id);
    if (loadReportFilters.companyId) {
      params.append("companyId", loadReportFilters.companyId);
    }
    const res = await axios.get(
      `${API}/load-reports?${params.toString()}`,
      auth
    );
    setLoadReports(res.data);
  };

  const loadSettlements = async () => {
    if (!selectedBranch?.id || !canViewSettlements) {
      setSettlements([]);
      return;
    }
    const params = new URLSearchParams();
    params.append("branchId", selectedBranch.id);
    const res = await axios.get(
      `${API}/finance/settlements?${params.toString()}`,
      auth
    );
    setSettlements(res.data);
  };

  const loadFinanceSettings = async () => {
    if (!selectedBranch?.id || !isAdmin) {
      setPartners([]);
      setDispatchers([]);
      return;
    }
    const res = await axios.get(
      `${API}/finance/settings/${selectedBranch.id}`,
      auth
    );
    const loadedPartners = res.data?.partners || [];
    setPartners(loadedPartners);
    setSettlementForm((previous) => {
      const selectedPartnerExists = loadedPartners.some(
        (partner) => String(partner.id) === String(previous.accountsPartnerId)
      );
      return {
        ...previous,
        accountsPartnerId: selectedPartnerExists
          ? previous.accountsPartnerId
          : defaultAccountsPartner(loadedPartners)
      };
    });
    setDispatchers(res.data?.dispatchers || []);
  };

  useEffect(() => {
    loadEmployees();
    loadCompanies();
    loadSalaryHistory();
    loadInvoiceHistory();
    loadLoadReportHistory();
    loadSettlements();
    loadFinanceSettings();
  }, [selectedBranch]);

  const openLoadReport = (item) => {
    setSelectedLoadReport(item.reportData);
  };

  const openClearInvoice = (invoice) => {
    setClearInvoiceData(invoice);
    setSettlementForm({
      amountReceivedUSD: invoice.outstandingAmountUSD ?? invoice.netPayable,
      includesAccountsFee: "",
      accountantsSplits: [],
      accountsFeeReceivedUSD: "",
      paymentRequestId:crypto.randomUUID(),
      usdRate: "",
    platformFeeUSD: 0,
      dispatcherPercent: selectedBranch?.dispatcherPercent ?? 25,
      dispatcherType: "PERCENTAGE",
      dispatcherSplits: [],
      accountsValue: selectedBranch?.accountsPercent ?? 10,
      accountsType: "PERCENTAGE",
      accountsPartnerId: defaultAccountsPartner(partners),
      paymentMethod: "",
      otherPaymentMethod: "",
      settlementDate: localDateInput(),
      notes: ""
    });
  };

  const closeClearInvoice = () => {
    setClearInvoiceData(null);
    setSettlementForm({
      usdRate: "",
    platformFeeUSD: 0,
      dispatcherPercent: "",
      dispatcherType: "PERCENTAGE",
      dispatcherSplits: [],
      accountsValue: "",
      accountsType: "PERCENTAGE",
      accountsPartnerId: "",
      notes: ""
    });
  };

  const submitClearInvoice = async (e) => {
    e.preventDefault();
    if (!clearInvoiceData) return;
    if (feePreview.error || accountantsError || partnerAllocationError) return alert(feePreview.error || accountantsError || partnerAllocationError);

    const splitsTotal = settlementForm.dispatcherSplits.reduce(
      (sum, s) => sum + (Number(s.amount) || 0),
      0
    );
    if (splitsTotal > dispatcherAmountPKR + 1) {
      return alert("Dispatcher split amounts cannot exceed the total dispatcher amount");
    }

    try {
      const res = await axios.post(
        `${API}/finance/clear-invoice/${clearInvoiceData.id}`,
        {
          amountReceivedUSD:Number(settlementForm.amountReceivedUSD),
          accountsFeeReceivedUSD:feePreview.feeUSD,
          accountantsSplits: settlementForm.accountantsSplits || [],
          paymentRequestId:settlementForm.paymentRequestId,
          paymentMethod:settlementForm.paymentMethod,
          otherPaymentMethod:settlementForm.otherPaymentMethod,
          settlementDate:settlementForm.settlementDate,
          usdRate: Number(settlementForm.usdRate || 0),
          platformFeeUSD: Number(settlementForm.platformFeeUSD || 0),
          dispatcherValue: Number(settlementForm.dispatcherPercent || 0),
          dispatcherType: settlementForm.dispatcherType,
          dispatcherSplits: settlementForm.dispatcherSplits,
          accountsValue: Number(settlementForm.accountsValue || 0),
          accountsType: settlementForm.accountsType,
          accountsPartnerId: settlementForm.accountsPartnerId || null,
          notes: settlementForm.notes
        },
        auth
      );

      alert("Payment recorded successfully");
      closeClearInvoice();
      loadInvoiceHistory();
      loadSettlements();

      if (res.data?.settlement) {
        setSelectedSettlement(res.data.settlement);
      }
    } catch (error) {
      alert(error.response?.data?.message || "Failed to clear invoice");
    }
  };

  const handleDeleteSalarySlip = async (slipId) => {
    if (!window.confirm("Are you sure you want to delete this salary slip? This action cannot be undone.")) return;
    try {
      await axios.delete(`${API}/salary-slips/${slipId}`, auth);
      alert("Salary slip deleted successfully");
      loadSalaryHistory();
    } catch (error) {
      alert(error.response?.data?.message || "Failed to delete salary slip");
    }
  };

  const handleDeleteInvoice = async (invoiceId) => {
    if (!window.confirm("Are you sure you want to delete this invoice? This action cannot be undone.")) return;
    try {
      await axios.delete(`${API}/invoices/${invoiceId}`, auth);
      alert("Invoice deleted successfully");
      loadInvoiceHistory();
    } catch (error) {
      alert(error.response?.data?.message || "Failed to delete invoice");
    }
  };

  const reopenInvoiceForCorrection=async event=>{
    event.preventDefault();setCorrectionBusy(true);setCorrectionError("");
    try{await axios.post(API+'/invoices/'+correctionInvoice.id+'/reopen',{reason:correctionReason},auth);setCorrectionInvoice(null);await loadInvoiceHistory();await loadSettlements();alert('Payments reversed and archived. Use Edit on the latest invoice, then record the corrected payments.');}
    catch(error){setCorrectionError(error.response?.data?.message||'Unable to reopen invoice');}finally{setCorrectionBusy(false);}
  };
  const viewInvoiceRevisions=async invoice=>{try{const {data}=await axios.get(API+'/invoices/'+invoice.id+'/revisions',auth);setInvoiceRevisions(data);}catch(error){alert(error.response?.data?.message||'Unable to load revisions');}};
  const openEditInvoice = (invoice) => {
    setEditInvoiceData(invoice);
    setEditForm({
      reason: "",
      invoiceNumber: invoice.invoiceNumber || "",
      invoiceStart: invoice.invoiceStart
        ? String(invoice.invoiceStart).slice(0, 10)
        : "",
      invoiceEnd: invoice.invoiceEnd
        ? String(invoice.invoiceEnd).slice(0, 10)
        : "",
      dueDate: invoice.dueDate ? String(invoice.dueDate).slice(0, 10) : "",
      accountNumber: invoice.accountNumber || "",
      accountTitle: invoice.accountTitle || "",
      dispatchPercent: invoice.dispatchPercent || 0,
      fixedMonthlyRate: invoice.fixedMonthlyRate || 0,
      accountsFeeWeeks: invoice.accountsFeeWeeks || 0,
      accountsFeeRate: invoice.accountsFeeRate || 0,
      discountAmount: invoice.discountAmount || 0,
      referralBonus: invoice.referralBonus || 0,
      fineAmount: invoice.fineAmount || 0,
      fineReason: invoice.fineReason || "",
      previousInvoiceAmount: invoice.previousInvoiceAmount || 0,
      includePreviousInvoiceInNet: !!invoice.includePreviousInvoiceInNet,
      notes: invoice.notes || "",
      loads: (invoice.loads || []).map((load) => ({
        ...load,
        date: load.date ? String(load.date).slice(0, 10) : "",
        pickup: load.pickup || "",
        dropoff: load.dropoff || "",
        loadAmount: load.loadAmount || 0
      })),
      truckRateBreakdown: (invoice.truckRateBreakdown || []).map((truck) => ({
        ...truck
      }))
    });
  };

  const closeEditInvoice = () => {
    setEditInvoiceData(null);
    setEditForm(null);
  };

  const updateEditLoad = (index, key, value) => {
    const updated = [...editForm.loads];
    updated[index] = { ...updated[index], [key]: value };
    setEditForm({ ...editForm, loads: updated });
  };

  const addEditLoad = () => {
    setEditForm({
      ...editForm,
      loads: [
        ...editForm.loads,
        { date: "", pickup: "", dropoff: "", loadAmount: 0 }
      ]
    });
  };

  const removeEditLoad = (index) => {
    setEditForm({
      ...editForm,
      loads: editForm.loads.filter((_, i) => i !== index)
    });
  };

  const updateEditTruckRate = (index, value) => {
    const updated = [...editForm.truckRateBreakdown];
    updated[index] = { ...updated[index], rate: value };
    setEditForm({ ...editForm, truckRateBreakdown: updated });
  };

  const submitEditInvoice = async (e) => {
    e.preventDefault();
    if (!editInvoiceData || !editForm || savingInvoice) return;

    try {
      setSavingInvoice(true);
      const payload = {
        ...editInvoiceData,
        ...editForm,
        expectedUpdatedAt: editInvoiceData.updatedAt,
        dispatchPercent: Number(editForm.dispatchPercent || 0),
        fixedMonthlyRate: Number(editForm.fixedMonthlyRate || 0),
        accountsFeeWeeks: Number(editForm.accountsFeeWeeks || 0),
        accountsFeeRate: Number(editForm.accountsFeeRate || 0),
        discountAmount: Number(editForm.discountAmount || 0),
        referralBonus: Number(editForm.referralBonus || 0),
        fineAmount: Number(editForm.fineAmount || 0),
        previousInvoiceAmount: Number(editForm.previousInvoiceAmount || 0),
        loads: editForm.loads,
        truckRateBreakdown: editForm.truckRateBreakdown.map((truck) => ({
          ...truck,
          rate: Number(truck.rate || 0)
        }))
      };

      await axios.put(`${API}/invoices/${editInvoiceData.id}`, payload, auth);
      alert("Invoice updated successfully");
      closeEditInvoice();
      loadInvoiceHistory();
    } catch (error) {
      alert(error.response?.data?.message || "Failed to update invoice");
    } finally {setSavingInvoice(false);}
  };

  const handleDeleteLoadReport = async (reportId) => {
    if (!window.confirm("Are you sure you want to delete this load report? This action cannot be undone.")) return;
    try {
      await axios.delete(`${API}/load-reports/${reportId}`, auth);
      alert("Load report deleted successfully");
      loadLoadReportHistory();
    } catch (error) {
      alert(error.response?.data?.message || "Failed to delete load report");
    }
  };

  const handleDeleteSettlement = async (settlementId) => {
    if (!window.confirm("Are you sure you want to delete this settlement? The associated invoice will be marked as not cleared. This action cannot be undone.")) return;
    try {
      await axios.delete(`${API}/finance/settlements/${settlementId}`, auth);
      alert("Settlement deleted successfully");
      loadInvoiceHistory();
      loadSettlements();
    } catch (error) {
      alert(error.response?.data?.message || "Failed to delete settlement");
    }
  };

  const findSettlementByInvoiceId = (invoiceId) => {
    return settlements.find(
      (item) => Number(item.invoiceId) === Number(invoiceId)
    );
  };

  const invoiceAmountUSD = Number(settlementForm.amountReceivedUSD || 0);
  const usdRate = Number(settlementForm.usdRate || 0);
  const invoiceAmountPKR = Math.round((invoiceAmountUSD - Number(settlementForm.platformFeeUSD || 0)) * usdRate * 100) / 100;
  const feePreview = paymentFeePreview(clearInvoiceData, settlementForm);
  const invoiceFeePKR = Math.round(feePreview.feeUSD * usdRate * 100) / 100;
  const settlementRevenuePKR = Math.round((invoiceAmountPKR - invoiceFeePKR) * 100) / 100;
  const dispatcherPercent = Number(settlementForm.dispatcherPercent || 0);
  const accountsValue = Number(settlementForm.accountsValue || 0);
  const dispatcherAmountPKR = dispatcherPool(settlementForm.dispatcherSplits,{type:settlementForm.dispatcherType,value:dispatcherPercent,rate:usdRate,revenuePKR:settlementRevenuePKR});

  const accountsAmountPKR =
    settlementForm.accountsType === "PERCENTAGE"
      ? (settlementRevenuePKR * accountsValue) / 100
      : accountsValue;
  const accountantsTotalPKR = invoiceFeePKR;
  const teamRows = settlementForm.accountantsSplits || [];
  const teamAllocatedCents = teamRows.reduce((sum, row) => sum + Math.round(Number(row.amountPKR || 0) * 100), 0);
  const accountantsError = teamRows.some(row => !row.name?.trim() || !Number.isFinite(Number(row.amountPKR)) || Number(row.amountPKR) <= 0)
    ? "Enter a name and positive amount for each Accountants row."
    : teamAllocatedCents > Math.round(accountantsTotalPKR * 100) ? "Accountants amounts exceed the total available." : "";
  let partnerProfitPKR =
    settlementRevenuePKR - dispatcherAmountPKR - accountsAmountPKR;
  let partnerAllocationError = "";
  try {
    partnerProfitPKR = allocatePartnerAmounts(
      settlementRevenuePKR,
      dispatcherAmountPKR,
      accountsAmountPKR,
      partners,
      settlementForm.accountsPartnerId
    ).partnerProfitPKR;
    if (accountsAmountPKR > 0 && !settlementForm.accountsPartnerId) {
      partnerAllocationError = "Select the partner who will pay the accounts fee.";
    }
  } catch (error) {
    partnerAllocationError = error.message;
  }

  return (
    <Layout title="History">
      {documentEdit && <DocumentEditModal key={documentEdit.type+documentEdit.record.id} {...documentEdit} employees={employees} auth={auth} onClose={()=>setDocumentEdit(null)} onSaved={async()=>{await loadSalaryHistory();await loadLoadReportHistory();}}/>}
      {correctionInvoice && <div className="settlement-modal"><div className="settlement-box"><h2>Correct invoice {correctionInvoice.invoiceNumber}</h2><p>This archives the original invoice and all its receipts, reverses their financial allocations, and reopens the invoice for editing. After editing, record the corrected payments again. This does not issue a customer refund.</p><form onSubmit={reopenInvoiceForCorrection}><label>Reason<textarea required maxLength={1000} value={correctionReason} onChange={e=>setCorrectionReason(e.target.value)}/></label>{correctionError&&<p role="alert">{correctionError}</p>}<button disabled={correctionBusy}>Archive receipts and reopen</button><button type="button" disabled={correctionBusy} onClick={()=>setCorrectionInvoice(null)}>Cancel</button></form></div></div>}
      {invoiceRevisions && <div className="settlement-modal"><div className="settlement-box"><h2>Invoice revision history</h2>{invoiceRevisions.length?invoiceRevisions.map(revision=><section key={revision.id}><p>{new Date(revision.createdAt).toLocaleString()} - {revision.reason}</p><p>Original invoice: {revision.snapshot.invoice?.invoiceNumber} | Payable: {Number(revision.snapshot.invoice?.netPayable||0).toFixed(2)} USD</p><p>Archived receipts: {(revision.snapshot.settlements||[]).length}</p><button onClick={()=>{const blob=new Blob([JSON.stringify(revision,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='invoice-revision-'+revision.id+'.json';a.click();URL.revokeObjectURL(url);}}>Download archived records</button></section>):<p>No corrections recorded.</p>}<button onClick={()=>setInvoiceRevisions(null)}>Close</button></div></div>}
      {!selectedBranch && (
        <div className="warning-message">
          Please select a branch from Dashboard first.
        </div>
      )}

      {selectedBranch && (
        <>
          <div className="history-tabs">
            {isAdmin && (
              <button
                className={activeTab === "salary" ? "active" : ""}
                onClick={() => setActiveTab("salary")}
              >
                Salary History
              </button>
            )}

            <button
              className={activeTab === "invoice" ? "active" : ""}
              onClick={() => setActiveTab("invoice")}
            >
              Invoice History
            </button>

            <button
              className={activeTab === "loadReport" ? "active" : ""}
              onClick={() => setActiveTab("loadReport")}
            >
              Load Report History
            </button>

            {canViewSettlements && (
              <button
                className={activeTab === "settlement" ? "active" : ""}
                onClick={() => setActiveTab("settlement")}
              >
                Settlement History
              </button>
            )}
          </div>

          {activeTab === "salary" && isAdmin && (
            <>
              <form
                className="history-filters"
                onSubmit={(e) => {
                  e.preventDefault();
                  loadSalaryHistory();
                }}
              >
                <select
                  value={salaryFilters.employeeId}
                  onChange={(e) =>
                    setSalaryFilters({
                      ...salaryFilters,
                      employeeId: e.target.value
                    })
                  }
                >
                  <option value="">All Staff</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} — {emp.role}
                    </option>
                  ))}
                </select>
                <button type="submit">Apply Filter</button>
              </form>

              <div className="history-table">
                <table>
                  <thead>
                    <tr>
                      <th>Staff</th>
                      <th>Type</th>
                      <th>Period</th>
                      <th>Gross PKR</th>
                      <th>Net PKR</th>
                      <th>Created</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {salarySlips.map((slip) => (
                      <tr key={slip.id}>
                        <td>{slip.employeeName}</td>
                        <td>{slip.salaryType}</td>
                        <td>
                          {new Date(slip.periodStart).toLocaleDateString()} -{" "}
                          {new Date(slip.periodEnd).toLocaleDateString()}
                        </td>
                        <td>{Number(slip.grossSalaryPKR || 0).toFixed(0)}</td>
                        <td>{Number(slip.netSalaryPKR || 0).toFixed(0)}</td>
                        <td>{new Date(slip.createdAt).toLocaleDateString()}</td>
                        <td style={{ display: "flex", gap: "5px" }}>
                          {isAdmin && <button disabled={selectedBranch?.isActive===false} onClick={()=>setDocumentEdit({type:"salary",record:slip})}>Edit</button>}
                          <button onClick={() => setSelectedSlip(slip)}>
                            View
                          </button>
                          {isAdmin && (
                            <button
                              disabled={selectedBranch?.isActive === false} className="delete-btn"
                              onClick={() => handleDeleteSalarySlip(slip.id)}
                            >
                              Delete
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {salarySlips.length === 0 && (
                      <tr>
                        <td colSpan="7">No salary history found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {activeTab === "invoice" && (
            <>
              <form
                className="history-filters"
                onSubmit={(e) => {
                  e.preventDefault();
                  loadInvoiceHistory();
                }}
              >
                <select
                  value={invoiceFilters.companyId}
                  onChange={(e) =>
                    setInvoiceFilters({
                      ...invoiceFilters,
                      companyId: e.target.value
                    })
                  }
                >
                  <option value="">All Companies</option>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.companyName}
                    </option>
                  ))}
                </select>
                <button type="submit">Apply Filter</button>
              </form>

              <div className="history-table">
                <table>
                  <thead>
                    <tr>
                      <th>Invoice #</th>
                      <th>Company</th>
                      <th>Billing</th>
                      <th>Period</th>
                      <th>Trucks</th>
                      <th>Net Payable</th>
                      <th>Status</th>
                      <th>Created</th>
                      <th>View</th>
                      {canViewSettlements && <th>Settlement</th>}
                      {isAdmin && <th>Clear</th>}
                      {isAdmin && <th>Delete</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((invoice) => {
                      const settlement = findSettlementByInvoiceId(invoice.id);
                      const carriesForwardFromInvoice = invoices.some(
                        (candidate) =>
                          Number(candidate.id) !== Number(invoice.id) &&
                          Array.isArray(candidate.carryForward) &&
                          candidate.carryForward.some(
                            (item) =>
                              Number(item.invoiceId) === Number(invoice.id) &&
                              Number(item.amountUSD) > 0
                          )
                      );
                      const canEditInvoice =
                        !invoice.balanceTransferredToInvoiceId &&
                        !carriesForwardFromInvoice &&
                        !settlement &&
                        Number(invoice.receivedAmountUSD || 0) === 0 &&
                        !["PARTIAL", "PAID", "CARRIED_FORWARD"].includes(
                          invoice.paymentStatus
                        );
                      return (
                        <tr key={invoice.id}>
                          <td>{invoice.invoiceNumber || "-"}</td>
                          <td>{invoice.companyName || "-"}</td>
                          <td>{invoice.billingType}</td>
                          <td>
                            {new Date(invoice.invoiceStart).toLocaleDateString()} -{" "}
                            {new Date(invoice.invoiceEnd).toLocaleDateString()}
                          </td>
                          <td>{invoice.truckNumbers || "-"}</td>
                          <td>
                            ${Number(invoice.netPayable || 0).toFixed(2)}
                            <small style={{display:"block"}}>
                              Paid: ${Number(invoice.receivedAmountUSD || 0).toFixed(2)}
                              {invoice.paymentStatus === "CARRIED_FORWARD" && <span style={{display:"block"}}>Balance is on {invoice.paymentTargetInvoiceNumber || "the latest invoice"}. Record further payments there.</span>}
                              {" · "}Due: ${Number(invoice.outstandingAmountUSD ?? invoice.netPayable).toFixed(2)}
                            </small>
                          </td>
                          <td>
                            {invoice.isCleared ? (
                              <span className="status-cleared">{invoice.balanceTransferredToInvoiceId ? "Carried forward" : "Paid"}</span>
                            ) : (
                              <span className="status-pending">{invoice.paymentStatus === "CARRIED_FORWARD" ? "Carried forward" : invoice.paymentStatus === "PARTIAL" ? "Partially paid" : "Pending"}</span>
                            )}
                            {Number(invoice.overpaymentCreditUSD)>0&&<p>Credit for review: ${Number(invoice.overpaymentCreditUSD).toFixed(2)}</p>}
                            {isAdmin && invoice.canRecordPayment && invoice.accountsFeePendingUSD > 0 && (
                              <p>Accounts fees pending: {Number(invoice.accountsFeePendingUSD).toFixed(2)} USD</p>
                            )}
                          </td>
                          <td>
                            {new Date(invoice.createdAt).toLocaleDateString()}
                          </td>
                          <td style={{ display: "flex", gap: "5px" }}>
                            <button onClick={() => setSelectedInvoice(invoice)}>
                              View / Download
                            </button>
                            {isAdmin && <button onClick={()=>viewInvoiceRevisions(invoice)}>Revision history</button>}
                            {isAdmin && !canEditInvoice && invoice.paymentStatus!=="CARRIED_FORWARD" && <button disabled={selectedBranch?.isActive===false} onClick={()=>{setCorrectionInvoice(invoice);setCorrectionReason("");setCorrectionError("");}}>Reverse payments</button>}
                            {isAdmin && (
                              <button disabled={selectedBranch?.isActive === false} onClick={() => openEditInvoice(invoice)}>
                                Edit
                              </button>
                            )}
                          </td>
                          {canViewSettlements && (
                            <td>
                              {settlement && !invoice.balanceTransferredToInvoiceId ? (
                                <button
                                  onClick={() => {
                                    if (!settlement) {
                                      alert("Settlement not found. Please refresh history.");
                                      return;
                                    }
                                    setSelectedSettlement(settlement);
                                  }}
                                >
                                  View Settlement
                                </button>
                              ) : (
                                "-"
                              )}
                            </td>
                          )}
                          {isAdmin && (
                            <td>
                              <button
                                className={invoice.canRecordPayment === false || invoice.isCleared ? "disabled-btn" : ""}
                                disabled={invoice.canRecordPayment === false || invoice.isCleared || selectedBranch?.isActive === false}
                                onClick={() => openClearInvoice(invoice)}
                              >
                                {invoice.paymentStatus === "CARRIED_FORWARD" ? "Use latest invoice" : invoice.isCleared ? "Paid" : "Record payment"}
                              </button>
                            </td>
                          )}
                          {isAdmin && (
                            <td>
                              <button
                                disabled={selectedBranch?.isActive === false} className="delete-btn"
                                onClick={() => handleDeleteInvoice(invoice.id)}
                              >
                                Delete
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                    {invoices.length === 0 && (
                      <tr>
                        <td colSpan={isAdmin ? "12" : "9"}>
                          No invoice history found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {activeTab === "loadReport" && (
            <>
              <form
                className="history-filters"
                onSubmit={(e) => {
                  e.preventDefault();
                  loadLoadReportHistory();
                }}
              >
                <select
                  value={loadReportFilters.companyId}
                  onChange={(e) =>
                    setLoadReportFilters({
                      ...loadReportFilters,
                      companyId: e.target.value
                    })
                  }
                >
                  <option value="">All Companies</option>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.companyName}
                    </option>
                  ))}
                </select>
                <button type="submit">Apply Filter</button>
              </form>

              <div className="history-table">
                <table>
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Company</th>
                      <th>Truck</th>
                      <th>Period</th>
                      <th>Loads</th>
                      <th>Total Gross</th>
                      <th>Created</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadReports.map((item) => (
                      <tr key={item.id}>
                        <td>{item.reportTitle}</td>
                        <td>{item.companyName || "-"}</td>
                        <td>{item.truckNumber || "-"}</td>
                        <td>
                          {new Date(item.periodStart).toLocaleDateString()} -{" "}
                          {new Date(item.periodEnd).toLocaleDateString()}
                        </td>
                        <td>{item.totalLoads}</td>
                        <td>${Number(item.totalGross || 0).toFixed(2)}</td>
                        <td>{new Date(item.createdAt).toLocaleDateString()}</td>
                        <td style={{ display: "flex", gap: "5px" }}>
                          {isAdmin && <button disabled={selectedBranch?.isActive===false} onClick={()=>setDocumentEdit({type:"report",record:item})}>Edit</button>}
                          <button onClick={() => openLoadReport(item)}>
                            View
                          </button>
                          {isAdmin && (
                            <button
                              disabled={selectedBranch?.isActive === false} className="delete-btn"
                              onClick={() => handleDeleteLoadReport(item.id)}
                            >
                              Delete
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {loadReports.length === 0 && (
                      <tr>
                        <td colSpan="8">No load report history found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {activeTab === "settlement" && canViewSettlements && (
            <div className="history-table">
              <table>
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Company</th>
                    <th>Payment USD</th><th>Platform Fee USD</th>
                    <th>USD Rate</th>
                    <th>Net Received PKR</th>
                    <th>Dispatcher</th>
                    <th>Accounts Team</th>
                    <th>Accountants</th>
                    <th>Partner Profit</th>
                    <th>Cleared By</th>
                    <th>Payment Method</th>
                    <th>Cleared Date</th>
                    {isAdmin && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {settlements.map((settlement) => (
                    <tr key={settlement.id}>
                      <td>{settlement.invoiceNumber || "-"}</td>
                      <td>{settlement.companyName || "-"}</td>
                      <td>
                        {Number(settlement.invoiceAmountUSD || 0) > 0
                          ? `$${Number(settlement.invoiceAmountUSD).toFixed(2)}`
                          : "-"}
                      </td>
                      <td>${Number(settlement.platformFeeUSD||0).toFixed(2)}</td>
                      <td>
                        {Number(settlement.usdRate || 0) > 0
                          ? Number(settlement.usdRate).toFixed(2)
                          : "-"}
                      </td>
                      <td>
                        {Number(settlement.totalAmountPKR || 0).toLocaleString()}
                      </td>
                      <td>
                        {Number(settlement.dispatcherAmountPKR || 0).toLocaleString()}
                      </td>
                      <td>
                        {accountsTeamSummary(settlement).totalPKR.toLocaleString()}
                      </td>
                      <td>{accountantsSummary(settlement).totalPKR.toLocaleString()}
                      </td>
                      <td>
                        {Number(settlement.partnerProfitPKR || 0).toLocaleString()}
                      </td>
                      <td>{settlement.clearedBy || "-"}</td>
                      <td>{settlement.paymentMethod || "-"}</td>
                      <td>
                        {formatClearanceDate(settlement.settlementDate || settlement.clearedAt || settlement.createdAt)}
                      </td>
                      {isAdmin && (
                        <td style={{ display: "flex", gap: "5px" }}>
                          <button onClick={() => setSelectedSettlement(settlement)}>
                            View / Print
                          </button>
                          <button disabled={selectedBranch?.isActive === false} onClick={() => setEditingSettlement(settlement)}>
                            Edit Settlement
                          </button>
                          <button
                            disabled={selectedBranch?.isActive === false} className="delete-btn"
                            onClick={() => handleDeleteSettlement(settlement.id)}
                          >
                            Delete
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                  {settlements.length === 0 && (
                    <tr>
                      <td colSpan={isAdmin ? 14 : 13}>No settlement history found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {clearInvoiceData && (
            <div className="settlement-modal">
              <div className="settlement-box">
                <h2>Record Invoice Payment</h2>
                <p>Outstanding: ${Number(clearInvoiceData.outstandingAmountUSD ?? clearInvoiceData.netPayable).toFixed(2)}</p>
                <p>Only this payment is settled. Any unpaid amount stays pending for the next invoice.</p>

                <p>
                  <strong>Invoice:</strong>{" "}
                  {clearInvoiceData.invoiceNumber || "-"}
                </p>
                <p>
                  <strong>Company:</strong>{" "}
                  {clearInvoiceData.companyName || "-"}
                </p>
                <p>
                  <strong>Payment Amount USD:</strong> $
                  {invoiceAmountUSD.toFixed(2)}
                </p>

                <form onSubmit={submitClearInvoice}>
                  <div className="payment-details-fields">
                    <div className="form-group">
                      <label htmlFor="payment-method">Payment method</label>
                      <select
                        id="payment-method"
                        value={settlementForm.paymentMethod}
                        onChange={e => setSettlementForm({
                          ...settlementForm,
                          paymentMethod: e.target.value,
                          otherPaymentMethod: ""
                        })}
                        required
                      >
                        <option value="">Select payment method</option>
                        <option value="Remitly">Remitly</option>
                        <option value="Wire Transfer">Wire Transfer</option>
                        <option value="PayPal">PayPal</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label htmlFor="clearance-date">Clearance date</label>
                      <input
                        id="clearance-date"
                        type="date"
                        value={settlementForm.settlementDate}
                        onChange={e => setSettlementForm({
                          ...settlementForm,
                          settlementDate: e.target.value
                        })}
                        required
                      />
                    </div>
                    {settlementForm.paymentMethod === "Other" && (
                      <div className="form-group">
                        <label htmlFor="other-payment-method">Other payment method</label>
                        <input
                          id="other-payment-method"
                          value={settlementForm.otherPaymentMethod}
                          onChange={e => setSettlementForm({
                            ...settlementForm,
                            otherPaymentMethod: e.target.value
                          })}
                          maxLength={100}
                          required
                        />
                      </div>
                    )}
                  </div>
                  <div className="form-group">
                <label>Platform fee deducted (USD)<input type="number" min="0" step="0.01" value={settlementForm.platformFeeUSD??0} onChange={e=>setSettlementForm({...settlementForm,platformFeeUSD:e.target.value})}/></label><p>Platform fees reduce settlement revenue, not the payment credited to the invoice.</p>
                <label>Customer payment before platform fee (USD)<input type="number" min="0.01" step="0.01" max={clearInvoiceData.outstandingAmountUSD ?? clearInvoiceData.netPayable} required value={settlementForm.amountReceivedUSD} onChange={e=>setSettlementForm({...settlementForm,amountReceivedUSD:e.target.value})}/></label>
                  </div>
                  {feePreview.pendingUSD > 0 && (
                    <div className="payment-details-fields">
                      <p><strong>Accounts fees pending (including previous invoices):</strong> {feePreview.pendingUSD.toFixed(2)} USD</p>
                      {feePreview.full ? (
                        <p>Full clearance includes all pending accounts fees.</p>
                      ) : (
                        <>
                          <div className="form-group">
                            <label htmlFor="includes-accounts-fee">Does this partial payment include accounts fees?</label>
                            <select id="includes-accounts-fee" value={settlementForm.includesAccountsFee}
                              onChange={e => setSettlementForm({...settlementForm, includesAccountsFee:e.target.value, accountsFeeReceivedUSD:""})} required>
                              <option value="">Select an option</option><option value="no">No</option><option value="yes">Yes</option>
                            </select>
                          </div>
                          {settlementForm.includesAccountsFee === "yes" && (
                            <div className="form-group">
                              <label htmlFor="accounts-fee-received">Accounts fee received (USD)</label>
                              <input id="accounts-fee-received" type="number" min="0.01" step="0.01"
                                max={Math.min(feePreview.pendingUSD, invoiceAmountUSD)} required
                                value={settlementForm.accountsFeeReceivedUSD}
                                onChange={e => setSettlementForm({...settlementForm, accountsFeeReceivedUSD:e.target.value})}/>
                            </div>
                          )}
                        </>
                      )}
                      <p>Accounts fees remaining after this payment: {Math.max(0, feePreview.pendingUSD-feePreview.feeUSD).toFixed(2)} USD</p>
                    </div>
                  )}
                  {feePreview.error && <p className="warning-message" role="alert">{feePreview.error}</p>}
                  <div className="form-group">
                    <label>USD Rate</label>
                    <input
                      type="number"
                      value={settlementForm.usdRate}
                      onChange={(e) =>
                        setSettlementForm({
                          ...settlementForm,
                          usdRate: e.target.value
                        })
                      }
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Dispatcher Payment Type</label>
                    <DispatcherSplitEditor
                      dispatchers={dispatchers}
                      dispatcherType={settlementForm.dispatcherType}
                      dispatcherValue={settlementForm.dispatcherPercent}
                      onDispatcherTypeChange={(type) =>
                        setSettlementForm({ ...settlementForm, dispatcherType: type })
                      }
                      onDispatcherValueChange={(value) =>
                        setSettlementForm({ ...settlementForm, dispatcherPercent: value })
                      }
                      dispatcherAmount={dispatcherAmountPKR}
                      usdRate={usdRate} revenuePKR={settlementRevenuePKR}
                      splits={settlementForm.dispatcherSplits}
                      onSplitsChange={(splits) =>
                        setSettlementForm({ ...settlementForm, dispatcherSplits: splits })
                      }
                      formatCurrency={(v) => Number(v || 0).toLocaleString()}
                    />
                  </div>

                  <div className="form-group">
                    <label>Partner-funded Accounts Allocation Type</label>
                    <div style={{ display: "flex", gap: "15px", marginBottom: "10px" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                        <input
                          type="radio"
                          name="accountsType"
                          value="PERCENTAGE"
                          checked={settlementForm.accountsType === "PERCENTAGE"}
                          onChange={(e) =>
                            setSettlementForm({
                              ...settlementForm,
                              accountsType: e.target.value,
                              accountsValue: ""
                            })
                          }
                        />
                        Percentage (%)
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                        <input
                          type="radio"
                          name="accountsType"
                          value="ABSOLUTE"
                          checked={settlementForm.accountsType === "ABSOLUTE"}
                          onChange={(e) =>
                            setSettlementForm({
                              ...settlementForm,
                              accountsType: e.target.value,
                              accountsValue: ""
                            })
                          }
                        />
                        Absolute (PKR)
                      </label>
                    </div>
                  </div>

                  <div className="form-group">
                    <label>
                      Accounts{" "}
                      {settlementForm.accountsType === "PERCENTAGE" ? "(%)" : "(PKR)"}
                    </label>
                    <input
                      type="number"
                      value={settlementForm.accountsValue}
                      onChange={(e) =>
                        setSettlementForm({
                          ...settlementForm,
                          accountsValue: e.target.value
                        })
                      }
                      placeholder={
                        settlementForm.accountsType === "PERCENTAGE"
                          ? "Enter percentage (e.g., 10)"
                          : "Enter amount in PKR"
                      }
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Deduct Partner-funded Accounts Allocation From *</label>
                    <select
                      value={settlementForm.accountsPartnerId}
                      onChange={(e) =>
                        setSettlementForm({
                          ...settlementForm,
                          accountsPartnerId: e.target.value
                        })
                      }
                      required={accountsAmountPKR > 0}
                    >
                      <option value="">Select partner</option>
                      {partners.map((partner) => (
                        <option key={partner.id} value={partner.id}>
                          {partner.name} ({partner.percent}%)
                        </option>
                      ))}
                    </select>
                  </div>
                  {partnerAllocationError && (
                    <p className="warning-message" role="alert">
                      {partnerAllocationError}
                    </p>
                  )}

                  <fieldset>
                    <legend>Accountants (invoice fees only)</legend>
                    <p>Total invoice fees received by Accountants: {accountantsTotalPKR.toLocaleString()} PKR</p>
                    <p>Assign invoice fee receipts by name and amount. The Accounts Team deduction from partner shares is separate.</p>
                    {teamRows.map((row,index) => (
                      <div className="payment-details-fields" key={index}>
                        <label>Name<input aria-label={'Accountant name ' + (index+1)} value={row.name} maxLength={100} required
                          onChange={e=>setSettlementForm({...settlementForm,accountantsSplits:teamRows.map((item,i)=>i===index?{...item,name:e.target.value}:item)})}/></label>
                        <label>Amount PKR<input aria-label={'Accountant amount ' + (index+1)} type="number" min="0.01" step="0.01" required value={row.amountPKR}
                          onChange={e=>setSettlementForm({...settlementForm,accountantsSplits:teamRows.map((item,i)=>i===index?{...item,amountPKR:e.target.value}:item)})}/></label>
                        <button type="button" onClick={()=>setSettlementForm({...settlementForm,accountantsSplits:teamRows.filter((_,i)=>i!==index)})}>Remove</button>
                      </div>
                    ))}
                    <button type="button" onClick={()=>setSettlementForm({...settlementForm,accountantsSplits:[...teamRows,{name:"",amountPKR:""}]})}>Add accountant</button>
                    <p>Assigned: {(teamAllocatedCents/100).toLocaleString()} PKR | Unassigned: {(accountantsTotalPKR-teamAllocatedCents/100).toLocaleString()} PKR</p>
                    {accountantsError && <p className="warning-message" role="alert">{accountantsError}</p>}
                  </fieldset>
                  <div className="settlement-summary">
                    <p>
                      <strong>Invoice PKR:</strong>{" "}
                      {invoiceAmountPKR.toLocaleString()}
                    </p>
                    <p><strong>Invoice fee to Accountants:</strong> {invoiceFeePKR.toLocaleString()} PKR ({feePreview.feeUSD.toFixed(2)} USD)</p>
                    <p><strong>Platform fee:</strong> {Number(settlementForm.platformFeeUSD||0).toFixed(2)} USD</p>
                    <p><strong>Revenue for settlement:</strong> {settlementRevenuePKR.toLocaleString()} PKR</p>
                    <p>
                      <strong>Dispatcher Amount:</strong>{" "}
                      {dispatcherAmountPKR.toLocaleString()}
                    </p>
                    <p>
                      <strong>Accounts Team (deducted from partner share):</strong>{" "}
                      {accountsAmountPKR.toLocaleString()}
                    </p>
                    <p>
                      <strong>Accountants total:</strong> {accountantsTotalPKR.toLocaleString()} PKR
                    </p>
                    <p>
                      <strong>Partner Profit:</strong>{" "}
                      {partnerProfitPKR.toLocaleString()}
                    </p>
                  </div>

                  <div className="form-group">
                    <label>Notes</label>
                    <input
                      value={settlementForm.notes}
                      onChange={(e) =>
                        setSettlementForm({
                          ...settlementForm,
                          notes: e.target.value
                        })
                      }
                    />
                  </div>

                  <div className="settlement-actions">
                    <button type="submit" disabled={Boolean(feePreview.error || accountantsError || partnerAllocationError)}>Record payment</button>
                    <button type="button" onClick={closeClearInvoice}>
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {editForm && editInvoiceData && (
            <div className="settlement-modal">
              <div className="settlement-box wide-box">
                <h2>Edit Invoice</h2><p>Recorded payments stay intact. Changes are archived, and later carried-forward balances are updated. Any excess payment is shown as credit for review; it is not automatically refunded or applied elsewhere.</p>

                <p>
                  <strong>Company:</strong>{" "}
                  {editInvoiceData.companyName || "-"}
                </p>

                <form onSubmit={submitEditInvoice}>
                  <div className="form-group">
                    <label>Invoice Number</label>
                    <input
                      value={editForm.invoiceNumber}
                      onChange={(e) =>
                        setEditForm({ ...editForm, invoiceNumber: e.target.value })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Invoice Start</label>
                    <input
                      type="date"
                      value={editForm.invoiceStart}
                      onChange={(e) =>
                        setEditForm({ ...editForm, invoiceStart: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Invoice End</label>
                    <input
                      type="date"
                      value={editForm.invoiceEnd}
                      onChange={(e) =>
                        setEditForm({ ...editForm, invoiceEnd: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Due Date</label>
                    <input
                      type="date"
                      value={editForm.dueDate}
                      onChange={(e) =>
                        setEditForm({ ...editForm, dueDate: e.target.value })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Account Number</label>
                    <input
                      value={editForm.accountNumber}
                      onChange={(e) =>
                        setEditForm({ ...editForm, accountNumber: e.target.value })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Account Title</label>
                    <input
                      value={editForm.accountTitle}
                      onChange={(e) =>
                        setEditForm({ ...editForm, accountTitle: e.target.value })
                      }
                    />
                  </div>

                  {editInvoiceData.billingType === "PERCENTAGE" && (
                    <>
                      <div className="form-group">
                        <label>Dispatch Percentage %</label>
                        <input
                          type="number" step="0.01" min="0"
                          value={editForm.dispatchPercent}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              dispatchPercent: e.target.value
                            })
                          }
                        />
                      </div>

                      <div className="edit-loads-block">
                        <label>Loads</label>

                        {editForm.loads.map((load, index) => (
                          <div className="edit-load-row" key={index}>
                            <input
                              type="date"
                              value={load.date}
                              onChange={(e) =>
                                updateEditLoad(index, "date", e.target.value)
                              }
                            />
                            <input
                              placeholder="Pickup"
                              value={load.pickup}
                              onChange={(e) =>
                                updateEditLoad(index, "pickup", e.target.value)
                              }
                            />
                            <input
                              placeholder="Drop-off"
                              value={load.dropoff}
                              onChange={(e) =>
                                updateEditLoad(index, "dropoff", e.target.value)
                              }
                            />
                            <input
                              type="number"
                              placeholder="Amount $"
                              value={load.loadAmount}
                              onChange={(e) =>
                                updateEditLoad(index, "loadAmount", e.target.value)
                              }
                            />
                            <button
                              type="button"
                              onClick={() => removeEditLoad(index)}
                            >
                              Remove
                            </button>
                          </div>
                        ))}

                        <button type="button" onClick={addEditLoad}>
                          Add Load
                        </button>
                      </div>
                    </>
                  )}

                  {editInvoiceData.billingType === "FIXED" && (
                    <>
                      <div className="form-group">
                        <label>Fixed Monthly Rate / Truck $</label>
                        <input
                          type="number" step="0.01" min="0"
                          value={editForm.fixedMonthlyRate}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              fixedMonthlyRate: e.target.value
                            })
                          }
                        />
                      </div>

                      {editForm.truckRateBreakdown.length > 0 && (
                        <div className="edit-loads-block">
                          <label>Truck Rates</label>

                          {editForm.truckRateBreakdown.map((truck, index) => (
                            <div className="edit-load-row" key={index}>
                              <span>{truck.truckNumber || "-"}</span>
                              <input
                                type="number" step="0.01" min="0"
                                value={truck.rate}
                                onChange={(e) =>
                                  updateEditTruckRate(index, e.target.value)
                                }
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}

                  <div className="form-group">
                    <label>Accounts Fee Weeks</label>
                    <input
                      type="number" step="0.01" min="0"
                      value={editForm.accountsFeeWeeks}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          accountsFeeWeeks: e.target.value
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Accounts Fee Rate / Week $</label>
                    <input
                      type="number" step="0.01" min="0"
                      value={editForm.accountsFeeRate}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          accountsFeeRate: e.target.value
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Discount $</label>
                    <input
                      type="number" step="0.01" min="0"
                      value={editForm.discountAmount}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          discountAmount: e.target.value
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Referral Bonus $</label>
                    <input
                      type="number" step="0.01" min="0"
                      value={editForm.referralBonus}
                      onChange={(e) =>
                        setEditForm({ ...editForm, referralBonus: e.target.value })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Fine $</label>
                    <input
                      type="number" step="0.01" min="0"
                      value={editForm.fineAmount}
                      onChange={(e) =>
                        setEditForm({ ...editForm, fineAmount: e.target.value })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Fine Reason</label>
                    <input
                      value={editForm.fineReason}
                      onChange={(e) =>
                        setEditForm({ ...editForm, fineReason: e.target.value })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Previous Invoice Amount $ (calculated from earlier invoices)</label>
                    <input
                      type="number"
                      readOnly
                      readOnly value={editForm.previousInvoiceAmount}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          previousInvoiceAmount: e.target.value
                        })
                      }
                    />
                  </div>

                  <div className="form-group checkbox-group">
                    <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <input
                        type="checkbox"
                        disabled
                        disabled checked={editForm.includePreviousInvoiceInNet}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            includePreviousInvoiceInNet: e.target.checked
                          })
                        }
                      />
                      Add Previous Invoice To Net
                    </label>
                  </div>

                  <div className="form-group">
                    <label>Notes</label>
                    <input
                      value={editForm.notes}
                      onChange={(e) =>
                        setEditForm({ ...editForm, notes: e.target.value })
                      }
                    />
                  </div>

                  <div className="settlement-actions">
                    <label>Correction reason<textarea required maxLength={800} value={editForm.reason} onChange={e=>setEditForm({...editForm,reason:e.target.value})}/></label>
                    <button type="submit" disabled={savingInvoice}>{savingInvoice?"Saving?":"Save Changes"}</button>
                    <button type="button" disabled={savingInvoice} onClick={closeEditInvoice}>
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {selectedSlip && (
            <SalarySlipView
              slip={selectedSlip}
              onClose={() => setSelectedSlip(null)}
            />
          )}

          {selectedInvoice && (
            <InvoiceView
              invoice={selectedInvoice}
              paymentSettlements={canViewSettlements ? settlements : []}
              onClose={() => setSelectedInvoice(null)}
            />
          )}

          {selectedLoadReport && (
            <LoadReportView
              report={selectedLoadReport}
              onClose={() => setSelectedLoadReport(null)}
            />
          )}

          {selectedSettlement && (
            <SettlementView
              settlement={selectedSettlement}
              onClose={() => setSelectedSettlement(null)}
            />
          )}

          {editingSettlement && (
            <SettlementEditModal
              settlement={editingSettlement}
              dispatchers={dispatchers}
              partners={partners}
              auth={auth}
              onClose={() => setEditingSettlement(null)}
              onSaved={() => {
                setEditingSettlement(null);
                setSelectedSettlement(null);
                loadSettlements();
                loadInvoiceHistory();
              }}
            />
          )}
        </>
      )}
    </Layout>
  );
}

export default History;