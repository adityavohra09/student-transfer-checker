// Privacy-friendly analytics with GoatCounter: no cookies and no personal data.
// Only event names are sent, never the amounts or schools people enter.
import { GOATCOUNTER_CODE } from './config.js';

export const analyticsOn = Boolean(GOATCOUNTER_CODE);

export function loadAnalytics() {
  if (!analyticsOn) return;
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://gc.zgo.at/count.js';
  script.dataset.goatcounter = `https://${GOATCOUNTER_CODE}.goatcounter.com/count`;
  document.head.append(script);
}

export function track(event) {
  window.goatcounter?.count?.({ path: event, title: event, event: true });
}
