// Common student payments. Only the GIC figure is official; the rest are starting points to edit.
export const PRESETS = [
  { id: 'deposit', label: 'Deposit', cad: 2000 },
  { id: 'tuition', label: 'Term tuition', cad: 20000 },
  { id: 'gic', label: 'Proof of funds / GIC', cad: 23448 },
  { id: 'living', label: 'Monthly living', cad: 1500 },
  { id: 'custom', label: 'Custom', cad: null },
];

export const GIC_AMOUNT = 23448;

// A GIC is only for Canadian study permits.
export const presetsFor = (dest) => PRESETS.filter((p) => dest === 'CAD' || p.id !== 'gic');

export function presetHint(id, dest = 'CAD') {
  if (id === 'gic') return 'CA$23,448 is the living-cost amount for one student outside Quebec, for study permit applications from September 1, 2026.';
  if (id === 'custom') return `Type the amount you need to arrive in ${dest === 'USD' ? 'the United States' : 'Canada'}.`;
  return 'This is only an example amount. Change it to match your invoice or budget.';
}
