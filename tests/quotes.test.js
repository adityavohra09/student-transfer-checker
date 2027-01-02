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
test('delivery days must be a whole number up to 60', () => {
  const daysError = (days) => 'days' in checkQuote({ ...good, days }, today).errors;
  equal(['0', '14', '2.5', '90', 'x'].map(daysError), [false, false, true, true, true]);
});
test('school services and alternatives are told apart', () => {
  equal(['Flywire', 'Wise', 'Bank wire'].map(channelKind), ['school', 'alternative', 'alternative']);
});
test('a chosen school only offers its official channels', () => {
  equal(channelGroups({ officialChannels: ['PayMyTuition'] })[0].channels, ['PayMyTuition']);
  equal(channelGroups(null)[0].channels, ['PayMyTuition', 'Convera', 'Flywire', 'TransferMate']);
});

test('the example in an error uses the digit grouping of the currency', () => {
  const error = (currency) => checkQuote({ total: 'abc', currency }, '2027-01-02').errors.total;
  equal([error('INR').includes('13,45,000'), error('CNY').includes('1,345,000')], [true, true]);
});

finish('quotes');
