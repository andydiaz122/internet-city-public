// A little articulated figure, facing +z. All parts are instances of one sphere.
// Dimensions below are in metres on a 1.80 m figure. Seats and bicycle contacts
// come from the scene, so they stay in the same place when the visitor grows.
import { Color, DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, MeshStandardNodeMaterial, Quaternion, Sphere, SphereGeometry, Vector3 } from 'three/webgpu';
import { Face } from './motion/face.js';
import { bump, Glide, rise, Spring } from './motion/glide.js';
import { DEFAULT_LOOK, whole } from './outfit.js';

export { CHOICES, DEFAULT_LOOK } from './outfit.js';

const UP = new Vector3(0, 1, 0);
const INK = new Color('#29232a'), LIP = new Color('#703936'), WHITE = new Color('#fff6e2');
const PARTS = 80;
const widthOf = { slim: 0.88, usual: 1, sturdy: 1.1, heavy: 1.2 };
const limit = (v, reach) => Math.max(-reach, Math.min(reach, v));

function drawing(group) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.82 });
  const mesh = new InstancedMesh(new SphereGeometry(1, 12, 9), material, PARTS);
  mesh.name = 'Figure';
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.boundingSphere = new Sphere(new Vector3(0, 1, 0), 1.7);
  group.add(mesh);
  const unit = new Matrix4(), local = new Matrix4(), scale = new Vector3();
  const middle = new Vector3(), axis = new Vector3(), q = new Quaternion();
  let i = 0, dye = true;
  function add(colour) {
    mesh.setMatrixAt(i, local.premultiply(unit));
    if (dye) mesh.setColorAt(i, colour);
    i++;
  }
  return {
    fit(size) { unit.makeScale(size, size, size); dye = true; },
    oval(colour, x, y, z, w, h, d, tilt = 0, frame = null) {
      local.makeRotationZ(tilt).scale(scale.set(w, h, d)).setPosition(x, y, z);
      if (frame) local.premultiply(frame);
      add(colour);
    },
    link(colour, a, b, radius) {
      const half = axis.subVectors(b, a).length() * 0.5;
      local.compose(middle.lerpVectors(a, b, 0.5), q.setFromUnitVectors(UP, axis.normalize()), scale.set(radius, half + radius * 0.8, radius));
      add(colour);
    },
    end() {
      mesh.count = i;
      mesh.instanceMatrix.needsUpdate = true;
      if (dye) mesh.instanceColor.needsUpdate = true;
      dye = false;
      i = 0;
    },
    light(on) { material.emissive.setHex(on ? 0x43382e : 0); },
    dispose() { mesh.removeFromParent(); mesh.dispose(); mesh.geometry.dispose(); material.dispose(); },
  };
}

function portrait(oval, head, look, c, face, laugh) {
  const part = (colour, x, y, z, w, h, d, tilt) => oval(colour, x, y, z, w, h, d, tilt, head);
  const hair = look.hair, hat = look.hat, smile = face.smile + 0.6 * laugh;
  part(c.skin, 0, 0, 0, 0.139, 0.158, 0.134);
  part(c.skin, 0, -0.016, 0.133, 0.018, 0.022, 0.018);
  if (look.beard !== 'none') part(look.beard === 'short' ? c.hairColour : c.stubble, 0, -0.091, 0.018, 0.113, 0.084, 0.099);
  for (const side of [-1, 1]) {
    const x = side * 0.052;
    part(c.skin, side * 0.134, -0.008, 0, 0.021, 0.035, 0.021);
    const lid = Math.max(0.08, 1 - face.blink - laugh * 0.37);
    if (look.glasses !== 'none') {
      part(INK, x, 0.011, 0.131, 0.05, look.glasses === 'round' ? 0.044 : 0.033, 0.009);
      part(WHITE, x, 0.011, 0.135, 0.044, look.glasses === 'round' ? 0.038 : 0.027, 0.009);
    }
    const z = look.glasses === 'none' ? 0.123 : 0.146;
    part(c.eyes, x + face.x * 0.016, 0.012 + face.y * 0.014, z, 0.014, 0.021 * lid, 0.009);
    part(WHITE, x - 0.003, 0.02 - 0.009 * face.blink, z + 0.008, 0.004, 0.004 * lid, 0.003);
    part(c.hairColour, x, 0.056 + 0.018 * face.brows, 0.117, 0.033, 0.007, 0.007, side * -0.11);
    part(LIP, side * 0.017, -0.06 + 0.009 * smile, 0.126, 0.02, 0.0045, 0.005, side * smile * 0.5);
  }
  if (look.glasses !== 'none') part(INK, 0, 0.017, 0.135, 0.024, 0.005, 0.006);
  part(LIP, 0, -0.06, 0.124, 0.023, 0.004 + 0.017 * Math.max(laugh, face.mouth), 0.008);
  if (hair !== 'none') {
    const short = hair === 'buzz', long = ['long', 'bob', 'waves'].includes(hair);
    part(c.hairColour, 0, 0.055, -0.035, 0.148, short ? 0.109 : 0.129, 0.142);
    if (long) {
      const reach = hair === 'bob' ? 0.14 : 0.233;
      for (const side of [-1, 1]) part(c.hairColour, side * 0.117, 0.063 - reach, -0.07, 0.053, reach, 0.09, side * 0.1);
    }
    if (['curls', 'waves'].includes(hair)) {
      for (let i = -2; i <= 2; i++) part(c.hairColour, i * 0.052, 0.137 - i * i * 0.01, 0.067, 0.053, 0.055, 0.06);
    } else if (!short) part(c.hairColour, 0.008, 0.12, 0.065, 0.128, 0.054, 0.077, hair === 'sweep' ? 0.27 : hair === 'part' ? -0.22 : -0.07);
  }
  if (hat !== 'none') {
    part(c.hatColour, 0, 0.112, -0.016, 0.165, 0.115, 0.165);
    if (hat === 'cap') part(c.hatColour, 0, 0.077, 0.127, 0.144, 0.016, 0.115);
    else part(c.hatColour, 0, 0.079, 0, 0.17, 0.052, 0.169);
  }
}

// Bend towards a preferred direction, perpendicular to the line between the ends.
// Each half of the limb has length r until the target is beyond its reach.
function bend(joint, start, end, r, towards, axis) {
  axis.subVectors(end, start);
  const half = axis.length() / 2;
  axis.normalize();
  towards.addScaledVector(axis, -towards.dot(axis)).normalize();
  return joint.lerpVectors(start, end, 0.5).addScaledVector(towards, Math.sqrt(Math.max(0, r * r - half * half)));
}

export async function createHero({ look = DEFAULT_LOOK, seed = 'hero' } = {}) {
  const group = new Group(), draw = drawing(group), face = new Face(seed);
  group.userData.bake = false;
  const chest = new Matrix4(), head = new Matrix4(), cupPose = new Matrix4(), eyes = [0, 0, 0];
  const pivot = new Vector3(), temp = new Vector3(), towards = new Vector3(), axis = new Vector3(), angles = new Euler();
  const shoulder = new Vector3(), elbow = new Vector3(), hand = new Vector3(), ankle = new Vector3();
  const legs = [1, -1].map((side) => ({ side, hip: new Vector3(), knee: new Vector3() }));
  const sitter = { legs, at: (point) => point.toArray(), size: 1 };
  const yaw = new Spring(), pitch = new Spring(), lean = new Glide(), sway = new Glide(), stride = new Spring();
  const actions = new Map();
  let outfit, c, size, width, target, seat, cup, lifted = false, ride;
  let phase = 0, footfalls = 0, now = 0, speed = 0, turn = 0;

  function dress(next) {
    outfit = whole(next);
    c = Object.fromEntries(['skin', 'top', 'bottom', 'hairColour', 'eyes', 'shoes', 'hatColour'].map((key) => [key, new Color(outfit[key])]));
    c.stubble = c.skin.clone().lerp(c.hairColour, 0.5);
    c.trim = c.top.clone().multiplyScalar(0.62);
    c.cuff = c.bottom.clone().multiplyScalar(outfit.bottomStyle === 'jeans' ? 1.35 : 0.75);
    size = sitter.size = (Number(outfit.height) || (outfit.body === 'a' ? 1.8 : 1.68)) / 1.8;
    width = widthOf[outfit.build] * (outfit.body === 'a' ? 1 : 0.91);
    draw.fit(size);
    update(0);
  }

  function act(name) {
    if (name === 'drink' && !(seat && cup)) return false;
    if (name === 'leanIn' || name === 'leanBack') lean.send(name === 'leanIn' ? 0.85 : -0.65, 1);
    actions.set(name, now);
    return true;
  }
  const since = (name) => now - (actions.get(name) ?? -100);
  const amount = (name, duration = 1.6) => bump(0, duration, since(name));

  function update(elapsed) {
    const dt = Math.min(0.1, elapsed);
    now += dt;
    face.update(dt);
    const contacts = ride?.contacts, bike = ride?.bike, sat = seat || contacts, mounted = bike?.seat ?? 1;
    const pace = sat ? 0 : speed / size, step = stride.follow(Math.min(1, pace / 1.3), 16, dt);
    const before = Math.floor(phase * 2), length = 1.18 + 0.23 * pace;
    phase = (phase + dt * pace / length) % 1;
    footfalls += (Math.floor(phase * 2) - before + 2) % 2;
    const beat = 2 * Math.PI * phase, laugh = amount('laugh', 2), nod = amount('nod', 0.7);
    const forward = 0.22 * lean.update(dt) + (bike && !seat ? 0.27 * mounted : Math.min(0.19, pace * 0.04));
    const swaySide = sway.update(dt) * 0.08 + 0.03 * step * Math.sin(beat);
    pivot.set(0, seat ? (seat.h ?? 0.45) / size + 0.085 : 0.891 - 0.036 * step * Math.cos(beat * 2), 0);
    if (contacts) {
      pivot.x = (bike.side || 0) * (1 - mounted) / size;
      pivot.z = (bike.along || 0) * (1 - mounted) / size;
      pivot.lerp(temp.fromArray(contacts.saddle).divideScalar(size).addScaledVector(UP, 0.075), mounted);
    }
    chest.makeRotationFromEuler(angles.set(forward, 0.1 * step * Math.sin(beat), -swaySide, 'YXZ')).setPosition(pivot);
    const neck = 0.723 + 0.005 * Math.sin(now * 2.6 + face.shown.wave) + 0.012 * laugh * Math.sin(22 * now);
    temp.set(0, neck, 0.01).applyMatrix4(chest);
    const dx = target ? target.x - group.position.x : 0, dz = target ? target.z - group.position.z : 0;
    const relative = Math.atan2(dx, dz) - group.rotation.y;
    const gaze = target ? Math.atan2(Math.sin(relative), Math.cos(relative)) : 0.15 * turn;
    const down = target ? Math.atan2(temp.y * size + group.position.y - target.y, Math.hypot(dx, dz)) : 0;
    head.makeRotationFromEuler(angles.set(pitch.follow(limit(down, 0.5), 10, dt) + nod * 0.19, yaw.follow(limit(gaze, 1.15), 11, dt), -swaySide, 'YXZ')).setPosition(temp);
    temp.set(0, 0.012, 0.127).applyMatrix4(head).multiplyScalar(size).toArray(eyes);
    portrait(draw.oval, head, outfit, c, face, laugh);

    const torso = (colour, y, z, w, h, d) => draw.oval(colour, 0, y, z, w * width, h, d, 0, chest);
    torso(c.skin, 0.552, 0, 0.074, 0.146, 0.071);
    torso(c.bottom, 0, 0, 0.18, 0.10, 0.129);
    const coat = outfit.topStyle === 'coat', quilt = outfit.topStyle === 'puffer';
    torso(c.top, coat && !sat ? 0.195 : 0.253, 0, 0.215, coat && !sat ? 0.42 : 0.31, 0.144);
    torso(c.top, 0.422, 0, 0.239, 0.139, 0.136);
    torso(c.trim, 0.528, 0, 0.118, 0.047, 0.113);
    if (outfit.topStyle === 'hoodie') torso(c.trim, 0.478, -0.102, 0.165, 0.105, 0.115);
    if (quilt) for (let k = 0; k < 4; k++) torso(c.top, 0.06 + 0.115 * k, 0, 0.224, 0.109, 0.158);

    const sip = since('drink'), raise = rise((sip - 0.4) / 0.75) * (1 - rise((sip - 1.6) / 0.75));
    lifted = Boolean(seat && cup && raise > 0);
    if (lifted) {
      temp.fromArray(cup.home).lerp(towards.set(0, -0.059 - cup.tall, 0.19).applyMatrix4(head).multiplyScalar(size), raise);
      temp.y += Math.sin(raise * Math.PI) * 0.052;
      cupPose.makeRotationX(-raise * 0.32).setPosition(temp);
    }

    for (const [i, { hip, knee, side }] of legs.entries()) {
      // A planted shoe moves backwards at walking speed. Only the returning
      // shoe lifts and swings forwards. The other foot lands half a cycle later.
      const cycle = (phase + i * 0.5) % 1;
      const swing = cycle < 0.5 ? 0 : -Math.sin(cycle * Math.PI * 2) * step;
      const reach = Math.min(0.39, length / 4) * step * (cycle < 0.5 ? 1 - 4 * cycle : Math.cos(cycle * 2 * Math.PI));
      hip.copy(pivot);
      hip.x += side * 0.096 * width;
      ankle.set(pivot.x + side * 0.113 * width, 0.08 + swing * 0.14, pivot.z + reach);
      if (seat) ankle.set(side * 0.126, Math.max(0.08, pivot.y - 0.47), 0.46 + 0.04 * side);
      if (contacts) ankle.lerp(temp.fromArray(contacts.pedals[i]).divideScalar(size).addScaledVector(UP, 0.08), mounted);
      bend(knee, hip, ankle, 0.414, towards.set(0, 0, 1), axis);
      draw.link(c.bottom, hip, knee, 0.092 * width);
      draw.link(c.bottom, knee, ankle, 0.077 * width);
      draw.oval(c.cuff, ankle.x, ankle.y + 0.04, ankle.z, 0.071 * width, 0.04, 0.074);
      draw.oval(c.shoes, ankle.x, ankle.y - 0.02, ankle.z + 0.049, 0.076, 0.06, 0.143);
      draw.oval(WHITE, ankle.x, ankle.y - 0.058, ankle.z + 0.049, 0.077, 0.022, 0.146);

      shoulder.set(side * 0.202 * width, 0.438 + 0.06 * amount('shrug'), 0).applyMatrix4(chest);
      hand.set(pivot.x + side * (0.22 * width + 0.055), pivot.y - 0.123 + 0.14 * Math.abs(Math.cos(beat)) * step, pivot.z + 0.028 - side * Math.cos(beat) * step * 0.3);
      if (seat) {
        const table = seat.table;
        hand.set(side * 0.166, table ? table.h / size + 0.055 : pivot.y + 0.12, table ? table.edge(side * 0.166) / size + 0.10 : 0.25);
      }
      const wave = amount('wave', 2), talk = Math.max(amount('gesture'), amount('talk'));
      if (side < 0) {
        hand.lerp(temp.set(-0.4 + 0.125 * Math.sin(16 * now), 0.83 + pivot.y, 0.2), wave);
        hand.lerp(temp.set(-0.23, pivot.y + 0.32 + 0.07 * Math.sin(now * 9), 0.4), talk);
      }
      if (seat && cup && side === Math.sign(cup.home[0] || -1)) {
        temp.set(0, cup.high, 0);
        if (lifted) temp.applyMatrix4(cupPose); else temp.add(towards.fromArray(cup.home));
        hand.lerp(temp.divideScalar(size), rise(sip / 0.4) * (1 - rise((sip - 2.35) / 0.4)));
      }
      if (contacts) hand.lerp(temp.fromArray(contacts.grips[i]).divideScalar(size), mounted);
      bend(elbow, shoulder, hand, 0.29, towards.set(side * 0.37, -1, -0.83), axis);
      draw.link(c.top, shoulder, elbow, 0.074 * width);
      draw.link(c.top, elbow, hand, 0.063 * width);
      draw.oval(c.skin, hand.x, hand.y, hand.z, 0.049, 0.065, 0.054);
    }
    draw.end();
  }

  dress(look);
  return {
    group, get height() { return size * 1.8; }, get footfalls() { return footfalls; }, get eyes() { return eyes; },
    async setLook(next) { dress(next); },
    move(m) { speed = Math.abs(m.speed || 0); turn = m.turn || 0; ride = m.ride; },
    play: act, act, update, lookAt(point) { target = point; }, watch(point) { target = point; },
    show(o) { face.show(o); }, speak(level) { face.voice = Math.max(0, Math.min(1, Number(level) || 0)); },
    async sit(o) {
      seat = o?.seat;
      lean.set(o?.manner?.lean || 0);
      sway.set(0);
      if (!seat) { cup = null; actions.clear(); }
      update(0);
    },
    give(glass) { cup = glass; lifted = false; },
    get lifted() { return lifted; },
    glass(out = new Matrix4()) { return lifted ? out.copy(cupPose) : null; },
    shift({ side, lean: tilt, seconds = 1 }) {
      if (Number.isFinite(side)) sway.send(side, seconds);
      if (Number.isFinite(tilt)) lean.send(tilt, seconds);
    },
    inside: () => ({ sitter, face }), marks: () => null, light: draw.light, dispose: draw.dispose,
  };
}
