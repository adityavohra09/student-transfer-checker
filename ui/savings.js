// The savings counter: records when a cheaper option is found, and shows the running estimate.
import { GOATCOUNTER_CODE } from '../config.js';
import { analyticsOn, track } from '../analytics.js';
import { byId } from '../html.js';
import { cad } from '../format.js';
import { bestSaving } from '../routes.js';
import { BUCKETS, savingEvent, readCount, estimateSavings } from '../savings.js';
import { state, onChange } from '../state.js';

export function setupSavings() {
  if (!analyticsOn) return;
  let counted = false; // at most one saving per visit
  onChange(() => {
    // Only real quotes count. A saving against our own estimate would not mean much.
    const event = state.dest === 'CAD' && state.quote && savingEvent(bestSaving(state.routes ?? []));
    if (counted || !event) return;
    counted = true;
    track(event);
  });
  showTotal();
}

async function showTotal() {
  const counts = {};
  await Promise.all(BUCKETS.map(async (size) => {
    const event = `saved-${size}`;
    try {
      const response = await fetch(`https://${GOATCOUNTER_CODE}.goatcounter.com/counter/${event}.json`);
      counts[event] = response.ok ? readCount(await response.json()) : 0; // 404 means none yet
    } catch {
      counts[event] = 0;
    }
  }));
  const total = estimateSavings(counts);
  if (!total) return;
  byId('savings').hidden = false;
  byId('savings').textContent = `Estimate: visitors have found about ${cad(total)} in possible savings here. We add up rough sizes, not real transfers, so treat it as a guide.`;
}
