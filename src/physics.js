// One teaching orbit, with power in kW, stored energy in kWh and time in minutes.
// The mission starts at sunrise with the battery exactly at its protected reserve.
const DAY = 55;
const ORBIT = DAY + 35;
const CAPACITY = 130;
const RESERVE = CAPACITY * 0.4;
const EFFICIENCY = 0.95; // Each direction, not the round trip.
const WING_POWER = 18.2 * 6 * 0.150;
const AUXILIARIES = 20;
const THERMAL_ALLOWANCE = 10;
const TASK_TARGET = 135;

const SIGMA = 5.670374419e-8;
const NET_FLUX = 0.9 * SIGMA * 300 ** 4 - 100; // W/m², including environmental heating.
const PANEL_REJECTION = 2 * 4 * 5 * NET_FLUX / 1000;

function bounded(value, max) {
  if (!Number.isFinite(value)) throw new TypeError('Expected a finite number');
  return Math.min(max, Math.max(0, value));
}

function plan({ wings = 12, load = 100, panels = 12 } = {}) {
  const solar = Math.floor(bounded(wings, 14)) * WING_POWER;
  const it = bounded(load, 100);
  const demand = it + AUXILIARIES;
  const excess = solar - demand;
  return {
    solar, it, demand,
    rejected: Math.floor(bounded(panels, 12)) * PANEL_REJECTION,
    dayRate: excess >= 0 ? excess * EFFICIENCY : excess / EFFICIENCY,
    nightRate: -demand / EFFICIENCY,
  };
}

// Direct integration avoids frame-rate drift. Curtail unused sunlight when full.
// Continue below reserve in a failed preview so its shortfall remains visible.
function energyAt(p, minute) {
  const daylight = Math.min(minute, DAY);
  const eclipse = minute - daylight;
  const charged = Math.min(CAPACITY, RESERVE + p.dayRate * daylight / 60);
  return Math.max(0, charged + p.nightRate * eclipse / 60);
}

export function predict(params = {}) {
  const p = plan(params);
  const peak = energyAt(p, DAY);
  const end = energyAt(p, ORBIT);
  const heat = p.demand + THERMAL_ALLOWANCE;
  const margin = p.rejected - heat;
  const tasks = p.it * ORBIT / 60;
  return {
    solar: p.solar, demand: p.demand, reserve: RESERVE, peak, end,
    heat, rejected: p.rejected, margin, tasks,
    success: end >= RESERVE && margin >= 0 && tasks >= TASK_TARGET,
  };
}

export function sample(params = {}, minute = 0) {
  const p = plan(params);
  const t = bounded(minute, ORBIT);
  const arrival = Number(t === ORBIT);
  const day = Number(t < DAY || arrival);
  return {
    battery: energyAt(p, t),
    day,
    solar: p.solar * day,
    processed: p.it * t / 60,
    arrival,
  };
}
