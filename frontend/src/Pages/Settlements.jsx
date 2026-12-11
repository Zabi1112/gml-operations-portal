import {dispatcherPool} from "../finance/dispatcherRevenue";
import {accountsTeamSummary, accountantsSummary} from "../finance/invoiceAccountsFees.js";
import { useState, useEffect, useContext } from "react";
import axios from "axios";
import { BranchContext } from "../context/BranchContext";
import { API } from "../api";
import DispatcherSplitEditor from "../components/DispatcherSplitEditor";
import SettlementEditModal from "../components/SettlementEditModal";
import {
  allocatePartnerAmounts,
  defaultAccountsPartner
} from "../finance/settlementAllocation";
import "./Settlements.css";
import Layout from "../components/Layout.jsx";

const Settlements = () => {
  const { selectedBranch } = useContext(BranchContext);
  const token = localStorage.getItem("token");
  const user = JSON.parse(localStorage.getItem("user"));
  const isAdmin = user?.role === "ADMIN";
  const auth = { headers: { Authorization: `Bearer ${token}` } };

  const emptyForm = {
    totalAmountPKR: "",
    totalAmountUSD: "",
    dollarRate: "",
    platformFeeUSD: 0,
    dispatcherValue: "",
    dispatcherType: "PERCENTAGE",
    dispatcherSplits: [],
    accountsValue: "",
    accountsType: "PERCENTAGE",
    accountsPartnerId: "",
    companyName: "",
    settlementDate: new Date().toISOString().split("T")[0],
    notes: ""
  };

  const emptyLoanForm = {
    lenderPartnerId: "",
    borrowerPartnerId: "",
    amount: "",
    note: "",
    loanDate: new Date().toISOString().split("T")[0]
  };

  const emptyRepaymentForm = {
    amount: "",
    note: "",
    paidDate: new Date().toISOString().split("T")[0]
  };

  const [activeSection, setActiveSection] = useState("settlements");
  const [settlements, setSettlements] = useState([]);
  const [partners, setPartners] = useState([]);
  const [dispatchers, setDispatchers] = useState([]);
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingSettlement, setEditingSettlement] = useState(null);
  const [showLoanForm, setShowLoanForm] = useState(false);
  const [formData, setFormData] = useState(emptyForm);
  const [loanForm, setLoanForm] = useState(emptyLoanForm);
  const [repaymentForm, setRepaymentForm] = useState(emptyRepaymentForm);
  const [selectedLoan, setSelectedLoan] = useState(null); // loan to add repayment to
  const [expandedLoan, setExpandedLoan] = useState(null); // loan to view repayments
  const [editingLoanId, setEditingLoanId] = useState(null);
  const [editingRepaymentId, setEditingRepaymentId] = useState(null);

  const [calculatedAmounts, setCalculatedAmounts] = useState({
    dispatcherAmount: 0,
    accountsAmount: 0,
    partnerProfit: 0,
    partnerSplits: []
  });
  const [allocationError, setAllocationError] = useState("");

  useEffect(() => {
    if (selectedBranch?.id) {
      fetchSettlements();
      if (isAdmin) {
        fetchPartners();
        fetchLoans();
      }
    } else {
      setSettlements([]);
      setPartners([]);
      setLoans([]);
    }
  }, [selectedBranch]);

  useEffect(() => {
    calculateAmounts();
  }, [formData, partners]);

  const fetchSettlements = async () => {
    try {
      setLoading(true);
      const response = await axios.get(
        `${API}/finance/settlements?branchId=${selectedBranch.id}`,
        auth
      );
      setSettlements(response.data || []);
    } catch (error) {
      console.error("Error fetching settlements:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPartners = async () => {
    try {
      const response = await axios.get(
        `${API}/finance/settings/${selectedBranch.id}`,
        auth
      );
      const fetchedPartners = response.data?.partners || [];
      setPartners(fetchedPartners);
      setFormData((previous) => {
        const selectedPartnerExists = fetchedPartners.some(
          (partner) => String(partner.id) === String(previous.accountsPartnerId)
        );
        return {
          ...previous,
          accountsPartnerId: selectedPartnerExists
            ? previous.accountsPartnerId
            : defaultAccountsPartner(fetchedPartners)
        };
      });
      setDispatchers(response.data?.dispatchers || []);
    } catch (error) {
      console.error("Error fetching partners:", error);
    }
  };

  const fetchLoans = async () => {
    try {
      const response = await axios.get(
        `${API}/finance/loans?branchId=${selectedBranch.id}`,
        auth
      );
      setLoans(response.data || []);
    } catch (error) {
      console.error("Error fetching loans:", error);
    }
  };

  const calculateAmounts = () => {
    const totalAmount = Number(formData.totalAmountPKR) || 0;
    const dispatcherValue = Number(formData.dispatcherValue) || 0;
    const accountsValue = Number(formData.accountsValue) || 0;

    const dispatcherAmount = dispatcherPool(formData.dispatcherSplits,{type:formData.dispatcherType,value:dispatcherValue,rate:formData.dollarRate,revenuePKR:totalAmount});
    const accountsAmount =
      formData.accountsType === "PERCENTAGE"
        ? (totalAmount * accountsValue) / 100
        : accountsValue;

    try {
      const allocation = allocatePartnerAmounts(
        totalAmount,
        dispatcherAmount,
        accountsAmount,
        partners,
        formData.accountsPartnerId
      );
      setAllocationError(
        accountsAmount > 0 && !formData.accountsPartnerId
          ? "Select the partner who will pay the accounts fee."
          : ""
      );
      setCalculatedAmounts({
        dispatcherAmount,
        accountsAmount,
        partnerProfit: allocation.partnerProfitPKR,
        partnerSplits: allocation.partnerSplits
      });
    } catch (error) {
      setAllocationError(error.message);
      setCalculatedAmounts({
        dispatcherAmount,
        accountsAmount,
        partnerProfit: totalAmount - dispatcherAmount - accountsAmount,
        partnerSplits: []
      });
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const updated = { ...prev, [name]: value };
      const rate = Number(updated.dollarRate) || 0;
      if (rate > 0) {
        if(name==='totalAmountPKR') updated.totalAmountUSD=(Number(value||0)/rate+Number(updated.platformFeeUSD||0)).toFixed(2);
        else if(['totalAmountUSD','dollarRate','platformFeeUSD'].includes(name)) updated.totalAmountPKR=((Number(updated.totalAmountUSD||0)-Number(updated.platformFeeUSD||0))*rate).toFixed(2);
      }
      return updated;
    });
  };

  const handleAccountsTypeChange = (e) => {
    setFormData((prev) => ({ ...prev, accountsType: e.target.value, accountsValue: "" }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedBranch?.id) return alert("Please select a branch first.");
    if (!formData.totalAmountPKR || Number(formData.totalAmountPKR) <= 0)
      return alert("Please enter a valid total amount");
    if (formData.dispatcherValue === "") return alert("Please enter dispatcher amount");
    if (formData.accountsValue === "") return alert("Please enter accounts value");
    if (Number(formData.accountsValue) > 0 && !formData.accountsPartnerId) {
      return alert("Please select the partner who will pay the accounts fee");
    }

    const splitsTotal = formData.dispatcherSplits.reduce(
      (sum, s) => sum + (Number(s.amount) || 0),
      0
    );
    if (splitsTotal > calculatedAmounts.dispatcherAmount + 1) {
      return alert("Dispatcher split amounts cannot exceed the total dispatcher amount");
    }

    try {
      await axios.post(
        `${API}/finance/manual-settlement`,
        {
          branchId: selectedBranch.id,
          totalAmountPKR: Number(formData.totalAmountPKR),
          totalAmountUSD: Number(formData.totalAmountUSD || 0),
          dollarRate: Number(formData.dollarRate || 0),
          platformFeeUSD: Number(formData.platformFeeUSD || 0),
          dispatcherValue: Number(formData.dispatcherValue),
          dispatcherType: formData.dispatcherType,
          dispatcherSplits: formData.dispatcherSplits,
          accountsValue: Number(formData.accountsValue),
          accountsType: formData.accountsType,
          accountsPartnerId: formData.accountsPartnerId || null,
          companyName: formData.companyName || "Manual Settlement",
          settlementDate: formData.settlementDate,
          notes: formData.notes
        },
        auth
      );
      alert("Settlement created successfully!");
      setFormData({
        ...emptyForm,
        accountsPartnerId: defaultAccountsPartner(partners)
      });
      setShowForm(false);
      fetchSettlements();
    } catch (error) {
      alert(error.response?.data?.message || "Error creating settlement");
    }
  };

  const openEditLoan = (loan) => {
    setLoanForm({
      lenderPartnerId: loan.lenderIsAccounts ? "ACCOUNTS" : String(loan.lenderPartnerId),
      borrowerPartnerId: loan.borrowerIsAccounts ? "ACCOUNTS" : String(loan.borrowerPartnerId),
      amount: loan.amount,
      note: loan.note || "",
      loanDate: loan.loanDate ? String(loan.loanDate).slice(0, 10) : emptyLoanForm.loanDate
    });
    setEditingLoanId(loan.id);
    setShowLoanForm(true);
  };

  const closeLoanForm = () => {
    setLoanForm(emptyLoanForm);
    setEditingLoanId(null);
    setShowLoanForm(false);
  };

  const handleAddLoan = async (e) => {
    e.preventDefault();
    if (!selectedBranch?.id) return alert("Please select a branch first.");
    if (!loanForm.lenderPartnerId || !loanForm.borrowerPartnerId)
      return alert("Please select both lender and borrower.");
    if (loanForm.lenderPartnerId === loanForm.borrowerPartnerId)
      return alert("Lender and borrower cannot be the same.");
    if (!loanForm.amount || Number(loanForm.amount) <= 0)
      return alert("Please enter a valid loan amount.");

    const lenderIsAccounts = loanForm.lenderPartnerId === "ACCOUNTS";
    const borrowerIsAccounts = loanForm.borrowerPartnerId === "ACCOUNTS";
    const lender = partners.find((p) => p.id === Number(loanForm.lenderPartnerId));
    const borrower = partners.find((p) => p.id === Number(loanForm.borrowerPartnerId));

    const payload = {
      branchId: selectedBranch.id,
      lenderPartnerId: lenderIsAccounts ? null : Number(loanForm.lenderPartnerId),
      lenderIsAccounts,
      lenderName: lenderIsAccounts ? "Accounts" : lender?.name || "",
      borrowerPartnerId: borrowerIsAccounts ? null : Number(loanForm.borrowerPartnerId),
      borrowerIsAccounts,
      borrowerName: borrowerIsAccounts ? "Accounts" : borrower?.name || "",
      amount: Number(loanForm.amount),
      note: loanForm.note,
      loanDate: loanForm.loanDate
    };

    try {
      if (editingLoanId) {
        await axios.patch(`${API}/finance/loans/${editingLoanId}`, payload, auth);
        alert("Loan updated successfully!");
      } else {
        await axios.post(`${API}/finance/loans`, payload, auth);
        alert("Loan recorded successfully!");
      }
      closeLoanForm();
      fetchLoans();
    } catch (error) {
      alert(error.response?.data?.message || "Error saving loan");
    }
  };

  const openAddRepayment = (loan) => {
    setSelectedLoan(loan);
    setEditingRepaymentId(null);
    setRepaymentForm(emptyRepaymentForm);
  };

  const openEditRepayment = (loan, repayment) => {
    setSelectedLoan(loan);
    setEditingRepaymentId(repayment.id);
    setRepaymentForm({
      amount: repayment.amount,
      note: repayment.note || "",
      paidDate: repayment.paidDate ? String(repayment.paidDate).slice(0, 10) : emptyRepaymentForm.paidDate
    });
  };

  const closeRepaymentForm = () => {
    setRepaymentForm(emptyRepaymentForm);
    setSelectedLoan(null);
    setEditingRepaymentId(null);
  };

  const handleAddRepayment = async (e) => {
    e.preventDefault();
    if (!repaymentForm.amount || Number(repaymentForm.amount) <= 0)
      return alert("Please enter a valid repayment amount.");

    try {
      if (editingRepaymentId) {
        await axios.patch(
          `${API}/finance/loans/repayment/${editingRepaymentId}`,
          {
            amount: Number(repaymentForm.amount),
            note: repaymentForm.note,
            paidDate: repaymentForm.paidDate
          },
          auth
        );
        alert("Repayment updated successfully!");
      } else {
        await axios.post(
          `${API}/finance/loans/repayment`,
          {
            loanId: selectedLoan.id,
            amount: Number(repaymentForm.amount),
            note: repaymentForm.note,
            paidDate: repaymentForm.paidDate
          },
          auth
        );
        alert("Repayment recorded successfully!");
      }
      closeRepaymentForm();
      fetchLoans();
    } catch (error) {
      alert(error.response?.data?.message || "Error saving repayment");
    }
  };

  const handleDeleteLoan = async (id) => {
    if (!window.confirm("Delete this loan and all its repayments?")) return;
    try {
      await axios.delete(`${API}/finance/loans/${id}`, auth);
      fetchLoans();
    } catch (error) {
      alert(error.response?.data?.message || "Error deleting loan");
    }
  };

  const handleDeleteRepayment = async (repaymentId) => {
    if (!window.confirm("Delete this repayment?")) return;
    try {
      await axios.delete(`${API}/finance/loans/repayment/${repaymentId}`, auth);
      fetchLoans();
    } catch (error) {
      alert(error.response?.data?.message || "Error deleting repayment");
    }
  };

  // Calculate per-partner loan summary
  const partnerLoanSummary = partners.map((partner) => {
    const given = loans
      .filter((l) => l.lenderPartnerId === partner.id)
      .reduce((sum, l) => sum + Number(l.outstanding || 0), 0);

    const taken = loans
      .filter((l) => l.borrowerPartnerId === partner.id)
      .reduce((sum, l) => sum + Number(l.outstanding || 0), 0);

    return { ...partner, outstandingGiven: given, outstandingTaken: taken, net: given - taken };
  });

  const accountsGiven = loans
    .filter((l) => l.lenderIsAccounts)
    .reduce((sum, l) => sum + Number(l.outstanding || 0), 0);
  const accountsTaken = loans
    .filter((l) => l.borrowerIsAccounts)
    .reduce((sum, l) => sum + Number(l.outstanding || 0), 0);
  const accountsLoanSummary = {
    id: "accounts",
    name: "Accounts",
    outstandingGiven: accountsGiven,
    outstandingTaken: accountsTaken,
    net: accountsGiven - accountsTaken
  };

  const formatCurrency = (value) =>
    new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency: "PKR",
      minimumFractionDigits: 0
    }).format(Number(value || 0));

  const formatUSD = (value) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2
    }).format(Number(value || 0));

  if (!selectedBranch) {
    return (
      <Layout title="Settlements"><div className="warning-message">Please select a branch first.</div></Layout>
    );
  }

  if (loading) {
    return <Layout title="Settlements"><div className="loading">Loading...</div></Layout>;
  }

  return (
    <Layout title="Settlements"><div className="settlements-container">
      <div className="settlements-header">
        <h1>Settlement Management</h1>
        <div style={{ display: "flex", gap: "10px" }}>
          <button
            className={`btn-primary ${activeSection === "settlements" ? "active" : ""}`}
            onClick={() => setActiveSection("settlements")}
          >
            Settlements
          </button>
          {isAdmin && (
            <button
              className={`btn-primary ${activeSection === "loans" ? "active" : ""}`}
              onClick={() => setActiveSection("loans")}
            >
              Partner Loans
            </button>
          )}
        </div>
      </div>

      {/* ── SETTLEMENTS SECTION ── */}
      {activeSection === "settlements" && (
        <>
          {isAdmin && (
            <div style={{ marginBottom: "16px" }}>
              <button className="btn-primary" disabled={selectedBranch?.isActive === false} onClick={() => setShowForm(!showForm)}>
                {showForm ? "Cancel" : "Add Manual Settlement"}
              </button>
            </div>
          )}

          {isAdmin && showForm && (
            <div className="settlement-form-card">
              <h2>Create Manual Settlement</h2>
              <form onSubmit={handleSubmit}>
                <div className="form-section">
                  <h3>Settlement Details</h3>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Dollar Amount ($)</label>
                      <input
                        type="number"
                        name="totalAmountUSD"
                        value={formData.totalAmountUSD}
                        onChange={handleInputChange}
                        placeholder="Enter dollar amount"
                        step="0.01"
                      />
                    </div>
                    <div className="form-group">
                      <label>Dollar Rate</label>
                      <input
                        type="number"
                        name="dollarRate"
                        value={formData.dollarRate}
                        onChange={handleInputChange}
                        placeholder="e.g. 280"
                        step="0.01"
                      />
                    </div>
                    <div className="form-group">
                      <label>Platform fee deducted (USD)</label><input type="number" name="platformFeeUSD" min="0" step="0.01" value={formData.platformFeeUSD} onChange={handleInputChange}/>
                      <label>Net Amount Received (PKR) *</label>
                      <input
                        type="number"
                        name="totalAmountPKR"
                        value={formData.totalAmountPKR}
                        onChange={handleInputChange}
                        placeholder="Enter PKR amount"
                        step="0.01"
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>Company/Invoice Name</label>
                      <input
                        type="text"
                        name="companyName"
                        value={formData.companyName}
                        onChange={handleInputChange}
                        placeholder="e.g. ABC Company"
                      />
                    </div>
                    <div className="form-group">
                      <label>Settlement Date</label>
                      <input
                        type="date"
                        name="settlementDate"
                        value={formData.settlementDate}
                        onChange={handleInputChange}
                      />
                    </div>
                  </div>

                  {formData.dollarRate && (
                    <div className="calculation-summary">
                      <h3>Currency Conversion</h3>
                      <div className="summary-row">
                        <span>Dollar Amount:</span>
                        <strong>{formatUSD(formData.totalAmountUSD)}</strong>
                      </div>
                      <div className="summary-row">
                        <span>Dollar Rate:</span>
                        <strong>{formData.dollarRate}</strong>
                      </div>
                      <div className="summary-row total">
                        <span>PKR Amount:</span>
                        <strong>{formatCurrency(formData.totalAmountPKR)}</strong>
                      </div>
                    </div>
                  )}
                </div>

                <div className="form-section">
                  <h3>Dispatcher Amount</h3>
                  <DispatcherSplitEditor
                    dispatchers={dispatchers}
                    dispatcherType={formData.dispatcherType}
                    dispatcherValue={formData.dispatcherValue}
                    onDispatcherTypeChange={(type) =>
                      setFormData((prev) => ({ ...prev, dispatcherType: type }))
                    }
                    onDispatcherValueChange={(value) =>
                      setFormData((prev) => ({ ...prev, dispatcherValue: value }))
                    }
                    dispatcherAmount={calculatedAmounts.dispatcherAmount}
                    usdRate={formData.dollarRate} revenuePKR={Number(formData.totalAmountPKR || 0)}
                    splits={formData.dispatcherSplits}
                    onSplitsChange={(splits) =>
                      setFormData((prev) => ({ ...prev, dispatcherSplits: splits }))
                    }
                    formatCurrency={formatCurrency}
                  />
                </div>

                <div className="form-section">
                  <h3>Settlement Amounts</h3>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Accounts Payment Type *</label>
                      <div className="amount-type-selector-accounts">
                        <label>
                          <input
                            type="radio"
                            name="accountsType"
                            value="PERCENTAGE"
                            checked={formData.accountsType === "PERCENTAGE"}
                            onChange={handleAccountsTypeChange}
                          />
                          Percentage (%)
                        </label>
                        <label>
                          <input
                            type="radio"
                            name="accountsType"
                            value="ABSOLUTE"
                            checked={formData.accountsType === "ABSOLUTE"}
                            onChange={handleAccountsTypeChange}
                          />
                          Absolute (PKR)
                        </label>
                      </div>
                    </div>
                    <div className="form-group">
                      <label>
                        Accounts {formData.accountsType === "PERCENTAGE" ? "(%)" : "(PKR)"} *
                      </label>
                      <input
                        type="number"
                        name="accountsValue"
                        value={formData.accountsValue}
                        onChange={handleInputChange}
                        placeholder={
                          formData.accountsType === "PERCENTAGE"
                            ? "Enter percentage"
                            : "Enter amount"
                        }
                        step="0.01"
                      />
                      <div className="amount-preview">
                        Calculated: {formatCurrency(calculatedAmounts.accountsAmount)}
                      </div>
                    </div>
                    <div className="form-group">
                      <label>Deduct Accounts Fee From *</label>
                      <select
                        name="accountsPartnerId"
                        value={formData.accountsPartnerId}
                        onChange={handleInputChange}
                        required={calculatedAmounts.accountsAmount > 0}
                      >
                        <option value="">Select partner</option>
                        {partners.map((partner) => (
                          <option key={partner.id} value={partner.id}>
                            {partner.name} ({partner.percent}%)
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {allocationError && (
                    <p className="warning-message" role="alert">
                      {allocationError}
                    </p>
                  )}
                  <div className="notes-group">
                    <label>Notes</label>
                    <textarea
                      name="notes"
                      value={formData.notes}
                      onChange={handleInputChange}
                      placeholder="Add any notes"
                      rows="3"
                    />
                  </div>
                </div>

                {formData.totalAmountPKR && (
                  <div className="calculation-summary">
                    <h3>Settlement Summary</h3>
                    <div className="summary-row">
                      <span>Total Amount Received:</span>
                      <strong>{formatCurrency(formData.totalAmountPKR)}</strong>
                    </div>
                    <div className="summary-row">
                      <span>Given to Dispatcher:</span>
                      <strong>{formatCurrency(calculatedAmounts.dispatcherAmount)}</strong>
                    </div>
                    <div className="summary-row">
                      <span>Given to Accounts:</span>
                      <strong>{formatCurrency(calculatedAmounts.accountsAmount)}</strong>
                    </div>
                    <div className="summary-row total">
                      <span>Partner Profit:</span>
                      <strong>{formatCurrency(calculatedAmounts.partnerProfit)}</strong>
                    </div>
                    {calculatedAmounts.partnerSplits.length > 0 && (
                      <div className="partner-breakdown">
                        <h4>Partner Distribution:</h4>
                        {calculatedAmounts.partnerSplits.map((split) => (
                          <div key={split.partnerId} className="partner-row">
                            <span>{split.name} ({split.percent}%)</span>
                            <span>{formatCurrency(split.amountPKR)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="form-actions">
                  <button type="submit" className="btn-success">Save Settlement</button>
                  <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="settlements-list">
            <h2>Settlement History</h2>
            {settlements.length === 0 ? (
              <p className="no-data">No settlements found</p>
            ) : (
              <table className="settlements-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Company/Reference</th>
                    <th>Net Received PKR</th><th>Platform Fee USD</th>
                    <th>Type</th>
                    <th>Payment Method</th>
                    <th>Dispatcher</th>
                    <th>Accounts Team</th>
                    <th>Accountants</th>
                    <th>Partner Profit</th>
                    <th>Cleared By</th>
                    {isAdmin && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {settlements.map((settlement) => (
                    <tr key={settlement.id}>
                      <td>
                        {new Date(
                          settlement.settlementDate || settlement.createdAt
                        ).toLocaleDateString()}
                      </td>
                      <td>{settlement.companyName || settlement.invoiceNumber || "N/A"}</td>
                      <td>{formatCurrency(settlement.totalAmountPKR)}</td><td>{formatUSD(settlement.platformFeeUSD||0)}</td>
                      <td>
                        <span className={`badge badge-${(settlement.amountType || "manual").toLowerCase()}`}>
                          {settlement.amountType || "MANUAL"}
                        </span>
                      </td>
                      <td>{settlement.paymentMethod || "-"}</td>
                      <td>{formatCurrency(settlement.dispatcherAmountPKR)}</td>
                      <td>{formatCurrency(accountsTeamSummary(settlement).totalPKR)}</td>
                      <td>{formatCurrency(accountantsSummary(settlement).totalPKR)}</td>
                      <td>{formatCurrency(settlement.partnerProfitPKR)}</td>
                      <td>{settlement.clearedBy || "-"}</td>
                      {isAdmin && (
                        <td>
                          <button className="btn-secondary" disabled={selectedBranch?.isActive === false} onClick={() => setEditingSettlement(settlement)}>
                            Edit Settlement
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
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
            fetchSettlements();
          }}
        />
      )}

      {/* ── LOANS SECTION ── */}
      {isAdmin && activeSection === "loans" && (
        <>
          {/* Partner Balance Summary */}
          <div className="loan-summary-cards">
            {partnerLoanSummary.map((partner) => (
              <div key={partner.id} className="loan-summary-card">
                <h4>{partner.name}</h4>
                <div className="loan-summary-row">
                  <span>Given (outstanding)</span>
                  <strong className="text-green">
                    {formatCurrency(partner.outstandingGiven)}
                  </strong>
                </div>
                <div className="loan-summary-row">
                  <span>Taken (outstanding)</span>
                  <strong className="text-red">
                    {formatCurrency(partner.outstandingTaken)}
                  </strong>
                </div>
                <div className="loan-summary-row net">
                  <span>Net Position</span>
                  <strong className={partner.net >= 0 ? "text-green" : "text-red"}>
                    {formatCurrency(partner.net)}
                  </strong>
                </div>
              </div>
            ))}

            <div className="loan-summary-card">
              <h4>{accountsLoanSummary.name}</h4>
              <div className="loan-summary-row">
                <span>Given (outstanding)</span>
                <strong className="text-green">
                  {formatCurrency(accountsLoanSummary.outstandingGiven)}
                </strong>
              </div>
              <div className="loan-summary-row">
                <span>Taken (outstanding)</span>
                <strong className="text-red">
                  {formatCurrency(accountsLoanSummary.outstandingTaken)}
                </strong>
              </div>
              <div className="loan-summary-row net">
                <span>Net Position</span>
                <strong className={accountsLoanSummary.net >= 0 ? "text-green" : "text-red"}>
                  {formatCurrency(accountsLoanSummary.net)}
                </strong>
              </div>
            </div>
          </div>

          <div style={{ marginBottom: "16px" }}>
            <button
              className="btn-primary"
              disabled={selectedBranch?.isActive === false} onClick={() => (showLoanForm ? closeLoanForm() : setShowLoanForm(true))}
            >
              {showLoanForm ? "Cancel" : "Record New Loan"}
            </button>
          </div>

          {showLoanForm && (
            <div className="settlement-form-card">
              <h2>{editingLoanId ? "Edit Loan" : "Record Partner Loan"}</h2>
              <form onSubmit={handleAddLoan}>
                <div className="form-row">
                  <div className="form-group">
                    <label>Lender (Giving loan)</label>
                    <select
                      value={loanForm.lenderPartnerId}
                      onChange={(e) =>
                        setLoanForm({ ...loanForm, lenderPartnerId: e.target.value })
                      }
                      required
                    >
                      <option value="">Select Lender</option>
                      <option value="ACCOUNTS">Accounts</option>
                      {partners.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Borrower (Taking loan)</label>
                    <select
                      value={loanForm.borrowerPartnerId}
                      onChange={(e) =>
                        setLoanForm({ ...loanForm, borrowerPartnerId: e.target.value })
                      }
                      required
                    >
                      <option value="">Select Borrower</option>
                      <option value="ACCOUNTS">Accounts</option>
                      {partners.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Loan Amount (PKR)</label>
                    <input
                      type="number"
                      value={loanForm.amount}
                      onChange={(e) => setLoanForm({ ...loanForm, amount: e.target.value })}
                      placeholder="Enter amount"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Loan Date</label>
                    <input
                      type="date"
                      value={loanForm.loanDate}
                      onChange={(e) => setLoanForm({ ...loanForm, loanDate: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label>Note</label>
                    <input
                      value={loanForm.note}
                      onChange={(e) => setLoanForm({ ...loanForm, note: e.target.value })}
                      placeholder="Optional note"
                    />
                  </div>
                </div>

                <div className="form-actions">
                  <button type="submit" className="btn-success">
                    {editingLoanId ? "Save Changes" : "Save Loan"}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={closeLoanForm}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Repayment Modal */}
          {selectedLoan && (
            <div className="settlement-modal">
              <div className="settlement-box">
                <h2>{editingRepaymentId ? "Edit Repayment" : "Record Repayment"}</h2>
                <p>
                  <strong>{selectedLoan.borrowerName}</strong> repaying{" "}
                  <strong>{selectedLoan.lenderName}</strong>
                </p>
                <p>
                  Outstanding: <strong>{formatCurrency(selectedLoan.outstanding)}</strong>
                </p>
                <form onSubmit={handleAddRepayment}>
                  <div className="form-group">
                    <label>Repayment Amount (PKR)</label>
                    <input
                      type="number"
                      value={repaymentForm.amount}
                      onChange={(e) =>
                        setRepaymentForm({ ...repaymentForm, amount: e.target.value })
                      }
                      placeholder="Enter amount"
                      max={editingRepaymentId ? undefined : selectedLoan.outstanding}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Date</label>
                    <input
                      type="date"
                      value={repaymentForm.paidDate}
                      onChange={(e) =>
                        setRepaymentForm({ ...repaymentForm, paidDate: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>Note</label>
                    <input
                      value={repaymentForm.note}
                      onChange={(e) =>
                        setRepaymentForm({ ...repaymentForm, note: e.target.value })
                      }
                      placeholder="Optional note"
                    />
                  </div>
                  <div className="settlement-actions">
                    <button type="submit">
                      {editingRepaymentId ? "Save Changes" : "Save Repayment"}
                    </button>
                    <button type="button" onClick={closeRepaymentForm}>Cancel</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Loans Table */}
          <div className="settlements-list">
            <h2>Loan Records</h2>
            {loans.length === 0 ? (
              <p className="no-data">No loans recorded</p>
            ) : (
              <table className="settlements-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Lender</th>
                    <th>Borrower</th>
                    <th>Loan Amount</th>
                    <th>Repaid</th>
                    <th>Outstanding</th>
                    <th>Status</th>
                    <th>Note</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loans.map((loan) => (
                    <>
                      <tr key={loan.id}>
                        <td>{new Date(loan.loanDate).toLocaleDateString()}</td>
                        <td>{loan.lenderName}</td>
                        <td>{loan.borrowerName}</td>
                        <td>{formatCurrency(loan.amount)}</td>
                        <td>{formatCurrency(loan.totalRepaid)}</td>
                        <td>
                          <strong className={loan.outstanding > 0 ? "text-red" : "text-green"}>
                            {formatCurrency(loan.outstanding)}
                          </strong>
                        </td>
                        <td>
                          <span className={`badge ${loan.outstanding <= 0 ? "badge-cleared" : "badge-pending"}`}>
                            {loan.outstanding <= 0 ? "Settled" : "Pending"}
                          </span>
                        </td>
                        <td>{loan.note || "-"}</td>
                        <td style={{ display: "flex", gap: "5px" }}>
                          {loan.outstanding > 0 && (
                            <button
                              className="btn-primary"
                              disabled={selectedBranch?.isActive === false} onClick={() => openAddRepayment(loan)}
                            >
                              Repay
                            </button>
                          )}
                          <button disabled={selectedBranch?.isActive === false} onClick={() => openEditLoan(loan)}>Edit</button>
                          <button
                            onClick={() =>
                              setExpandedLoan(expandedLoan === loan.id ? null : loan.id)
                            }
                          >
                            {expandedLoan === loan.id ? "Hide" : "History"}
                          </button>
                          <button
                            className="delete-btn"
                            disabled={selectedBranch?.isActive === false} onClick={() => handleDeleteLoan(loan.id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>

                      {/* Repayment History Row */}
                      {expandedLoan === loan.id && (
                        <tr key={`repayments-${loan.id}`}>
                          <td colSpan="9" style={{ background: "#f9f9f9", padding: "12px 24px" }}>
                            <strong>Repayment History</strong>
                            {loan.repayments.length === 0 ? (
                              <p style={{ margin: "8px 0 0" }}>No repayments yet.</p>
                            ) : (
                              <table style={{ width: "100%", marginTop: "8px" }}>
                                <thead>
                                  <tr>
                                    <th>Date</th>
                                    <th>Amount</th>
                                    <th>Note</th>
                                    <th>Action</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {loan.repayments.map((r) => (
                                    <tr key={r.id}>
                                      <td>{new Date(r.paidDate).toLocaleDateString()}</td>
                                      <td>{formatCurrency(r.amount)}</td>
                                      <td>{r.note || "-"}</td>
                                      <td style={{ display: "flex", gap: "5px" }}>
                                        <button disabled={selectedBranch?.isActive === false} onClick={() => openEditRepayment(loan, r)}>
                                          Edit
                                        </button>
                                        <button
                                          className="delete-btn"
                                          disabled={selectedBranch?.isActive === false} onClick={() => handleDeleteRepayment(r.id)}
                                        >
                                          Delete
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </td>
                        </tr>
                      )}
                    </>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div></Layout>
  );
};

export default Settlements;