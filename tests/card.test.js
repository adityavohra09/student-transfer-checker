import { test, equal, near, finish } from './check.js';
import { cardRule, cardCost } from '../card.js';

test('reads the credit card fee from the school data', () => {
  equal(cardRule('2.5% fee'), { status: 'fee', share: 0.025 });
  equal(cardRule('2.25% credit, 1.5% debit (Flywire)'), { status: 'fee', share: 0.0225 });
});
test('refused cards and unknown fees are kept apart', () => {
  equal(cardRule('Not accepted').status, 'refused');
  equal(['Not stated', 'Through Flywire', 'Convenience fee'].map((t) => cardRule(t).status), ['unknown', 'unknown', 'unknown']);
});
test('card cost adds the school fee and the foreign-transaction fee', () => near(cardCost(20000, 0.025, 0.03), 1100));

finish('card');
