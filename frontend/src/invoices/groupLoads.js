export function groupInvoiceLoads(loads = []) {
 const groups = new Map();
 for (const load of loads) {
  const name = String(load.driverName || '').trim();
  const key = load.driverId ? 'id:' + load.driverId : name ? 'name:' + name : 'unassigned';
  if (!groups.has(key)) groups.set(key, {key, name: name || 'Driver not recorded', loads: []});
  groups.get(key).loads.push(load);
 }
 return [...groups.values()].map(group => ({...group, totalGross: group.loads.reduce((cents, load) => {
  const amount = Number(load.loadAmount || 0);
  return cents + (Number.isFinite(amount) ? Math.round(amount * 100) : 0);
 }, 0) / 100}));
}

// The driver selected for a load takes precedence over older combined-name snapshots.
export function invoiceDriverName(load, drivers = []) {
 const assigned = load.driverId && drivers.find(driver => Number(driver.id) === Number(load.driverId));
 return assigned?.name || load.driverName || '';
}
