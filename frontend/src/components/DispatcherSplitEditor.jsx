import {useEffect} from 'react';
import "../Pages/Settlements.css";

function DispatcherSplitEditor({
  dispatchers,
  dispatcherType,
  dispatcherValue,
  onDispatcherTypeChange,
  onDispatcherValueChange,
  dispatcherAmount,
  usdRate = 0,
  revenuePKR = 0,
  splits,
  onSplitsChange,
  formatCurrency
}) {
  const canUseRevenue = dispatcherType === 'PERCENTAGE' && Number(usdRate)>0;
  const revenueMode = splits.some(s=>s.generatedUSD !== undefined) || (!splits.length && canUseRevenue);
  const targetUSD = Math.round(Number(revenuePKR)/Number(usdRate)*100)/100;
  const enteredUSD = splits.reduce((sum,s)=>sum+Math.round(Number(s.generatedUSD||0)*100),0)/100;
  useEffect(()=>{
    if(!revenueMode||!splits.length)return;
    const next=splits.map(s=>({...s,amount:canUseRevenue?Math.round(Number(s.generatedUSD||0)*Number(dispatcherValue||0)/100*Number(usdRate)*100)/100:0}));
    if(canUseRevenue && next.every(s=>s.generatedUSD!=='' && s.generatedUSD!=null) && Math.round(enteredUSD*100)===Math.round(targetUSD*100)){
      const difference=Math.round(Number(dispatcherAmount)*100)-next.reduce((sum,s)=>sum+Math.round(s.amount*100),0);
      const largest=next.reduce((best,s)=>Number(s.generatedUSD)>Number(best.generatedUSD)?s:best,next[0]);
      largest.amount=(Math.round(largest.amount*100)+difference)/100;
    }
    if(JSON.stringify(next)!==JSON.stringify(splits))onSplitsChange(next);
  },[revenueMode,canUseRevenue,usdRate,dispatcherValue,dispatcherAmount,targetUSD,enteredUSD,JSON.stringify(splits)]);
  const allocatedTotal = splits.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
  const remaining = dispatcherAmount - allocatedTotal;
  const overAllocated = allocatedTotal > dispatcherAmount + 1;

  const usedDispatcherIds = splits
    .map((s) => s.dispatcherId)
    .filter((id) => id !== "");

  const addRow = () => {
    onSplitsChange([...splits, { dispatcherId: '', amount: '', ...(revenueMode?{generatedUSD:''}:{}) }]);
  };

  const updateRow = (index, key, value) => {
    const updated = [...splits];
    updated[index] = { ...updated[index], [key]: value };
    onSplitsChange(updated);
  };

  const removeRow = (index) => {
    onSplitsChange(splits.filter((_, i) => i !== index));
  };

  return (
    <div>
      <div style={{ display: "flex", gap: "15px", marginBottom: "10px" }}>
        <label style={{ display: "flex", alignItems: "center", gap: "5px" }}>
          <input
            type="radio"
            name="dispatcherType"
            value="PERCENTAGE"
            checked={dispatcherType === "PERCENTAGE"}
            onChange={() => {
              onDispatcherTypeChange("PERCENTAGE");
              onDispatcherValueChange("");
            }}
          />
          Percentage (%)
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: "5px" }}>
          <input
            type="radio"
            name="dispatcherType"
            value="ABSOLUTE"
            checked={dispatcherType === "ABSOLUTE"}
            onChange={() => {
              onDispatcherTypeChange("ABSOLUTE");
              onDispatcherValueChange("");
            }}
          />
          Absolute (PKR)
        </label>
      </div>

      <div className="form-group">
        <label>Dispatcher {dispatcherType === "PERCENTAGE" ? "(%)" : "(PKR)"} *</label>
        <input
          type="number"
          value={dispatcherValue}
          onChange={(e) => onDispatcherValueChange(e.target.value)}
          placeholder={
            dispatcherType === "PERCENTAGE" ? "Enter percentage" : "Enter amount given to dispatch"
          }
          step="0.01"
        />
        <div className="amount-preview">
          Calculated: {formatCurrency(dispatcherAmount)}
        </div>
      </div>

      <div style={{ marginTop: "15px" }}>
        <label style={{ fontWeight: 600, color: "#333", fontSize: "14px" }}>
          Dispatcher Splits (optional)
        </label>
        <p style={{ fontSize: "12px", color: "#777", margin: "4px 0 10px" }}>
          {revenueMode?'Enter the dispatch-service revenue each dispatcher generated (USD). Payout = revenue x dispatcher percentage x USD rate.':'Enter manual PKR payouts for this settlement.'}
        </p>

        {!revenueMode&&canUseRevenue&&<button type="button" onClick={()=>onSplitsChange(splits.map(s=>({...s,generatedUSD:'',amount:0})))}>Enter generated USD instead</button>}
        {revenueMode&&!canUseRevenue&&<p role="alert">Revenue splits require Percentage and a valid USD rate. Remove these rows to use manual PKR.</p>}
        {revenueMode&&canUseRevenue&&<p>Revenue to assign: ${targetUSD.toFixed(2)} | Entered: ${enteredUSD.toFixed(2)} | Remaining: ${(targetUSD-enteredUSD).toFixed(2)}. This is the current settlement revenue after platform/accountant fees.</p>}
        {splits.map((split, index) => {
          const availableOptions = dispatchers.filter(
            (d) => d.id === Number(split.dispatcherId) || !usedDispatcherIds.includes(String(d.id))
          );
          return (
            <div
              key={index}
              style={{ display: "flex", gap: "10px", alignItems: "center", marginBottom: "8px" }}
            >
              <select
                value={split.dispatcherId}
                onChange={(e) => updateRow(index, "dispatcherId", e.target.value)}
                style={{ flex: 1, padding: "8px", borderRadius: "4px", border: "1px solid #ddd" }}
              >
                <option value="">Select Dispatcher</option>
                {availableOptions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                aria-label={revenueMode?'Generated revenue USD':'Amount PKR'}
                placeholder={revenueMode?'Generated revenue USD':'Amount PKR'}
                min="0" step="0.01" required
                value={revenueMode?(split.generatedUSD??''):split.amount}
                onChange={(e) => updateRow(index, revenueMode?'generatedUSD':'amount', e.target.value)}
                style={{ flex: 1, padding: "8px", borderRadius: "4px", border: "1px solid #ddd" }}
              />
              {revenueMode&&<span style={{flex:1}}>Commission: ${(Number(split.generatedUSD||0)*Number(dispatcherValue||0)/100).toFixed(2)}<br/>Payout: {formatCurrency(Number(split.amount||0))} PKR</span>}
              <button type="button" className="btn-secondary" onClick={() => removeRow(index)}>
                Remove
              </button>
            </div>
          );
        })}

        <button
          type="button"
          className="btn-secondary"
          onClick={addRow}
          disabled={dispatchers.length === 0 || splits.length >= dispatchers.length}
        >
          + Add Dispatcher
        </button>

        {dispatchers.length === 0 && (
          <p style={{ fontSize: "12px", color: "#999", marginTop: "6px" }}>
            No dispatchers set up yet. Add them in Finance Settings.
          </p>
        )}

        {splits.length > 0 && (
          <div style={{ marginTop: "10px", fontSize: "13px", color: overAllocated ? "#dc2626" : "#555" }}>
            Allocated: {formatCurrency(allocatedTotal)} / Available: {formatCurrency(dispatcherAmount)}
            {overAllocated && (
              <strong> — exceeds the total dispatcher amount!</strong>
            )}
            {!overAllocated && remaining > 1 && (
              <span> ({formatCurrency(remaining)} unassigned)</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default DispatcherSplitEditor;
