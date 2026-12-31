import test from 'node:test';
import assert from 'node:assert/strict';
import { predict, sample } from '../src/physics.js';

function near(actual, expected, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} ≠ ${expected}`);
}

test('two wings offline: plenty of daytime power, too little energy for the eclipse', () => {
  const p = predict();
  near(p.solar, 196.56);
  assert.equal(p.demand, 120);
  assert.equal(p.reserve, 52);
  near(p.peak, 118.671);
  near(p.end, 44.9867894737);
  near(p.peak - p.end, 70 / 0.95);
  assert.equal(p.tasks, 150);
  assert.ok(p.margin > 0);
  assert.equal(p.success, false);
  assert.ok(sample({}, 86.66).battery > p.reserve);
  assert.ok(sample({}, 86.67).battery < p.reserve);
});

test('nominal fault: reducing compute by 5 kW works, 4 kW does not', () => {
  const best = predict({ load: 95 });
  near(best.end, 52.4111315789);
  assert.equal(best.tasks, 142.5);
  assert.equal(best.success, true);
  assert.equal(predict({ load: 96 }).success, false);
});

test('the minimum workload is independent of battery and radiator margin', () => {
  const p = predict({ load: 89 });
  assert.ok(p.end > p.reserve && p.margin > 0);
  assert.equal(p.success, false);
  assert.equal(predict({ load: 90 }).tasks, 135);
  assert.equal(predict({ load: 90 }).success, true);
  assert.equal(predict({ load: 90, wings: 11 }).success, false);
});

test('restoring a wing recovers full IT load; charging is capped before sunset', () => {
  const p = predict({ wings: 13 });
  near(p.solar, 212.94);
  assert.equal(p.success, true);
  assert.equal(p.peak, 130);
  near(p.end, 56.3157894737);
  const full = { wings: 14 };
  assert.equal(sample(full, 50).battery, 130);
  assert.equal(sample(full, 55).battery, 130);
  near(sample(full, 56).battery, 130 - 2 / 0.95);
  near(predict(full).end, p.end);
});

test('radiators use both faces, less the absorbed environmental flux', () => {
  const p = predict({ wings: 14 });
  near(p.rejected, 150.4177416696);
  assert.equal(p.heat, 130);
  near(p.margin, 20.4177416696);
  const hot = predict({ wings: 14, panels: 10 });
  assert.ok(hot.end > hot.reserve && hot.tasks > 135);
  near(hot.margin, -4.651881942);
  assert.equal(hot.success, false);
  assert.equal(predict({ wings: 14, panels: 11 }).success, true);
  assert.equal(predict({ load: 95, panels: 10 }).success, true);
  assert.equal(predict({ load: 90, panels: 9 }).success, false);
});

test('eclipse starts at 55 and ends at 90 without a jump in stored energy', () => {
  const params = { load: 90 };
  const p = predict(params);
  assert.deepEqual(sample(params, 0), {
    battery: 52, day: 1, solar: p.solar, processed: 0, arrival: 0,
  });
  assert.equal(sample(params, 54.999).day, 1);
  assert.deepEqual(sample(params, 55), {
    battery: p.peak, day: 0, solar: 0, processed: 82.5, arrival: 0,
  });
  assert.equal(sample(params, 89.999).day, 0);
  assert.deepEqual(sample(params, 90), {
    battery: p.end, day: 1, solar: p.solar, processed: p.tasks, arrival: 1,
  });
  assert.deepEqual(sample(params, -2), sample(params, 0));
  assert.deepEqual(sample(params, 95), sample(params, 90));
});

test('daytime deficit draws from battery at the discharge efficiency and stops at zero', () => {
  const outage = { wings: 0, panels: 0 };
  near(sample(outage, 12.5).battery, 52 - 25 / 0.95);
  assert.equal(predict(outage).peak, 0);
  assert.equal(predict(outage).end, 0);
  assert.equal(predict(outage).rejected, 0);
  assert.equal(predict(outage).success, false);
});

test('hardware limits apply to both forecast and preview', () => {
  assert.deepEqual(predict({ wings: 15, load: 120, panels: 15 }), predict({ wings: 14 }));
  assert.deepEqual(sample({ wings: 12.9, load: -1 }, 11), sample({ load: 0 }, 11));
  assert.throws(() => predict({ load: NaN }), TypeError);
  assert.throws(() => sample({}, Infinity), TypeError);
});

test('all 19,695 whole-unit configurations agree at sunset and sunrise', () => {
  for (let wings = 0; wings <= 14; wings++) {
    for (let panels = 0; panels <= 12; panels++) {
      for (let load = 0; load <= 100; load++) {
        const params = { wings, panels, load };
        const p = predict(params);
        const dawn = sample(params, 90);
        assert.equal(sample(params, 55).battery, p.peak);
        assert.equal(dawn.battery, p.end);
        assert.equal(dawn.processed, p.tasks);
        assert.ok(p.end >= 0 && p.end <= p.peak && p.peak <= 130);
        // Independent feasibility threshold: 55 min must also repay 35 min of discharge.
        const energyOK = wings * 16.38 >= (20 + load) * (1 + 35 / (55 * 0.95 ** 2));
        const thermalOK = panels * 12.534811805804 >= 30 + load;
        assert.equal(p.success, energyOK && thermalOK && load >= 90);
      }
    }
  }
});
