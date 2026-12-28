// A crowd made from a single turned shape. Each sleeve, shoe or face gets its own instance
// in one mesh. Keep the slots stable across frames, even for people temporarily out of sight.
import { Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import { attribute } from 'three/tsl';
import { turned } from '../../geometry/shapes.js';
import { present } from './aside.js';
import { Body } from './body.js';

const PROFILE = [[0, -0.5], [0.36, -0.47], [0.5, -0.29], [0.5, 0.29], [0.36, 0.47], [0, 0.5]];
const SIDES = [-1, 1], HIDDEN = new Matrix4().makeTranslation(0, -1000, 0);

// Place a segment along a line in the vertical plane from one joint to the next.
function limb(put, colour, x, y, z, endY, endZ, width) {
  const dy = endY - y, dz = endZ - z;
  put(colour, x, (y + endY) / 2, (z + endZ) / 2, width, Math.hypot(dy, dz) + 0.07, width, Math.atan2(-dz, -dy));
}

function clothes(body, top, put) {
  const { person, hips, sway, seated, phone, talk, time, moving, phase } = body;
  const { look, bag, stoop, swing } = person, { skin, shoes, bottom, topStyle } = look;
  const coat = topStyle === 'coat', bulky = topStyle === 'puffer', shoulder = hips + (look.body === 'a' ? 0.51 : 0.47);
  const lean = stoop + (seated ? 0.12 : 0), chest = Math.sin(lean) * 0.5;
  put(bottom, sway, hips, 0, 0.35, 0.19, 0.25);
  put(top, sway, (hips + shoulder) * 0.5 - (coat ? 0.08 : 0), chest / 2, bulky ? 0.46 : 0.41, coat ? 0.82 : 0.64, bulky ? 0.33 : 0.28, lean);
  put(skin, sway, shoulder + 0.09, chest, 0.14, 0.21, 0.14);
  if (topStyle === 'hoodie') put(top, sway, shoulder, chest - 0.10, 0.35, 0.22, 0.2);
  for (const side of SIDES) {
    const foot = body.feet[side === 1 ? 1 : 0], ankle = foot.y + 0.085;
    // The knee lies forward of the midpoint between hip and ankle, on two equal-length links.
    const drop = hips - ankle, reach = Math.hypot(drop, foot.z), bend = Math.sqrt(Math.max(0, 0.41 ** 2 - (reach / 2) ** 2));
    const kneeY = (hips + ankle) / 2 + foot.z * bend / reach, kneeZ = foot.z / 2 + drop * bend / reach;
    limb(put, bottom, foot.x + sway * 0.7, hips, 0, kneeY, kneeZ, 0.177);
    limb(put, bottom, foot.x, kneeY, kneeZ, ankle, foot.z, 0.137);
    put(shoes, foot.x, foot.y + 0.061, foot.z + 0.05, 0.143, 0.122, 0.266);
    const carrying = side === -1 && bag, raised = side === -1 ? phone : Math.sin(Math.PI * talk) * 0.72;
    const beat = side * moving * swing * Math.cos(phase * Math.PI * 2) * (carrying ? 0.14 : 0.36);
    const arm = beat + (seated ? 0.4 : 0), elbowY = shoulder - 0.29 * Math.cos(arm), elbowZ = chest + 0.29 * Math.sin(arm);
    const forearm = arm + 0.15 + raised * 1.98 + (seated ? 0.65 * (1 - raised) : 0);
    const handY = elbowY - 0.30 * Math.cos(forearm), handZ = elbowZ + 0.30 * Math.sin(forearm), x = sway + side * (bulky ? 0.26 : 0.237);
    limb(put, top, x, shoulder, chest, elbowY, elbowZ, 0.148);
    limb(put, top, x, elbowY, elbowZ, handY, handZ, 0.124);
    put(skin, x, handY, handZ, 0.094, 0.146, 0.102, forearm);
    if (carrying) {
      put('#896035', x - 0.04, handY - 0.075, handZ, 0.032, 0.16, 0.10);
      put('#c69861', x - 0.04, handY - 0.26, handZ, 0.16, 0.32, 0.29);
    } else if (side === -1) {
      // Fold the phone inside the hand while it is put away.
      const scale = Math.max(0.001, phone);
      put('#203441', x, handY + 0.062 * phone, handZ + 0.045 * phone, 0.08 * scale, 0.16 * scale, 0.018 * scale, 0.32);
    }
  }
}

function face({ person: { look, cut = 1 }, time }, put) {
  const { hair, hairColour, hat, hatColour } = look;
  put(look.skin, 0, 0, 0, 0.281, 0.335, 0.287);
  const blink = time % 4.8 < 0.12, glasses = look.glasses !== 'none';
  for (const sign of SIDES) put(glasses ? '#242225' : look.eyes, sign * 0.056, 0.012, 0.13, glasses ? 0.1 : 0.026, glasses ? 0.059 : blink ? 0.004 : 0.041, 0.027);
  put(look.skin, 0, -0.024, 0.143, 0.042, 0.049, 0.047);
  if (look.beard === 'short') put(hairColour, 0, -0.104, 0.049, 0.237, 0.14, 0.2);
  if (hair !== 'none') {
    const length = hair === 'long' ? 0.5 * cut : hair === 'bob' ? 0.29 * cut : 0.19;
    put(hairColour, 0, 0.135 - length / 2, -0.082, 0.29, length, 0.17);
    put(hairColour, 0, 0.116, -0.004, 0.308, hair === 'curls' ? 0.21 : 0.132, 0.315, -0.16);
  }
  if (hat !== 'none') {
    put(hatColour, 0, 0.141, -0.006, 0.345, 0.20, 0.363);
    if (hat === 'cap') put(hatColour, 0, 0.073, 0.168, 0.253, 0.022, 0.181);
  }
}

export function dressCrowd(people) {
  const bodies = people.map((person, i) => new Body(person, (i * 0.618) % 1));
  let cursor = 0;
  // Count the parts of each outfit once. Every frame uses the same slots, including its accessories.
  const offsets = [0], shirts = [];
  const count = () => { cursor++; };
  for (const body of bodies) {
    body.update(0, { speed: 0 });
    clothes(body, body.person.look.top, count);
    face(body, count);
    offsets.push(cursor);
  }

  const group = new Group(), material = new MeshStandardNodeMaterial({ roughness: 0.86, flatShading: true });
  const geometry = turned(PROFILE, 8), fade = new InstancedBufferAttribute(new Float32Array(cursor).fill(1), 1);
  geometry.setAttribute('gone', fade);
  material.maskNode = present(attribute('gone', 'float'));
  const mesh = new InstancedMesh(geometry, material, fade.count);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  // Set up vertex colour support even when every slot starts out hidden.
  if (mesh.count) mesh.setColorAt(0, new Color());
  Object.assign(mesh, { name: 'pedestrians', frustumCulled: false, castShadow: true, receiveShadow: true });
  group.name = 'crowd';
  group.userData.bake = false;
  group.add(mesh);

  const root = new Matrix4(), head = new Matrix4(), local = new Matrix4(), size = new Vector3(), paint = new Color();
  let base = root, repaint = false;
  const put = (colour, x, y, z, w, h, d, angle = 0) => {
    local.makeRotationX(angle).scale(size.set(w, h, d)).setPosition(x, y, z).premultiply(base);
    mesh.setMatrixAt(cursor, local);
    if (repaint) mesh.setColorAt(cursor, paint.set(colour));
    cursor++;
  };

  function hide(i) {
    for (let k = offsets[i]; k < offsets[i + 1]; k++) mesh.setMatrixAt(k, HIDDEN);
    fade.array.fill(1, offsets[i], offsets[i + 1]);
  }
  bodies.forEach((_, i) => hide(i));

  return {
    group, bodies, hide,
    show(i, at, dt, want, gone = 0, colour = people[i].look.top) {
      const body = bodies[i], { height, width, head: scale, look } = body.person;
      body.update(dt, at, want);
      if (gone === 1) return hide(i);
      cursor = offsets[i];
      repaint = shirts[i] !== colour;
      shirts[i] = colour;
      base = root.makeRotationY(at.heading).scale(size.set(width, height, width)).setPosition(at.x, at.y, at.z);
      clothes(body, colour, put);
      const y = body.hips + (look.body === 'a' ? 0.795 : 0.72);
      base = head.makeRotationY(body.yaw).multiply(local.makeRotationX(body.pitch)).scale(size.setScalar(scale))
        .setPosition(body.sway, y, 0.024 + body.person.stoop * 0.5 + (body.seated ? 0.06 : 0)).premultiply(root);
      face(body, put);
      if (repaint) mesh.instanceColor.needsUpdate = true;
      fade.array.fill(gone, offsets[i], offsets[i + 1]);
    },
    done() {
      mesh.instanceMatrix.needsUpdate = true;
      fade.needsUpdate = true;
    },
  };
}
