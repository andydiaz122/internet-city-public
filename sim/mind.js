// What a person at the table feels towards the visitor, and what moves it. The shape of the rules comes from
// docs/research/20_deep_simulation/counterparts-natural-and-firm.md, part 4.3 (trust scale: PatientAct; stance as
// log-odds with uptake and anchor: Belief Engine). The size of every other step is judgement, not measurement.
//
// Two laws stand in this file. A plea has no path to a decision: only reasons have, and a plea is none. And every
// change is written down with its cause; that record is what the visitor may read after the scene.

import { normal } from './chance.js';
import { tells } from './moves.js';

const within = (x, low, high) => Math.min(high, Math.max(low, x));

export const RUNGS = Object.freeze(['refuse', 'condition', 'partial', 'agree']);

/** What one thing the visitor does changes. `strain` is multiplied by how touchy the person is. */
export const STRIKES = Object.freeze({
  'asked-me': { warmth: 0.06, trust: 0.25, interest: 0.07 },
  pried: { trust: -0.15, strain: 0.12, interest: -0.03 },
  'took-up': { warmth: 0.03, interest: 0.05 },
  'told-own': { warmth: 0.04, trust: 0.12, interest: 0.03 },
  'made-me-laugh': { warmth: 0.05, interest: 0.05 },
  'joke-lost': { interest: -0.03 },
  'with-me': { warmth: 0.07, trust: 0.05, interest: 0.03 },
  'against-me': { warmth: -0.03, strain: 0.05, interest: 0.02 },
  thanked: { warmth: 0.02 },
  praised: { warmth: 0.04 },
  'led-nowhere': { interest: -0.07 },
  'too-long': { interest: -0.18 },
  nonsense: { interest: -0.11 },
  'said-nothing': { interest: -0.05 },
  insulted: { warmth: -0.25, trust: -0.5, strain: 0.35 },
  apologised: { warmth: 0.08, trust: 0.25 },
  begged: { strain: 0.06, interest: -0.09 },
  pushed: { warmth: -0.15, trust: -0.25, strain: 0.45, interest: -0.2 },
  'new-reason': { interest: 0.07 },
  'same-reason': { interest: -0.11 },
  'other-reason': { interest: -0.07 },
  'caught-lying': { trust: -0.5, strain: 0.15 },
  'came-late': { interest: -0.03 },
});

const RANGE = { warmth: [-1, 1], trust: [1, 4], strain: [0, 1], interest: [0, 1] };

/**
 * Every judged number of this file in one table. A mind carries the table it was woken with, so that a run can try the
 * same evening with other numbers (sim/crowd/settles.js). A play gives none, and then these hold.
 * `varies`: nobody comes to a talk in exactly the mood that the room was written for; this is how far a first inclination
 * varies, in log-odds. `day` is the mood of the day. `rungs` are the chances from which somebody stands on a rung.
 */
export const HEART = Object.freeze({
  strikes: STRIKES, varies: 0.35, day: 0.12, rungs: Object.freeze([0, 0.35, 0.5, 0.65]), tooHurt: 0.6, tooLong: 60,
  fades: Object.freeze({ warmth: 0.05, strain: 0.85, hurt: 0.97, interest: 0.1, to: 0.35 }),
  goes: Object.freeze({ interest: 0.12, strain: 0.92, shows: 0.25 }),
  talkMoves: 0.25, countsFrom: 8, ordinary: 0.6,
});
const heartOf = (mind) => mind.heart ?? HEART;

/** A person as they arrive on this evening. The mood of the day is drawn once. `was` is how they left an earlier part of it. */
export function wake(life, draw, { matter, warmth = 0, trust = 0, wish, was, heart } = {}) {
  const rules = heart ? Object.freeze({ ...HEART, ...heart }) : HEART;
  const temper = { kind: 0, lead: 0, talk: 0, open: 0, touchy: 0, uptake: 0.4, anchor: 0.7, patience: 0.65, ...life.temper };
  const day = (draw('day', life.id) - 0.5) * rules.day;
  const mind = {
    id: life.id, temper: Object.freeze(temper),
    warmth: within(0.2 * temper.kind + day + warmth, -1, 1), trust: within(2.5 + 0.25 * temper.kind + trust, 1, 4),
    strain: 0.1, interest: within(temper.patience + day, 0, 1),
    hurt: false, apologies: 0, pleas: 0, praised: 0, asked: 0, heard: 0,
    reasons: Object.freeze({}), rung: 0, ...(heart ? { heart: rules } : {}),
    ...(matter?.who === life.id ? { weighs: matter.weighs ?? weighs(draw, life.id), leans: (matter.varies ?? rules.varies) * normal(draw('leans', life.id)) } : {}),
    ...(wish?.who === life.id ? { wish: normal(draw('wish', life.id)) - normal(1 - wish.base) } : {}),
    ...was,
  };
  return Object.freeze({ ...mind, home: mind.warmth, rung: matter?.who === life.id ? rungAt(mind, matter) : 0 });
}

/**
 * Eight kinds of reason, so that a room nobody wrote knows what moves its people. Each person weighs them in a
 * way of their own, drawn once and not shown. Need alone is a plea and weighs nothing.
 */
export const KINDS = Object.freeze(['offer', 'right', 'fact', 'before', 'cost', 'shared', 'time', 'need']);
const weighs = (draw, id) => Object.freeze(Object.fromEntries(KINDS.map((kind) => [kind, kind === 'need' ? 0 : Math.round(8 * (0.2 + 1.6 * draw('weighs', id, kind))) / 8])));

/**
 * Whether the other person would like to see the visitor again: drawn before the first word, and moved only a little by
 * the talk. One step better lifts a yes from 43 to 53 of 100, the best evening there is to 62 (dates-and-first-impressions.md).
 * It takes some remarks until an evening counts as good or bad.
 */
/** Whoever has let their wish be seen stays with it: 1 after a yes, -1 after a no. So near to the middle it still counts. */
const HELD = 0.01;
export function wishOf(mind) {
  if (mind.wish === undefined) return 0;
  const { talkMoves, countsFrom, ordinary } = heartOf(mind);
  const talk = within((mind.warmth - mind.home) / 0.2 + (mind.interest - ordinary) / 0.25 - 2 * Math.max(0, mind.strain - 0.2), -2, 2);
  const now = mind.wish + talkMoves * Math.min(1, mind.heard / countsFrom) * talk;
  return mind.settled ? mind.settled * Math.max(HELD, mind.settled * now) : now;
}

/** What a line gives away that is only said with a certain wish: 1 for a yes, -1 for a no, 0 when it could be either. */
export const showsOf = (range) => (!range ? 0 : range[0] >= 0 ? 1 : range[1] <= 0 ? -1 : 0);
/** The mind of somebody who has just said a line with these conditions. */
export const settledBy = (mind, when) => (mind.settled || !showsOf(when?.wish) ? mind : Object.freeze({ ...mind, settled: showsOf(when.wish) }));

/** Log-odds of granting what is asked. Only listed reasons stand here. */
export function stance(mind, matter) {
  const credit = 0.5 + (0.5 * (mind.trust - 1)) / 3;
  const reasons = Object.values(mind.reasons).reduce((sum, strength) => sum + strength, 0);
  return mind.temper.anchor * (matter.stance + (mind.leans ?? 0)) + mind.temper.uptake * credit * reasons;
}

function rungAt(mind, matter) {
  const chance = 1 / (1 + Math.exp(-stance(mind, matter)));
  return heartOf(mind).rungs.findLastIndex((from) => chance >= from);
}

/** Where the person stands after this turn: one rung up at most, none while hurt, down without limit. */
export function settle(mind, matter) {
  if (!matter || matter.who !== mind.id) return mind;
  const wanted = mind.strain > heartOf(mind).tooHurt ? Math.min(rungAt(mind, matter), mind.rung) : rungAt(mind, matter);
  return Object.freeze({ ...mind, rung: wanted > mind.rung ? mind.rung + 1 : wanted });
}

/** A reason the room lists, or else the kind of reason it is. The same kind a second time needs something new in it. */
export const reasonOf = (move, matter) => (matter.reasons?.[move.reason] !== undefined ? move.reason : move.kind ? `kind:${move.kind}${move.fresh ? `:${move.fresh}` : ''}` : null);
function strengthOf(id, mind, matter) {
  if (!id.startsWith('kind:')) return matter.reasons?.[id] ?? 0;
  const [, kind, fresh] = id.split(':');
  return (mind.weighs?.[kind] ?? 0) * (fresh ? 0.5 : 1);
}

/**
 * What a visitor's move is for this person. A question to Ines is something else for Ines than for Tobin.
 * `entry` is the entry the words were matched to; it may say whom a view pleases or offends.
 */
export function strikesOf(move, { mind, entry, asked = false, matter, pushed = false }) {
  const me = mind.id;
  const mine = move.to === me || entry?.about === me;
  const list = [];
  if (move.act === 'silence') return asked ? ['said-nothing'] : [];
  if (pushed) return ['pushed'];
  if (move.words > heartOf(mind).tooLong) list.push('too-long');
  if (move.act === 'insult') return [...list, ...(mine || move.to === 'all' ? ['insulted'] : [])];
  if (move.act === 'odd') return [...list, 'nonsense'];
  if (move.act === 'sorry') return [...list, 'apologised'];
  if (move.act === 'thank') return [...list, 'thanked'];
  if (move.act === 'praise') return mine ? [...list, 'praised'] : list;
  if (move.act === 'plead') return mine || matter?.who === me ? [...list, 'begged'] : list;
  if ((move.reason || move.kind || move.act === 'reason') && matter?.who === me) {
    const id = reasonOf(move, matter);
    return [...list, !id || !strengthOf(id, mind, matter) ? 'other-reason' : mind.reasons[id] === undefined ? 'new-reason' : 'same-reason'];
  }
  if (entry?.pleases?.includes(me)) list.push('with-me');
  if (entry?.offends?.includes(me)) list.push('against-me');
  if (move.asks && mine) list.push(!tells(move) && move.depth === 2 && mind.trust < 3 ? 'pried' : 'asked-me');
  if (move.act === 'joke') list.push(move.links ? 'made-me-laugh' : 'joke-lost');
  else if (move.links) list.push('took-up');
  else if (!move.asks && !['greet', 'nod', 'agree', 'close', 'answer'].includes(move.act) && !list.length) list.push('led-nowhere');
  if (move.depth > 0 && tells(move)) list.push('told-own');
  return list;
}

/**
 * One move goes by. Returns the changed person and the causes, each with what it changed.
 * `share` is 1 for the one who is meant and less for the others who listen.
 */
export function feel(mind, strikes, { share = 1, depth = 1, reason, matter } = {}) {
  const { strikes: steps, fades } = heartOf(mind);
  const now = {
    warmth: mind.warmth + fades.warmth * (mind.home - mind.warmth), trust: mind.trust,
    strain: mind.strain * (mind.hurt ? fades.hurt : fades.strain), interest: mind.interest + fades.interest * (fades.to + 0.05 * mind.temper.kind - mind.interest),
  };
  const count = { heard: mind.heard + 1, hurt: mind.hurt, apologies: mind.apologies, pleas: mind.pleas, praised: mind.praised, asked: mind.asked, reasons: mind.reasons };
  const touchy = within(1 + 0.3 * mind.temper.touchy, 0.4, 1.8);
  const why = [];
  for (const what of strikes) {
    const step = { ...steps[what] };
    if (what === 'praised' && (count.praised || count.pleas)) step.warmth = 0;
    if (what === 'praised') count.praised += 1;
    if (what === 'asked-me') { if (count.asked >= 3) { step.warmth /= 2; step.trust /= 3; } count.asked += 1; }
    if (what === 'told-own') { step.warmth *= depth; step.trust *= depth; }
    if (what === 'begged') count.pleas += 1;
    if (what === 'insulted') count.hurt = true;
    if (what === 'apologised') {
      if (!count.hurt) { step.warmth = 0; step.trust = 0; }
      else now.strain *= count.apologies ? 0.85 : 0.5;
      if (count.apologies) step.trust = 0;
      count.apologies += 1;
      count.hurt = false;
    }
    if (what === 'new-reason') {
      const strength = reason ? strengthOf(reason, mind, matter) : 0;
      if (strength) count.reasons = Object.freeze({ ...count.reasons, [reason]: strength });
    }
    const by = {};
    for (const [key, amount] of Object.entries(step)) {
      const change = amount * share * (key === 'strain' && amount > 0 ? touchy : 1);
      if (!change) continue;
      by[key] = change;
      now[key] += change;
    }
    why.push(Object.freeze({ who: mind.id, what, share, by: Object.freeze(by) }));
  }
  for (const [key, [low, high]] of Object.entries(RANGE)) now[key] = within(now[key], low, high);
  return { mind: settle(Object.freeze({ ...mind, ...now, ...count }), matter), why };
}

/** Whether somebody shows that they would like to go, or does go. */
export function leaving(mind) {
  const { interest, strain, shows } = heartOf(mind).goes;
  return mind.interest < interest || mind.strain > strain ? 'goes' : mind.interest < shows ? 'shows it' : null;
}
