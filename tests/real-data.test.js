// Runs searches on the real data files, to catch problems made-up data would hide.
import { test, equal, finish } from './check.js';
import { dataFor } from '../destinations.js';
import { readSchoolLink } from '../schools.js';
import { findRoutes, headline, listedCorridors } from '../routes.js';
import { routeCard } from '../ui/route-card.js';
import schools from '../data/schools.json' with { type: 'json' };
import usSchools from '../data/us-schools.json' with { type: 'json' };
import rates from '../data/rates.json' with { type: 'json' };
import providers from '../data/providers.json' with { type: 'json' };
import live from '../data/live-quotes.json' with { type: 'json' };
import portals from '../data/portal-quotes.json' with { type: 'json' };

const data = { rates, providers, live, portals, schools: schools.schools, usSchools: usSchools.schools };
const today = Object.keys(rates.days).sort().at(-1);

function search(dest, schoolId, corridor) {
  const view = dataFor(data, dest);
  return findRoutes({ ...view, school: view.schools.find((s) => s.id === schoolId), corridor, cad: 10000, quote: null, today });
}
const everySearch = () => ['CAD', 'USD'].flatMap((dest) => {
  const view = dataFor(data, dest);
  return listedCorridors(view, today).flatMap(({ code }) => view.schools.map((s) => [`${s.id} from ${code}`, search(dest, s.id, code)]));
});

test("Nepal's 3% fee is on every route with a price, portals included", () => {
  for (const [dest, id] of [['CAD', 'laurier'], ['USD', 'columbia']]) {
    const priced = search(dest, id, 'NPR').filter((r) => r.total !== null);
    equal(priced.filter((r) => !r.costs.taxes.some((t) => t.name === 'Education Service Fee')).map((r) => r.name), []);
  }
});
test('a tax that depends on the amount is on every priced route, or on none', () => {
  for (const [name, routes] of everySearch()) {
    const lists = routes.filter((r) => r.total !== null).map((r) => r.costs.taxes.filter((t) => t.kind !== 'fee').map((t) => t.name).join());
    equal([name, new Set(lists).size <= 1], [name, true]);
  }
});
test('a route with an unknown fee is never above a complete price', () => {
  for (const [name, routes] of everySearch()) {
    const complete = routes.map((r) => r.total !== null && r.feeKnown);
    equal([name, complete.lastIndexOf(true) < complete.concat(false).indexOf(false)], [name, true]);
  }
});
test('West Chester from India and Laurier from Nepal start with a complete price', () => {
  for (const [dest, id, code, unknownFee] of [['USD', 'westchester', 'INR', 'Bank of Baroda'], ['CAD', 'laurier', 'NPR', 'Standard Chartered Nepal']]) {
    const routes = search(dest, id, code);
    equal([routes[0].feeKnown, routes[0].badges.includes('Cheapest')], [true, true]);
    equal(routes.find((r) => r.name === unknownFee)?.feeKnown ?? false, false);
  }
});
test('the headline never says Save for a US school that has not confirmed eCheck/ACH', () => {
  const unconfirmed = new Set(data.usSchools.filter((s) => s.usBankPayment === null).map((s) => s.id));
  for (const [name, routes] of everySearch()) {
    if (unconfirmed.has(name.split(' ')[0])) equal([name, headline(routes).startsWith('Save')], [name, false]);
  }
});
test('common school names open the right school', () => {
  const all = [...data.schools, ...data.usSchools];
  const expected = { ottawa: 'uottawa', calgary: 'ucalgary', toronto: 'uoft', uoft: 'uoft', alberta: 'ualberta', manitoba: 'umanitoba', montreal: 'umontreal', victoria: 'uvic', sask: 'usask', laurier: 'laurier', uiuc: 'illinois', penn: 'upenn' };
  for (const [name, id] of Object.entries(expected)) equal([name, readSchoolLink(all, `#${name}`, () => false).school?.id], [name, id]);
});

test('Bangladeshi banks show a rate without a fee, so they never win or claim a saving', () => {
  for (const [dest, id] of [['CAD', 'laurier'], ['USD', 'nyu']]) {
    const banks = search(dest, id, 'BDT').filter((r) => r.kind !== 'school');
    equal([...new Set(banks.map((r) => r.name))].sort(), ['Eastern Bank (EBL)', 'Prime Bank']);
    equal(banks.every((r) => r.total !== null && !r.feeKnown && !r.badges.includes('Cheapest')), true);
    equal(banks.filter((r) => routeCard(r, 'BDT').includes('class="save"')).map((r) => r.name), []);
    equal(headline(search(dest, id, 'BDT')).startsWith('Save'), false);
  }
});
test('Bangladesh and Morocco are still listed for their portal prices only', () => {
  const noPortals = { quotes: [], notOffered: [] };
  for (const dest of ['CAD', 'USD']) {
    const view = dataFor(data, dest);
    const codes = (v) => listedCorridors(v, today).map((c) => c.code).filter((c) => ['BDT', 'MAD'].includes(c));
    equal([codes(view), codes({ ...view, portals: noPortals })], [['BDT', 'MAD'], []]);
  }
});

finish('real-data');
