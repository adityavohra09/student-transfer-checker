// "Got a quote from your bank?": its own row, next to every other route.
import { test, equal, near, finish } from './check.js';
import { dataFor } from '../destinations.js';
import { findRoutes, groupRoutes, headline, schoolTotal } from '../routes.js';
import { routeCard } from '../ui/route-card.js';
import { routeRow } from '../ui/route-row.js';
import schools from '../data/schools.json' with { type: 'json' };
import usSchools from '../data/us-schools.json' with { type: 'json' };
import rates from '../data/rates.json' with { type: 'json' };
import providers from '../data/providers.json' with { type: 'json' };
import live from '../data/live-quotes.json' with { type: 'json' };
import portals from '../data/portal-quotes.json' with { type: 'json' };

const data = { rates, providers, live, portals, schools: schools.schools, usSchools: usSchools.schools };
const today = Object.keys(rates.days).sort().at(-1);
const mids = { CAD: rates.days[today], USD: rates.usdDays[today] };

function search(dest, id, corridor, changes) {
  const view = dataFor(data, dest);
  return findRoutes({ ...view, school: view.schools.find((s) => s.id === id), corridor, cad: 10000, quote: null, today, ...changes });
}
const quoted = (share, dest, code, name = '') => ({ name, total: 10000 * mids[dest][code] * (1 + share), fee: null });
const mine = (routes) => routes.filter((r) => r.bankQuote);
const sum = (lines) => lines.reduce((all, line) => all + line.amount, 0);

test('a bank quote adds one row and changes no other route', () => {
  for (const [dest, id, code] of [['CAD', 'laurier', 'NGN'], ['USD', 'nyu', 'PKR'], ['CAD', 'mcmaster', 'INR'], ['CAD', 'laurier', 'BDT']]) {
    const before = search(dest, id, code);
    const after = search(dest, id, code, { bankQuote: quoted(0.02, dest, code) });
    equal([id, after.length, mine(after).length], [id, before.length + 1, 1]);
    const prices = (routes) => routes.filter((r) => !r.bankQuote).map((r) => [r.key, r.total]).sort();
    equal(prices(after), prices(before));
    equal(after.some((r) => r.kind === 'school' && r.priceType !== 'yours'), true);
  }
});
test('the row carries the name of the bank, or says your bank', () => {
  const name = (typed) => mine(search('CAD', 'laurier', 'NGN', { bankQuote: quoted(0.02, 'CAD', 'NGN', typed) }))[0].name;
  equal([name(''), name('GTBank'), name('  ')], ["Your bank's quote", "GTBank's quote", "Your bank's quote"]);
  const [route] = mine(search('CAD', 'laurier', 'NGN', { bankQuote: quoted(0.02, 'CAD', 'NGN', '<b>x</b>') }));
  equal([routeRow(route, 'NGN', '', today).includes('<b>x'), routeCard(route, 'NGN').includes('<b>x')], [false, false]);
  equal(routeRow(route, 'NGN', '', today).includes('Your quote'), true);
});
test('the maths matches the portal quote box, plus the wire costs', () => {
  const mid = mids.CAD.NGN;
  const total = schoolTotal({ rate: mid * 1.01, fee: 5000 }, 10000, mid);
  const [portal] = search('CAD', 'laurier', 'NGN', { quote: { total, fee: 5000 } }).filter((r) => r.kind === 'school');
  const [bank] = mine(search('CAD', 'laurier', 'NGN', { bankQuote: { name: '', total, fee: 5000 } }));
  near(bank.costs.markup, portal.costs.markup, 1e-6);
  const extra = bank.total - portal.total;
  near(extra, (15 + 25 / mids.CAD.USD) * mid, 1e-3);
  near(sum(bank.costs.fees), 5000 + extra, 1e-6);
  near(bank.cad * bank.mid + bank.costs.markup + sum(bank.costs.fees) + sum(bank.costs.taxes), bank.total, 1e-6);
});
test('a total with the fee inside does not pretend to know the fee', () => {
  const [bank] = mine(search('CAD', 'laurier', 'NGN', { bankQuote: quoted(0.02, 'CAD', 'NGN') }));
  near(bank.costs.markup, 10000 * mids.CAD.NGN * 0.02, 1e-6);
  const html = routeCard(bank, 'NGN');
  equal(html.includes("Exchange-rate markup and your bank's fee"), true);
  equal(html.includes('Banks in the middle (typical)'), true);
});
test('a school that takes wires is paid directly, the others through your own account', () => {
  const [direct] = mine(search('CAD', 'mcmaster', 'NGN', { bankQuote: quoted(0.02, 'CAD', 'NGN') }));
  equal([direct.kind, direct.uncertain, direct.steps[0]], ['wire', false, "Ask your bank for a wire in Canadian dollars to the school's account."]);
  equal(direct.costs.fees.some((line) => line.charge === 100), true);
  equal(direct.costs.fees.some((line) => line.name.includes('incoming')), false);
  const [own] = mine(search('CAD', 'laurier', 'NGN', { bankQuote: quoted(0.02, 'CAD', 'NGN', 'GTBank') }));
  equal([own.kind, own.uncertain, own.steps[0].startsWith('Send the money with GTBank to your own Canadian bank account. Send about CA$10,')], ['own-account', true, true]);
  equal(own.warnings.some((w) => w.includes('may not be allowed')), true);
  const [us] = mine(search('USD', 'nyu', 'PKR', { bankQuote: quoted(0.02, 'USD', 'PKR') }));
  equal([us.kind, us.unconfirmed, us.warnings.some((w) => w.includes('eCheck/ACH'))], ['own-account', true, true]);
});
test('it can be the cheapest, and its saving is against the cheapest portal price', () => {
  const routes = search('CAD', 'mcmaster', 'NGN', { bankQuote: quoted(0, 'CAD', 'NGN') });
  const [bank] = mine(routes);
  const portal = routes.filter((r) => r.kind === 'school' && r.total !== null && r.feeKnown).sort((a, b) => a.total - b.total)[0];
  equal([bank.badges.includes('Cheapest'), bank.feeKnown, groupRoutes(routes)[0].routes[0] === bank], [true, true, true]);
  near(bank.savingCad, 10000 * (portal.markup - bank.markup), 1e-6);
  equal(headline(routes).endsWith("with your bank's quote"), true);
  equal(mine(search('CAD', 'mcmaster', 'NGN', { bankQuote: quoted(0.3, 'CAD', 'NGN') }))[0].badges.includes('Cheapest'), false);
});
test('both quotes can be used together', () => {
  const routes = search('CAD', 'mcmaster', 'NGN', { quote: quoted(0.05, 'CAD', 'NGN'), bankQuote: quoted(0.01, 'CAD', 'NGN') });
  equal(routes.map((r) => [r.kind, r.priceType]), [['wire', 'yours'], ['school', 'yours']]);
  near(mine(routes)[0].savingCad, (routes[1].total - routes[0].total) / mids.CAD.NGN, 1e-6);
});
test("Nepal's 3% is on a bank quote too, and the card says we added it", () => {
  const [bank] = mine(search('CAD', 'laurier', 'NPR', { bankQuote: quoted(0.01, 'CAD', 'NPR') }));
  near(bank.costs.taxes[0].amount, bank.exchanged * 0.03, 1e-6);
  equal(bank.warnings.filter((w) => w.startsWith('We added')).length, 2);
});

test('a lower bank quote that may not be allowed never lets the portal be called the cheapest', () => {
  const routes = search('CAD', 'laurier', 'NGN', { bankQuote: quoted(0.02, 'CAD', 'NGN') });
  equal(headline(routes), 'Cheapest option we can confirm: PayMyTuition');
  equal(mine(routes)[0].badges.includes('Cheapest'), false);
  const html = routeCard(mine(routes)[0], 'NGN');
  equal([html.includes('class="save"'), html.includes("less than your school's portal, if your bank can send it this way")], [false, true]);
});

finish('bank-quote');
