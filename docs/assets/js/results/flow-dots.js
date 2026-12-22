// The moving dots of the marks figure. The graphics chip works out where every dot is, so a frame costs the page one
// call however many dots there are. Without a real graphics chip the dots are drawn once and stand still.
(() => {
const LAP = 15000;
const SIZE = 3;
// Per dot: a top, a size, b top, b size | c top, c size, outcome | lane, phase, pace.
const FIELDS = [["learnerItem", 4], ["outcome", 3], ["dot", 3]];
const STRIDE = FIELDS.reduce((sum, [, count]) => sum + count, 0);

const VERTEX = `
attribute vec4 learnerItem; attribute vec3 outcome; attribute vec3 dot; attribute float light;
uniform vec2 sheet; uniform vec2 ends; uniform float turn; uniform float laps; uniform float point;
uniform vec4 plain; uniform vec4 earned; uniform vec4 lost;
varying vec4 ink;
void main() {
  float way = fract(dot.y + laps * dot.z);
  bool early = way < turn;
  float t = early ? way / turn : (way - turn) / (1.0 - turn);
  t = t * t * (3.0 - 2.0 * t);
  vec2 block = early ? mix(learnerItem.xy, learnerItem.zw, t) : mix(learnerItem.zw, outcome.xy, t);
  vec2 at = vec2(mix(ends.x, ends.y, way), block.x + block.y * dot.x);
  gl_Position = vec4(at.x / sheet.x * 2.0 - 1.0, 1.0 - at.y / sheet.y * 2.0, 0.0, 1.0);
  gl_PointSize = point;
  vec4 colour = early ? plain : (outcome.z < 0.5 ? earned : lost);
  float alpha = colour.a * min(1.0, light * 1.7) * min(1.0, min(way, 1.0 - way) * 16.0);
  ink = vec4(colour.rgb * alpha, alpha);
}`;
const FRAGMENT = "precision mediump float; varying vec4 ink; void main() { gl_FragColor = ink; }";

function programOf(gl) {
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/* Any CSS colour as four numbers from 0 to 1. */
const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
function numbersOf(colour) {
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = colour;
  probe.fillRect(0, 0, 1, 1);
  return [...probe.getImageData(0, 0, 1, 1).data].map((value) => value / 255);
}

function onChip(canvas, gl) {
  let program;
  let lights;
  let last = null;
  const spot = (name) => gl.getUniformLocation(program, name);

  function begin() {
    program = programOf(gl);
    if (!program) return false;
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    let offset = 0;
    for (const [name, count] of FIELDS) {
      const place = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, count, gl.FLOAT, false, STRIDE * 4, offset * 4);
      offset += count;
    }
    return true;
  }

  function load(scene) {
    last = scene;
    const { dots, x, width, height, ratio } = scene;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dots.flatMap(({ ribbon, lane, phase, pace }) => [...ribbon.a, ...ribbon.b, ...ribbon.c, ribbon.outcome === "earned" ? 0 : 1, lane, phase, pace])), gl.STATIC_DRAW);
    gl.uniform2f(spot("sheet"), width, height);
    gl.uniform2f(spot("ends"), x[0], x[2]);
    gl.uniform1f(spot("turn"), (x[1] - x[0]) / (x[2] - x[0]));
    gl.uniform1f(spot("point"), SIZE * ratio);
    lights = new Float32Array(dots.length);
  }

  /* The lights have a buffer of their own: they change while the focus fades, the rest never does. */
  let lightBuffer = null;
  function light() {
    const data = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    last.dots.forEach((dot, index) => { lights[index] = dot.ribbon.light ?? 0.5; });
    lightBuffer ||= gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, lightBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, lights, gl.DYNAMIC_DRAW);
    const place = gl.getAttribLocation(program, "light");
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 1, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, data);
  }

  let laps = null;
  if (!begin()) return null;
  return {
    moves: true, load, light,
    colours(ink) { for (const name of ["plain", "earned", "lost"]) gl.uniform4fv(spot(name), numbersOf(ink[name])); },
    draw(clock) {
      laps ||= spot("laps");
      gl.uniform1f(laps, clock / LAP);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.POINTS, 0, last.dots.length);
    },
    again() { lightBuffer = null; laps = null; begin(); load(last); },
  };
}

const smooth = (t) => t * t * (3 - 2 * t);
function onPaper(canvas) {
  const pen = canvas.getContext("2d");
  let scene;
  let ink;
  return {
    moves: false, light() {}, again() {},
    load(next) { scene = next; canvas.width = scene.width * scene.ratio; canvas.height = scene.height * scene.ratio; pen.setTransform(scene.ratio, 0, 0, scene.ratio, 0, 0); },
    colours(next) { ink = next; },
    draw(clock) {
      const { dots, x, width, height } = scene;
      const turn = (x[1] - x[0]) / (x[2] - x[0]);
      pen.clearRect(0, 0, width, height);
      for (const { ribbon, lane, phase, pace } of dots) {
        const way = (phase + clock * pace / LAP) % 1;
        const early = way < turn;
        const [start, end] = early ? [ribbon.a, ribbon.b] : [ribbon.b, ribbon.c];
        const t = smooth(early ? way / turn : (way - turn) / (1 - turn));
        pen.globalAlpha = Math.min(1, (ribbon.light ?? 0.5) * 1.7) * Math.min(1, way * 16, (1 - way) * 16);
        pen.fillStyle = early ? ink.plain : ink[ribbon.outcome];
        pen.fillRect(x[0] + (x[2] - x[0]) * way - SIZE / 2, start[0] + (end[0] - start[0]) * t + (start[1] + (end[1] - start[1]) * t) * lane - SIZE / 2, SIZE, SIZE);
      }
    },
  };
}

/* A canvas that gave out one kind of pen never gives another, so the chip is asked on a trial canvas first. */
function createDots(canvas) {
  const wants = { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true };
  const trial = document.createElement("canvas").getContext("webgl", wants);
  const able = trial && programOf(trial);
  trial?.getExtension("WEBGL_lose_context")?.loseContext();
  const gl = able && canvas.getContext("webgl", wants);
  return (gl && onChip(canvas, gl)) || onPaper(canvas);
}
Object.assign(window.gac, { createDots });
})();
