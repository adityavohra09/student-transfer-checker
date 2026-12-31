import { test, equal, finish } from './check.js';
import { checkQuote, channelKind, channelGroups } from '../quotes.js';

const today = '2026-12-31';
const good = { provider: 'Convera', total: '1,345,000', fee: '', date: '2026-12-30', time: '', days: '' };

test('a complete quote is read into numbers', () => {
  const { errors, quote } = checkQuote({ ...good, fee: '500', days: '3' }, today);
  equal(errors, {});
  equal(quote, { provider: 'Convera', kind: 'school', total: 1345000, fee: 500, date: '2026-12-30', time: null, days: { min: 3, max: 3 } });
});
test('blank optional fields stay unknown instead of becoming zero', () => {
  const { quote } = checkQuote(good, today);
  equal([quote.fee, quote.days, quote.time], [null, null, null]);
});
test('missing provider, total and date are each explained', () => {
  equal(Object.keys(checkQuote({ ...good, provider: '', total: '', date: '' }, today).errors), ['provider', 'total', 'date']);
});
test('a future date is refused', () => equal(Object.keys(checkQuote({ ...good, date: '2027-01-01' }, today).errors), ['date']));
test('a fee must be smaller than the total it is part of', () => {
  equal(Object.keys(checkQuote({ ...good, fee: '1345000' }, today).errors), ['fee']);
});
test('delivery days must be a sensible whole number', () => {
  equal(['2.5', '0', '90', 'x'].map((days) => Object.keys(checkQuote({ ...good, days }, today).errors)[0]), ['days', 'days', 'days', 'days'].map((x, i) => (i === 1 ? undefined : x)));
});
test('school services and alternatives are told apart', () => {
  equal(['Flywire', 'Wise', 'Bank wire'].map(channelKind), ['school', 'alternative', 'alternative']);
});
test('a chosen school only offers its official channels', () => {
  equal(channelGroups({ officialChannels: ['PayMyTuition'] })[0].channels, ['PayMyTuition']);
  equal(channelGroups(null)[0].channels, ['PayMyTuition', 'Convera', 'Flywire', 'TransferMate']);
});

finish('quotes');
