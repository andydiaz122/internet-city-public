// Paint on the ground after years of tyres and shoes. It lies in the same asphalt as the road beside it, so it goes first from
// the tops of the same stones, and the same seams and cracks run through it. It has no light of its own: in the shade of a tree
// it is as dark as the road under that tree.
import { abs, exp, float, max, mix, positionView, positionWorld, select, smoothstep, texture, vec2, vec3 } from 'three/tsl';
import { SQUARE } from '../../plan.js';
import { GUTTER, ROAD } from '../layout.js';
import { ROAD_MAP } from '../roadMap.js';
import { asphalt } from './road.js';
import { ARCS, GRAIN, sheets } from './sheets.js';

const DUST = vec3(0.2, 0.195, 0.19); // what tyres leave on it
const FAR = { from: 7, to: 30 }; // metres: from here on single stones become smaller than a pixel, and only their share is left

/** Where a point of the world lies in the plan of its street, counted as the road counts: see asphalt(). */
function streetPlan() {
  const p = positionWorld.xz, across = abs(p.x).greaterThan(abs(p.y));
  const street = select(across, select(p.x.greaterThan(0), 1, 3), select(p.y.lessThan(0), 0, 2)); // the order of ARM_IDS
  const t = select(across, p.y, p.x).mul(select(select(across, p.x.greaterThan(0), p.y.lessThan(0)), 1, -1));
  return { t, s: max(abs(p.x), abs(p.y)).sub(SQUARE.half), street };
}

/** @param colour the paint when it was new  @param been 1 where it has been walked along  @param spared for words, which have to stay readable
 *  @returns {{colour, cover, ragged}} cover: how much of it is left here, 0 to 1; ragged: metres by which its edge strays */
export function oldPaint(kit, { colour, been = float(0), spared = 0 }) {
  const plan = streetPlan(), t = plan.t.toVar(), s = plan.s.toVar(), at = vec2(t, s.add(float(plan.street).mul(ROAD_MAP.apart))).toVar();
  const road = asphalt(kit, at), { medium, small, light } = road, flake = kit.clouds(0.23).g.toVar(), far = smoothstep(FAR.from, FAR.to, positionView.z.negate()).toVar();
  const away = abs(t).toVar(), onRoad = away.lessThan(ROAD - GUTTER).and(s.greaterThan(0.3));
  // On the way down the street all lines lie side by side where everybody drives; the last metres to a door are nobody's way.
  const trunk = smoothstep(4.4, 2.7, away).mul(smoothstep(-0.5, 7, s)).toVar();
  const tyres = select(onRoad, road.track.add(exp(road.lane.sub(2.35).div(0.3).pow(2).negate()).mul(0.5)), 0).toVar();
  const stone = texture(sheets.grain.texture, at.div(GRAIN)).toVar(), setts = texture(sheets.arcsRelief.texture, positionWorld.xz.mul(vec2(1, -1)).div(ARCS.size)).b;
  const onSetts = s.lessThan(-3.86).and(away.greaterThan(3.17)).and(positionWorld.xz.length().greaterThan(10.47));
  // How far one stone of the asphalt, or one grain of the pavement, stands out of the paint: about -1 to 2.
  const chip = select(onRoad, light.sub(0.115).div(0.055), stone.g.mul(0.6).add(stone.b.mul(0.4)).sub(0.7).div(0.16)).clamp(-1.5, 2.5).toVar();

  const tired = flake.sub(0.5).mul(0.42).add(medium.sub(0.5).mul(0.36)).add(small.g.sub(0.5).mul(0.34)).add(0.012).add(tyres.mul(0.145)).add(trunk.mul(0.05)).add(been.mul(0.165 - spared)).sub(spared).min(0.25).toVar(); // however old, a line can be followed
  const through = select(onRoad, max(max(road.tar, road.crack), road.hole.mul(road.setts.b.oneMinus())), select(onSetts, setts.oneMinus().mul(1 - spared * 5), 0)); // seams, cracks, joints
  const flaked = smoothstep(0.34, 0.08, tired.add(chip.mul(0.15))), share = float(0.845).sub(tired.mul(1.12)).clamp(0.3, 1);
  const rubbed = chip.mul(0.17).add(1).clamp(0.62, 1.4).mul(mix(0.9, 1.06, road.broad)), dusty = float(0.05).add(trunk.mul(0.3)).add(been.mul(0.12)).add(tyres.mul(0.08)).add(medium.sub(0.5).mul(0.16)).clamp(0, 0.6);
  return {
    colour: mix(colour, DUST, dusty).mul(mix(rubbed, 1, far)),
    cover: mix(flaked, share, far).mul(through.oneMinus()),
    ragged: chip.mul(0.0028).add(flake.sub(0.5).mul(0.014)).add(small.b.sub(0.5).mul(0.008)).mul(far.oneMinus()),
  };
}
