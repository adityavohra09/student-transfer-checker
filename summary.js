// The top of the results: which route to name, and whether we can say it saves money.
// It follows headline() in routes.js, so the two can never disagree.
import { money } from './format.js';
import { bestSaving, headline } from './routes.js';

// route is the one whose total is shown. It is null when there is no total worth showing.
export function summary(routes) {
  const title = headline(routes);
  const confirmed = routes.filter((r) => !r.unconfirmed);
  const saving = title.startsWith('Save ') ? bestSaving(confirmed) : null;
  if (saving) {
    const route = confirmed.find((r) => r.savingCad === saving);
    return {
      title: route.name, isName: true, cheapest: route.badges.includes('Cheapest'), route, estimated: Boolean(route.estimateKey),
      saving: `${route.roughSaving ? 'About ' : ''}${money(Math.round(saving), route.dest)} less than your school's portal`,
    };
  }
  const wrongQuote = routes.some((r) => r.kind === 'school' && r.suspicious);
  const named = (r) => r.total !== null && r.feeKnown && !r.suspicious && !r.uncertain && title.includes(r.name);
  const route = wrongQuote ? null : routes.find((r) => r.badges.includes('Cheapest')) ?? routes.find(named) ?? null;
  return { title, isName: false, cheapest: false, route, estimated: false, saving: null };
}
