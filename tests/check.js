// A tiny test helper, so tests run with plain Node and nothing to install.
const log = typeof console === 'undefined' ? print : (text) => console.log(text);
let passed = 0;
const failures = [];

export function test(name, run) {
  try {
    run();
    passed += 1;
  } catch (error) {
    failures.push(name);
    log(`FAIL ${name}: ${error.message}`);
  }
}

export function equal(actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`expected ${e}, got ${a}`);
}

export function near(actual, expected, tolerance = 1e-9) {
  if (!(Math.abs(actual - expected) <= tolerance)) throw new Error(`expected about ${expected}, got ${actual}`);
}

export function finish(file) {
  log(`${file}: ${passed} passed, ${failures.length} failed`);
  if (failures.length) throw new Error('Some tests failed');
}
