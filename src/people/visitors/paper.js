// Small slips of paper with words on them, for the world: a name, or something somebody says. And a narrow strip of the same
// paper, for a slip that is not right above its head.
//
// They are solid things at the true distance of the person they belong to, not pictures laid over everything. So a web
// page that stands nearer covers them, as it covers the person, and the smoothing of moving pictures knows how they move.
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, LinearFilter, Mesh, MeshBasicNodeMaterial, NoColorSpace, PlaneGeometry } from 'three/webgpu';
import { Fn, interleavedGradientNoise, materialReference, positionGeometry, positionPrevious, screenCoordinate, uniform, vec3 } from 'three/tsl';
import { EXPOSURE } from '../../engine/grade.js';
import { directionOf, shorten, wrap } from './words.js';

const FONT = '"Times New Roman", Times, serif';
/** CSS pixels. */
const KINDS = {
  name: { size: 16, line: 19, across: 7, above: 2, below: 2, widest: 220 },
  talk: { size: 18, line: 22, across: 11, above: 7, below: 7, widest: 290 },
  // Where several sit together: who speaks stands above it in small capitals, and the edge has the colour of their clothes.
  table: { size: 18, line: 22, across: 15, above: 23, below: 7, widest: 290, tab: 5, who: { size: 12.5, base: 17, apart: 1.1 } },
};
const STRIP = 3, TAIL = 16;
const EDGE = '#666'; // a hairline, so that paper has an edge in front of a bright sky
/** Light that comes from the paper: as much as from white paint in full sun, which engine/pipeline.js does not allow to glow, because
 *  paper that glows makes its own letters grey. Without a colour of its own, so that it is as white as anything in the city. */
const WHITE = 1.3;
/** What engine/grade.js does to light, which fills up towards white as on film, with an eye (engine/eye.js) that is half open. */
const RECORDED = EXPOSURE * 1.2;
const INK = 0.8; // pixels of the screen that every letter is made bolder, because the smoothing of moving pictures makes thin black lines on white grey
const FAR_AWAY = 1e4; // widths of a slip: outside any picture
const FINE = 2; // canvas pixels for each pixel of the screen: the picture is smoothed over several slightly shifted frames, and that keeps the letters sharp

/** @param {{pixelRatio?:number}} o */
export function createPaper({ pixelRatio = 1 } = {}) {
  const geometry = new PlaneGeometry(1, 1), moment = uniform(0), wedge = new BufferGeometry(); // as wide and as high as the other, but its lower end is a tip
  for (const [name, size, values] of [['position', 3, [-0.5, 0.5, 0, 0, -0.5, 0, 0.5, 0.5, 0]], ['normal', 3, [0, 0, 1, 0, 0, 1, 0, 0, 1]], ['uv', 2, [0, 1, 0.5, 0, 1, 1]]]) wedge.setAttribute(name, new Float32BufferAttribute(values, size));
  // One shader for all slips. Fading leaves out more and more points, different ones in every frame, because solid things cannot be half there.
  // The picture stays in display values until here, so that the edges of letters are averaged as a browser does it; averaged as light they
  // get thin. Then backwards through the film: a grey on this paper comes out as the same grey.
  const colour = materialReference('map', 'texture').rgb.pow(2.2).mul(1 - Math.exp(-WHITE * RECORDED)).oneMinus().log().negate().div(RECORDED);
  const mask = interleavedGradientNoise(screenCoordinate.xy.add(moment)).lessThan(materialReference('userData.fade', 'float'));
  // The smoothing of moving pictures (engine/pipeline.js) mixes every place with what it showed before, and holds on to thin black lines
  // for two seconds. It follows each thing back to where it was; what comes from outside the picture has no past there and starts anew.
  const place = Fn((_, builder) => {
    if (builder.needsPreviousData()) positionPrevious.assign(positionGeometry.add(vec3(materialReference('userData.anew', 'float').mul(FAR_AWAY), 0, 0)));
    return positionGeometry;
  })();
  const canvasFor = document.createElement('canvas').getContext('2d');
  let frame = 0;

  /** White paper. mesh.userData: width and height in CSS pixels; mesh.material.userData: fade 0..1, anew 1 for a picture that shall
   *  keep nothing of what was there before, drawn: becomes true with every picture
   *  @returns {{pen:CanvasRenderingContext2D, mesh:Mesh}} */
  function sheet(name, width, height) {
    const canvas = document.createElement('canvas'), scale = FINE * pixelRatio;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const pen = canvas.getContext('2d');
    pen.scale(scale, scale);
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, width, height);

    const map = new CanvasTexture(canvas); // sent to the graphics chip when it is drawn for the first time, so there is time to write on it
    map.colorSpace = NoColorSpace;
    map.minFilter = map.magFilter = LinearFilter;
    map.generateMipmaps = false;
    const material = new MeshBasicNodeMaterial({ fog: false, map });
    material.colorNode = colour;
    material.maskNode = mask;
    material.positionNode = place;
    material.depthTest = false; // whether a building hides it is decided for the whole slip, see sight.js
    Object.assign(material.userData, { fade: 0, anew: 0, drawn: false });
    const mesh = new Mesh(geometry, material);
    mesh.onBeforeRender = () => { material.userData.drawn = true; };
    mesh.visible = false;
    mesh.name = name;
    Object.assign(mesh.userData, { width, height });
    return { pen, mesh };
  }

  /** @returns {Mesh} as long as it is made; dark at both sides, so that it shows in front of anything */
  function strip() {
    const { pen, mesh } = sheet('strip', STRIP, STRIP), side = 1 / pixelRatio;
    pen.fillStyle = EDGE;
    for (const left of [0, STRIP - side]) pen.fillRect(left, 0, side, STRIP);
    return mesh;
  }

  /** The tail of a slip that says whose words these are: broad where it comes out from under the paper, and a tip at its lower end. As long as it is made. @returns {Mesh} */
  function tail() {
    const { pen, mesh } = sheet('tail', TAIL, TAIL * 2);
    pen.strokeStyle = EDGE;
    pen.lineWidth = 2 / pixelRatio; // half of it lies outside
    pen.beginPath(); pen.moveTo(0, 0); pen.lineTo(TAIL / 2, TAIL * 2); pen.lineTo(TAIL, 0); pen.stroke();
    mesh.geometry = wedge;
    return mesh;
  }

  /** @param {'name'|'talk'|'table'} kind @param {{name?:string, colour?:string}} o  at a table: who says it, and the colour of their clothes @returns {Mesh} */
  function slip(kind, text, { name = '', colour = EDGE } = {}) {
    const { size, line, across, above, below, widest, tab, who } = KINDS[kind], font = `${size}px ${FONT}`;
    canvasFor.font = font;
    const measure = (words) => canvasFor.measureText(words).width;
    const lines = kind === 'name' ? [shorten(text, measure, widest)] : wrap(text, measure, widest), wide = lines.map(measure), capitals = name.toLocaleUpperCase();
    if (who) { canvasFor.font = `${who.size}px ${FONT}`; wide.push(measure(capitals) + capitals.length * who.apart); }
    const width = Math.ceil(Math.min(widest, Math.max(...wide)) + 2 * across), height = above + lines.length * line + below;
    const { pen, mesh } = sheet(kind, width, height);
    if (tab) { pen.fillStyle = colour; pen.fillRect(0, 0, tab, height); }
    pen.strokeStyle = EDGE;
    pen.lineWidth = 1 / pixelRatio;
    pen.strokeRect(pen.lineWidth / 2, pen.lineWidth / 2, width - pen.lineWidth, height - pen.lineWidth);
    pen.beginPath();
    pen.rect(across / 2, 1, width - across, height - 2);
    pen.clip(); // some letters are wider or taller than any paper
    pen.fillStyle = '#000';
    pen.font = font;
    pen.direction = directionOf(text);
    pen.textBaseline = 'alphabetic';
    pen.textAlign = kind === 'name' ? 'center' : 'start';
    const from = kind === 'name' ? width / 2 : pen.direction === 'rtl' ? width - across : across;
    pen.strokeStyle = '#000';
    pen.lineWidth = INK / pixelRatio;
    pen.lineJoin = 'round';
    lines.forEach((words, i) => { for (const way of ['strokeText', 'fillText']) pen[way](words, from, above + (i + 0.5) * line + size * 0.31); });
    if (who) {
      pen.font = `${who.size}px ${FONT}`; pen.letterSpacing = `${who.apart}px`; pen.direction = 'ltr'; pen.textAlign = 'start';
      for (const way of ['strokeText', 'fillText']) pen[way](capitals, across, who.base);
    }
    Object.assign(mesh.userData, { text, name }); // for whoever wants to know without reading the picture: the tests
    return mesh;
  }

  return {
    slip, strip, tail,
    /** Once per frame. */
    update() { frame = (frame + 1) % 64; moment.value = frame * 5.588238; },
    discard(mesh) { mesh.removeFromParent(); mesh.material.map.dispose(); mesh.material.dispose(); },
    dispose() { geometry.dispose(); wedge.dispose(); },
  };
}
