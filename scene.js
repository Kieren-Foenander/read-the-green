import * as T from "three";
import { Line2 } from "three/addons/lines/Line2.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { landscape, settings } from "./terrain/scenery.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  height,
  edge,
  radius,
  downhill,
  cup,
  cupRadius,
  ballRadius,
  cupDepth,
  day,
  environment,
} from "./golf.js";

const { sin, cos, PI } = Math,
  tau = 2 * PI;

export function createCourse(
  canvas,
  { grid = true, reduced = () => false } = {},
) {
  const setting = settings[environment];
  const [red, green, blue] = setting.grass;

  const sky =
    "linear-gradient(" + setting.sky + "," + setting.horizon + " 44%,#f3ecd8)";

  canvas.style.background = sky;

  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });

  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new T.Scene(),
    overhead = new T.OrthographicCamera(-10, 10, 7, -7, 0.1, 100),
    behind = new T.PerspectiveCamera(60, 1, 0.05, 80);

  let camera = behind;
  scene.add(new T.HemisphereLight(0xfff9e9, 0xe0d7bb, 1.75));
  const sun = new T.DirectionalLight(0xfff2d7, 2.18);
  sun.position.set(-7, 12, 4);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -11,
    right: 11,
    bottom: -10,
    top: 10,
    near: 0.1,
    far: 35,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.014;
  sun.shadow.bias = -0.0002;
  scene.add(sun);
  renderer.shadowMap.needsUpdate = true;
  // Practice greens are negative days. The generator needs a positive seed.
  let seed = day > 0 ? day : 1e6 - day * 7919;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function mesh(geo, mat, x = 0, y = 0, z = 0, parent = scene) {
    const m = new T.Mesh(
      geo,
      Number.isFinite(mat) ? new T.MeshStandardMaterial({ color: mat }) : mat,
    );

    m.position.set(x, y, z);
    parent.add(m);

    return m;
  }

  const flat = (c) => new T.MeshBasicMaterial({ color: c });
  const cylinder = (a, b, h, n = 16) => new T.CylinderGeometry(a, b, h, n);
  const globe = new T.SphereGeometry(1, 32, 20);

  function shadow(x, y, z, w, d, opacity) {
    const c = document.createElement("canvas");
    c.width = c.height = 256;

    const ctx = c.getContext("2d"),
      g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);

    g.addColorStop(0, "#201708");
    g.addColorStop(0.67, "#201708af");
    g.addColorStop(1, "#20170800");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    const m = mesh(
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(c),
        transparent: true,
        opacity,
        depthWrite: false,
      }),
      x,
      y,
      z,
    );

    m.rotation.x = -PI / 2;

    return m;
  }

  shadow(0.25, -0.94, -0.04, 20.8, 13.2, 0.32);
  shadow(0, -0.92, 0, 17.7, 11.6, 0.46);
  // The lawn, collar and cut earth share the same irregular outline.
  const tex = document.createElement("canvas");
  tex.width = tex.height = 1536;

  const ctx = tex.getContext("2d"),
    pixels = ctx.createImageData(1536, 1536);

  for (let i = 0; i < pixels.data.length; i += 4) {
    const x = (((i / 4) % 1536) - 768) / 80,
      z = (Math.floor(i / 6144) - 768) / 80;

    const stripe = Math.sin((x * 0.66 + z * 0.76) * 3.12) > 0 ? 7 : -6;
    const n = random() * 20 - 10 + stripe + 3 * sin(x + z) + 3 * cos(z * 2 - x);
    pixels.data.set([red + n * 1.25, green + n, blue + n * 0.85, 255], i);
  }

  ctx.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(tex);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;

  const rows = Array.from({ length: 86 }, (_, i) => [
    (i * 0.758) / 85,
    0,
    0xffffff,
  ]);

  rows.push(
    [0.763, 0, 0xa8c197],
    [0.79, 0.012, 0xbcd896],
    [0.791, 0.014, 0x699954],
    [0.815, 0.03, 0x79ad65],
    [0.82, 0.04, setting.rough],
    [0.96, 0.09, setting.rough],
    [0.997, 0.055, setting.rough],
    [1, 0.005, setting.rough],
    [1, -0.115, setting.cut],
    [0.994, -0.16, setting.cut],
    [0.991, -0.18, setting.cut],
    [0.985, -0.33, setting.cut],
    [0.98, -0.35, setting.cut],
    [0.97, -0.64, setting.cut],
    [0.957, -0.75, setting.cut],
    [0.94, -0.79, setting.cut],
  );

  const pos = [],
    uv = [],
    colors = [],
    idx = [],
    N = 256;

  rows.forEach(([r, dy, color], j) => {
    for (let i = 0; i < N; i++) {
      const a = (i * tau) / N,
        x = 8 * r * edge(a) * cos(a),
        z = 5.35 * r * edge(a) * sin(a);

      pos.push(x, height(x, z) + dy, z);
      uv.push(0.5 + x / 19.2, 0.5 - z / 19.2);
      const col = new T.Color(color);

      if (r > 0.82)
        col.multiplyScalar(
          (0.91 + 0.16 * random()) * (dy < -0.15 ? 0.9 + dy * 0.5 : 1),
        );
      colors.push(...col.toArray());

      let k = j * N + i,
        l = j * N + ((i + 1) % N);

      if (j) idx.push(k - N, l - N, k, k, l - N, l);
    }
  });
  const geo = new T.BufferGeometry();

  for (const [name, arr, size] of [
    ["position", pos, 3],
    ["color", colors, 3],
    ["uv", uv, 2],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(arr, size));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const earth = mesh(geo, [
    new T.MeshStandardMaterial({ map, vertexColors: true }),
    new T.MeshStandardMaterial({ vertexColors: true }),
  ]);

  geo.addGroup(0, 85 * N * 6, 0);
  geo.addGroup(85 * N * 6, idx.length - 85 * N * 6, 1);
  earth.receiveShadow = true;
  const props = [];

  function prop(
    solid,
    color,
    x,
    y,
    z,
    w,
    h,
    d,
    tilt = 0,
    yaw = random() * tau,
  ) {
    const g = solid.index ? solid.toNonIndexed() : solid.clone();
    g.deleteAttribute("uv");
    g.scale(w, h, d);
    g.rotateZ(tilt);
    g.rotateY(yaw);
    g.translate(x, y, z);

    const c = new T.Color(color),
      arr = [];

    for (let i = 0; i < g.attributes.position.count; i++)
      arr.push(c.r, c.g, c.b);
    g.setAttribute("color", new T.Float32BufferAttribute(arr, 3));
    props.push(g);
  }

  const rock = new T.DodecahedronGeometry(1),
    cone = cylinder(0.015, 1, 1, 9);

  landscape(environment, prop, random, height, radius, edge);

  for (let i = 0; i < 185; i++) {
    const a = random() * tau,
      r = 0.85 + random() * 0.116,
      x = 8 * r * edge(a) * cos(a),
      z = 5.35 * r * edge(a) * sin(a);

    const s = (0.065 + random() ** 2 * 0.36) * (z > 0 ? 0.56 : 1);
    const stone = i % 4 === 0 || (setting.sea && i % 2 === 0);

    const palette = stone ? setting.rock : setting.bush;
    prop(
      rock,
      palette[i % palette.length],
      x,
      height(x, z) + 0.067,
      z,
      s * 1.22,
      s * (stone ? 0.84 : 1.25),
      s,
    );
  }

  for (let i = 0; i < 620; i++) {
    const a = random() * tau,
      r = 0.826 + random() * 0.16,
      x = 8 * r * edge(a) * cos(a),
      z = 5.35 * r * edge(a) * sin(a),
      y = height(x, z) + 0.08;

    for (let j = 0; j < 3; j++)
      prop(
        cone,
        setting.grassTips[j ? 1 : 0],
        x,
        y + 0.04,
        z,
        0.032,
        0.12 + random() * 0.18,
        0.03,
        0.6 - j * 0.6,
      );

    if (i % 5 === 0)
      prop(
        rock,
        setting.flowers[i % 10 ? 1 : 0],
        x,
        y + 0.17,
        z,
        0.055,
        0.047,
        0.054,
      );
  }

  const trees = mesh(
    mergeGeometries(props),
    new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }),
  );

  trees.castShadow = trees.receiveShadow = true;

  const [cx, cz] = cup,
    cy = height(cx, cz);

  const rimRadius = cupRadius + 0.009;
  // Cut the opening in the grass itself using the lawn's world-space UVs.
  earth.material[0].onBeforeCompile = (shader) => {
    shader.uniforms.cupXZ = { value: new T.Vector2(cx, cz) };
    shader.uniforms.holeRadius = { value: cupRadius };
    shader.fragmentShader =
      "uniform vec2 cupXZ; uniform float holeRadius;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
      vec2 lawnXZ=(vMapUv-0.5)*vec2(19.2,-19.2);
      if(distance(lawnXZ,cupXZ)<holeRadius) discard;
      #include <map_fragment>
    `,
      );
  };

  const cupGroup = new T.Group();
  scene.add(cupGroup);

  // Bend the mouth to the same ground surface used for ball collisions.
  function fitCup(geometry) {
    const p = geometry.attributes.position;

    for (let i = 0; i < p.count; i++)
      p.setY(i, p.getY(i) + height(cx + p.getX(i), cz + p.getZ(i)) - cy);
    geometry.computeVertexNormals();

    return geometry;
  }

  cupGroup.position.set(cx, cy, cz);

  const lip = new T.RingGeometry(cupRadius - 0.0005, rimRadius, 96).rotateX(
    -PI / 2,
  );

  mesh(fitCup(lip), 0x99b15b, 0, 0.002, 0, cupGroup);

  function lining(top, bottom, upper, lower) {
    const wall = new T.CylinderGeometry(
      cupRadius,
      cupRadius,
      top - bottom,
      96,
      1,
      true,
    );

    const colors = [];

    for (let i = 0; i < wall.attributes.position.count; i++) {
      const topRow = wall.attributes.position.getY(i) > 0;
      colors.push(...new T.Color(topRow ? upper : lower).toArray());
    }

    wall.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    mesh(
      fitCup(wall),
      new T.MeshStandardMaterial({ vertexColors: true, side: T.BackSide }),
      0,
      (top + bottom) / 2,
      0,
      cupGroup,
    );
  }

  lining(0.002, -0.025, 0x62752f, 0x47341d);
  lining(-0.025, -cupDepth, 0xf2efdb, 0x777970);
  const floor = fitCup(new T.CircleGeometry(cupRadius, 96).rotateX(-PI / 2));
  mesh(floor, flat(0x404940), 0, -cupDepth, 0, cupGroup);
  mesh(
    cylinder(0.032, 0.032, 0.008),
    flat(0x17241d),
    0,
    -cupDepth + 0.004,
    0,
    cupGroup,
  );
  const pin = new T.Group();
  scene.add(pin);

  for (let i = 0; i < 5; i++)
    mesh(
      cylinder(0.029, 0.03, 0.49),
      i % 2 ? 0xfffbee : 0x303832,
      cx,
      cy + 0.245 + i * 0.49,
      cz,
      pin,
    ).castShadow = true;

  const flag = new T.PlaneGeometry(1, 1, 24, 4),
    v = flag.attributes.position;

  for (let i = 0; i < v.count; i++) {
    const t = v.getX(i) + 0.5;
    v.setXYZ(
      i,
      t * 1.24,
      v.getY(i) * 0.72 * (1 - 0.88 * t) - t * 0.12 + 0.07 * sin(6 * t),
      0.13 * sin(7 * t),
    );
  }

  flag.computeVertexNormals();

  const flagMesh = mesh(
    flag,
    new T.MeshStandardMaterial({ color: 0xef3722, side: T.DoubleSide }),
    cx,
    cy + 2.06,
    cz,
    pin,
  );

  flagMesh.castShadow = true;
  mesh(globe, 0xdcb65a, cx, cy + 2.49, cz, pin).scale.setScalar(0.065);

  const ball = mesh(globe, 0xffffff),
    shade = shadow(0, 0, 0, 0.21, 0.2, 0.7);

  ball.scale.setScalar(ballRadius);
  // Keep the dimple spacing consistent around the poles of the sphere.
  const dimples = document.createElement("canvas");
  dimples.width = 1024;
  dimples.height = 512;
  const dc = dimples.getContext("2d");
  dc.fillStyle = "white";
  dc.fillRect(0, 0, 1024, 512);

  for (let row = 0; row < 16; row++) {
    const count = Math.round(32 * sin((PI * (row + 0.5)) / 16));

    for (let i = 0; i < count; i++) {
      dc.save();
      dc.translate(
        ((i + 0.25 + 0.5 * (row % 2)) * 1024) / count,
        (row + 0.5) * 32,
      );
      dc.scale(32 / count, 1);
      const g = dc.createRadialGradient(0, 0, 0, 0, 0, 14);
      g.addColorStop(0, "#333");
      g.addColorStop(1, "white");
      dc.fillStyle = g;
      dc.fillRect(-14, -14, 28, 28);
      dc.restore();
    }
  }

  ball.material.bumpMap = new T.CanvasTexture(dimples);
  ball.material.bumpScale = 0.009;

  const guides = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({
      color: 0xf8ffe7,
      transparent: true,
      opacity: 0.47,
      depthWrite: false,
    }),
  );

  guides.visible = grid;
  scene.add(guides);

  // The pale edge keeps a green line clear of the grass. Widths are in pixels.
  const trailLine = new LineMaterial({ linewidth: 3.5 });

  const trail = [
    new LineMaterial({ color: 0xfffef7, linewidth: 6.5 }),
    trailLine,
  ].map((material, i) => {
    material.depthWrite = false;
    material.transparent = true;
    const line = new Line2(new LineGeometry(), material);
    line.renderOrder = 1 + i;
    line.visible = false;
    scene.add(line);

    return line;
  });

  let traced = false;

  function showTrail() {
    for (const line of trail) line.visible = traced && !overview;
  }

  function trace(path, colour) {
    trail[0].geometry.dispose();
    const geometry = new LineGeometry();
    traced = path.length > 1;

    if (traced) {
      geometry.setPositions(
        path.flatMap(([x, z, lift]) => [x, height(x, z) + 0.012 + lift, z]),
      );
      trailLine.color.set(colour);
    }

    for (const line of trail) line.geometry = geometry;
    showTrail();
    render();
  }

  const aim = Array.from({ length: 10 }, () => mesh(globe, flat(0xfffffa)));
  const club = new T.Group();
  scene.add(club);
  mesh(new T.BoxGeometry(0.38, 0.053, 0.075), 0x263331, 0, 0, 0, club);
  mesh(new T.BoxGeometry(0.022, 0.005, 0.075), 0xffffff, 0, 0.027, 0, club);

  const shaft = mesh(
    cylinder(0.009, 0.012, 1.62),
    0xb7c0ba,
    -0.32,
    0.798,
    0,
    club,
  );

  shaft.rotation.z = 0.25;
  mesh(
    cylinder(0.019, 0.019, 0.34),
    0x263331,
    -0.478,
    1.42,
    0,
    club,
  ).rotation.z = 0.25;
  club.children.forEach((part) => (part.material.transparent = true));

  let origin,
    bearing,
    overview = false;

  function render() {
    renderer.render(scene, camera);
  }

  // Per-view orientation and focus persist while switching cameras on a putt.
  const defaultView = () => ({ yaw: 0, tilt: 0, zoom: 1, x: 0, z: 0 });
  let views = [defaultView(), defaultView()];
  const active = () => views[Number(overview)];
  const clamp = T.MathUtils.clamp;
  let unitsPerPixel;
  // Playback reads the recorded ball position. It never advances the simulation.
  const followCam = new T.PerspectiveCamera(48, 1, 0.035, 80);

  let following = false,
    followMode = "Chase",
    swivel = 0,
    gridBeforeShot;

  let swingTime = 0,
    closeTime = Infinity;

  const smooth = (v) => T.MathUtils.smoothstep(v, 0, 1);

  function followFrame() {
    camera = followCam;
    camera.aspect = canvas.clientWidth / canvas.clientHeight;

    const side = followMode === "Side",
      high = followMode === "Aerial";

    const heading = bearing + swivel + (side ? 1.32 : 0);
    const focus = ball.position.clone();
    const gap = Math.hypot(focus.x - cx, focus.z - cz);

    const close =
      smooth((swingTime - closeTime + 0.95) / 0.88) *
      (1 - smooth((gap - 0.24) / 1.5));

    if (high) focus.lerp(cupGroup.position, 0.35);
    else {
      const ahead = (side ? 0.16 : 0.56) * smooth(gap / 1.4);
      focus.x += sin(bearing) * ahead;
      focus.z -= cos(bearing) * ahead;
      focus.lerp(cupGroup.position, 0.35 * (1 - smooth(gap / 2)));
    }

    // Rise over the rim to see the ball settle, even on the far wall.
    focus.lerp(cupGroup.position, close * 0.94 * smooth((0.53 - gap) / 0.36));
    // Keep a margin around the rolling ball for the replay controls.
    const offset = focus.clone().sub(ball.position);
    const margin = T.MathUtils.lerp(0.6, 0.18, close);

    if (offset.length() > margin)
      focus.copy(ball.position).add(offset.setLength(margin));

    const back = T.MathUtils.lerp(
      high ? 0.18 : side ? 2.45 : 1.98,
      high ? 0.035 : side ? 0.38 : 0.21,
      close,
    );

    const lift = T.MathUtils.lerp(
      high ? Math.max(3.8, 1.8 + gap * 1.55) : side ? 1.05 : 0.68,
      high ? 1.4 : 1.11,
      close,
    );

    const blend = reduced() ? 1 : smooth(swingTime / 0.84);
    camera.position
      .set(-sin(heading) * back, lift, cos(heading) * back)
      .add(focus);
    camera.lookAt(focus);
    camera.position.lerp(behind.position, 1 - blend);
    camera.quaternion.slerp(behind.quaternion, 1 - blend);
    camera.fov = T.MathUtils.lerp(behind.fov, 48, blend);
    camera.updateProjectionMatrix();
  }

  function follow(mode, approach) {
    if (!following) gridBeforeShot = guides.visible;
    closeTime = approach;

    if (pin.visible) {
      pin.visible = false;
      renderer.shadowMap.needsUpdate = true;
    }

    following = true;
    guides.visible = false;
    followMode = mode;
    swivel = 0;
  }

  function frameView() {
    if (following) {
      followFrame();
      render();

      return;
    }

    if (!origin) return;

    const w = canvas.clientWidth,
      h = canvas.clientHeight;

    const [x, z] = origin,
      view = active();

    const heading = bearing + view.yaw - (overview ? 0 : 0.155),
      s = sin(heading),
      c = cos(heading);

    const target = new T.Vector3(view.x, 0, view.z);
    let range, elevation;

    if (overview) {
      camera = overhead;

      const scale = Math.min(
        w / (Math.hypot(16 * cos(bearing), 11 * sin(bearing)) + 2),
        h / (Math.hypot(16 * sin(bearing), 11 * cos(bearing)) * 0.82 + 3.1),
      );

      unitsPerPixel = 1 / (scale * view.zoom);
      Object.assign(camera, {
        left: -w / scale / 2,
        right: w / scale / 2,
        top: h / scale / 2,
        bottom: -h / scale / 2,
      });
      target.y = 0.36;
      range = 30;
      elevation = Math.atan2(25, 17);
    } else {
      camera = behind;
      camera.aspect = w / h;
      target.add(
        new T.Vector3(
          x + 2 * sin(bearing),
          height(x, z) + 0.3,
          z - 2 * cos(bearing),
        ),
      );
      range = Math.hypot(4.25, 1.85);
      elevation = 0.085;
    }

    elevation = clamp(elevation + view.tilt, 0.085, PI / 2 - 0.01);
    camera.zoom = view.zoom;
    camera.position
      .set(-s * cos(elevation), sin(elevation), c * cos(elevation))
      .multiplyScalar(range)
      .add(target);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    render();
  }

  function orbit(dx, dy) {
    if (following) {
      swivel += (dx * tau) / Math.max(550, canvas.clientWidth);
      frameView();

      return;
    }

    const view = active();
    view.yaw += (dx * tau) / Math.max(550, canvas.clientWidth);

    if (!overview) {
      // Keep the same low sightline while panning around the line of play.
      view.yaw = clamp(view.yaw, -0.52, 0.83);
      frameView();

      return;
    }

    const base = Math.atan2(25, 17);
    view.tilt = clamp(
      view.tilt + dy * 0.006,
      0.085 - base,
      PI / 2 - 0.01 - base,
    );
    frameView();
  }

  function pan(dx, dy) {
    if (!overview) return orbit(dx, 0);

    const view = active(),
      heading = bearing + view.yaw;

    view.x = clamp(
      view.x - (dx * cos(heading) + dy * sin(heading)) * unitsPerPixel,
      -8,
      8,
    );
    view.z = clamp(
      view.z + (dy * cos(heading) - dx * sin(heading)) * unitsPerPixel,
      -6,
      6,
    );
    frameView();
  }

  function zoom(factor) {
    const view = active();

    if (!overview) return;
    view.zoom = clamp(view.zoom * factor, 0.6, 6);
    frameView();
  }

  function home() {
    views[Number(overview)] = defaultView();
    frameView();
  }

  function resize() {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    frameView();
  }

  const resizing = new ResizeObserver(resize);
  resizing.observe(canvas);

  // Phones drop the context in the background. Nothing else redraws a still scene.
  function restore() {
    renderer.shadowMap.needsUpdate = true;
    frameView();
  }

  canvas.addEventListener("webglcontextrestored", restore);
  resize();

  function address(start, heading) {
    if (following) guides.visible = gridBeforeShot;
    pin.visible = true;
    following = false;
    origin = start;
    bearing = heading;
    views = [defaultView(), defaultView()];
    flagMesh.rotation.y = -bearing + (canvas.clientWidth < 600 ? PI : 0);
    renderer.shadowMap.needsUpdate = true;

    const s = sin(heading),
      c = cos(heading);

    // Sample both axes in the shot's frame so level cross-lines stay horizontal.
    const lines = [];

    for (let axis = 0; axis < 2; axis++)
      for (let i = -16; i <= 16; i++) {
        let prev;

        for (let j = -144; j <= 144; j++) {
          const u = axis ? i * 0.65 : j * 0.08,
            v = axis ? j * 0.08 : i * 0.65;

          const x = start[0] + c * u + s * v,
            z = start[1] + s * u - c * v;

          if (radius(x, z) > 0.754 || Math.hypot(x - cx, z - cz) < rimRadius) {
            prev = null;
            continue;
          }

          const p = [x, height(x, z) + 0.008, z];

          if (prev) lines.push(...prev, ...p);
          prev = p;
        }
      }

    guides.geometry.dispose();
    guides.geometry = new T.BufferGeometry();
    guides.geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(lines, 3),
    );
    frameView();
  }

  function update([x, z, lift = 0], angle, power, time = null) {
    const y = height(x, z);
    const rolling = time !== null;
    swingTime = time ?? 0;
    const inside = Math.hypot(x - cx, z - cz) < cupRadius;
    shade.visible = !inside || lift < -0.18;
    ball.material.color.setScalar(1 + Math.min(0, lift) * 1.55);

    if (rolling) {
      const delta = new T.Vector3(z - ball.position.z, 0, ball.position.x - x);
      const radians = delta.length() / ballRadius;

      if (radians) ball.rotateOnWorldAxis(delta.normalize(), radians);
    }

    ball.position.set(x, y + ballRadius + lift + 0.001, z);
    shade.position.set(
      x + 0.014,
      y + (inside ? -cupDepth + 0.003 : 0.007),
      z - 0.012,
    );
    const [a, b] = downhill(x, z);
    shade.quaternion.setFromUnitVectors(
      new T.Vector3(0, 0, 1),
      new T.Vector3(a, 1, b).normalize(),
    );

    const dx = sin(angle),
      dz = -cos(angle);

    aim.forEach((m, i) => {
      const d = 0.22 + i * 0.205,
        X = x + dx * d,
        Z = z + dz * d;

      m.visible = !overview && !rolling && radius(X, Z) < 0.79;
      m.scale.setScalar(overview ? 0.032 : 0.014);
      m.position.set(X, height(X, Z) + 0.033, Z);
    });
    club.visible = !overview && power > 0 && (!rolling || time < 0.32);
    const reach = 0.12 + power * 0.06;
    const arc = 0.16 + 0.38 * power;
    const contact = ballRadius + 0.0375;
    // The same clock drives the head, contact sound and first rolling sample.
    let side = reach;

    if (rolling) {
      if (time < -0.2)
        side = T.MathUtils.lerp(
          reach,
          contact + arc,
          smooth((time + 0.6) / 0.4),
        );
      else if (time < 0) side = contact + arc * cos(((time + 0.2) * PI) / 0.4);
      else
        side =
          contact -
          Math.min(arc * 0.68, power * 0.44) *
            sin((Math.min(time / 0.136, 1) * PI) / 2);
    }

    const X = origin[0] - dx * side,
      Z = origin[1] - dz * side;

    club.position.set(
      X,
      height(X, Z) + 0.048 + (side - contact) ** 2 * 0.26,
      Z,
    );
    club.rotation.set((side - contact) * 0.5, -angle, 0, "YXZ");

    for (const part of club.children)
      part.material.opacity = rolling ? 1 - smooth((time - 0.16) / 0.16) : 1;

    if (following) followFrame();
    render();
  }

  return {
    update,
    trace,
    address,
    follow,
    orbit,
    pan,
    zoom,
    home,
    switchView() {
      overview = !overview;
      canvas.style.background = overview ? "transparent" : sky;
      showTrail();

      if (overview) {
        club.visible = false;
        aim.forEach((dot) => (dot.visible = false));
      }

      frameView();

      return overview;
    },
    cupPosition() {
      const point = cupGroup.position.clone().project(camera);

      return [
        ((point.x + 1) / 2) * canvas.clientWidth,
        ((1 - point.y) / 2) * canvas.clientHeight,
      ];
    },
    dispose() {
      resizing.disconnect();
      canvas.removeEventListener("webglcontextrestored", restore);
      scene.traverse((object) => {
        object.geometry?.dispose();

        for (const material of [object.material ?? []].flat()) {
          material.map?.dispose();
          material.bumpMap?.dispose();
          material.dispose();
        }
      });
      sun.shadow.dispose();
      // The next green draws to the same context, so hand it back clean.
      renderer.resetState();
      renderer.dispose();
    },
    toggle() {
      guides.visible = !guides.visible;
      render();

      return guides.visible;
    },
  };
}
