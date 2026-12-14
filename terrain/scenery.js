import * as T from "three";

const { sin, cos, PI } = Math;
const tau = 2 * PI;

// Sky, fairway tint, fringe, soil and planting change independently of slope.
export const settings = {
  "Coastal Links": {
    sky: "#abd7ea",
    horizon: "#eff6ee",
    grass: [113, 173, 82],
    rough: 0xc9bb79,
    cut: 0x736456,
    rock: [0x485663, 0x839397, 0x5c676d],
    bush: [0x7c993f, 0x95aa48, 0x88a352],
    grassTips: [0xbaaa5e, 0xe3cb76],
    flowers: [0xfff8e1, 0xffc953],
    sea: 0x448d9e,
  },
  "Red Canyon": {
    sky: "#f2bb84",
    horizon: "#fff1c8",
    grass: [143, 179, 77],
    rough: 0xe6b277,
    cut: 0xba603b,
    rock: [0xb25532, 0xd47842, 0x97442c],
    bush: [0x7a8d51, 0x61906a, 0x939045],
    grassTips: [0xb18540, 0xe9bf67],
    flowers: [0xf64628, 0xf5ca31],
  },
  "Autumn Grove": {
    sky: "#f3c49a",
    horizon: "#ffefc6",
    grass: [148, 174, 62],
    rough: 0xb48232,
    cut: 0x75452e,
    rock: [0x704d38, 0xae916d, 0x7e6d63],
    bush: [0xce6115, 0x9e3826, 0xf6ad25],
    grassTips: [0xb04918, 0xec8a13],
    flowers: [0xdb3822, 0xffc130],
  },
  "Alpine Ridge": {
    sky: "#bed2e6",
    horizon: "#eff6ff",
    grass: [101, 166, 106],
    rough: 0xe1ebec,
    cut: 0x647183,
    rock: [0x647389, 0x8495a2, 0xa9bdc3],
    bush: [0xcadce2, 0xf9ffff, 0x4e887c],
    grassTips: [0x769d9b, 0xebffff],
    flowers: [0xf6fcff, 0xc1e2ef],
  },
  "Blossom Garden": {
    sky: "#ecd8e7",
    horizon: "#fff7ec",
    grass: [115, 175, 77],
    rough: 0x84ad54,
    cut: 0x6a5448,
    rock: [0x646370, 0x908984, 0xb7aaa1],
    bush: [0x477e51, 0x5e923b, 0xf4b3c2],
    grassTips: [0x537f49, 0xa2ba57],
    flowers: [0xff99b6, 0xffebf3],
  },
  "Palm Cove": {
    sky: "#8ed7e7",
    horizon: "#fffae7",
    grass: [93, 180, 87],
    rough: 0xeed494,
    cut: 0xb58451,
    rock: [0xb0895d, 0xcdbb85, 0xe5c688],
    bush: [0x208655, 0x45973f, 0x81b943],
    grassTips: [0x258757, 0x70b247],
    flowers: [0xe94829, 0xffdf42],
    sea: 0x29bcbc,
  },
  "Pine Forest": {
    sky: "#e4efe9",
    horizon: "#fffbea",
    grass: [122, 181, 73],
    rough: 0x7fa644,
    cut: 0x815137,
    rock: [0x918778, 0xb2aa96, 0x756f60],
    bush: [0x467c31, 0x65952f, 0x85ab37, 0x316c39, 0x93b43b],
    grassTips: [0x527b2c, 0x89aa32],
    flowers: [0xfff9d8, 0xffbd22],
  },
};

// Every piece joins the existing merged scenery mesh. Keep large props on
// the back of the island, clear of the three approach cameras.
export function landscape(name, prop, random, height, radius, edge) {
  const palette = settings[name];
  const cylinder = (t, b, n = 10) => new T.CylinderGeometry(t, b, 1, n);

  const trunk = cylinder(0.8, 1),
    post = cylinder(1, 1),
    cone = cylinder(0, 1),
    rock = new T.DodecahedronGeometry(1),
    box = new T.BoxGeometry(1, 1, 1);

  const pick = (colors) => colors[Math.floor(random() * colors.length)];

  function ring(x, z) {
    const scale = 0.92 / radius(x, z);

    return [x * scale, z * scale];
  }

  function pine(x, z, h, snow) {
    const y = height(x, z);
    prop(trunk, 0x6b4125, x, y + h * 0.22, z, 0.09, h * 0.47, 0.09);

    const shades = snow
      ? [0x174443, 0x1e5554, 0x2e6461, 0x438073]
      : pick([
          [0x164935, 0x1b6040, 0x28744a, 0x358452],
          [0x204f38, 0x326a3b, 0x478541, 0x619546],
        ]);

    for (let i = 0; i < 4; i++) {
      const w = h * (0.254 - 0.037 * i),
        cy = y + h * (0.4 + i * 0.145),
        depth = h * (0.47 - 0.03 * i);

      prop(cone, shades[i], x, cy, z, w, depth, w);

      if (snow)
        prop(
          cone,
          0xf8fcff,
          x,
          cy + depth * 0.145,
          z,
          w * 0.85,
          depth * 0.82,
          w * 0.85,
        );
    }
  }

  function maple(x, z, h, pink) {
    const y = height(x, z);

    const colors = pink
      ? pick([
          [0xe385a3, 0xffafc2, 0xffd6db],
          [0xd775a4, 0xf595b5, 0xffc7d0],
        ])
      : pick([
          [0xad3519, 0xe0491b, 0xfc7520],
          [0xd77512, 0xf4a215, 0xffce30],
          [0x952027, 0xc63621, 0xe75b23],
        ]);

    prop(trunk, 0x653a2b, x, y + h * 0.38, z, 0.115, h * 0.8, 0.115);

    for (let j = 0; j < 5; j++) {
      const a = (j * tau) / 5;
      const w = h * (0.17 + random() * 0.07);
      prop(
        rock,
        colors[j % 2],
        x + cos(a) * h * 0.16,
        y + h * (0.65 + 0.08 * random()),
        z + sin(a) * h * 0.16,
        w,
        w * 1.14,
        w,
      );
    }

    prop(rock, colors[2], x, y + h * 0.86, z, h * 0.245, h * 0.24, h * 0.245);
  }

  function lighthouse(x, z) {
    const y = height(x, z);

    function band(section, color, base, h, w) {
      prop(section, color, x, y + base + h / 2, z, w, h, w, 0, 0);
    }

    band(post, 0x54636a, 0, 0.25, 0.57);

    for (let i = 0; i < 5; i++) {
      const w = 0.46 - 0.042 * i;
      band(
        cylinder(w - 0.042, w, 14),
        i % 2 ? 0xd63a2c : 0xfffae5,
        0.25 + i * 0.4,
        0.4,
        1,
      );
    }

    band(post, 0x2a404c, 2.25, 0.12, 0.45);
    band(post, 0xffcb65, 2.37, 0.38, 0.26);

    for (let j = 0; j < 6; j++)
      prop(
        post,
        0x293844,
        x + 0.263 * cos((j * PI) / 3),
        y + 2.56,
        z + 0.263 * sin((j * PI) / 3),
        0.023,
        0.4,
        0.023,
      );
    band(cone, 0xc53a2b, 2.75, 0.31, 0.42);
    band(post, 0x233b40, 3.03, 0.22, 0.023);

    for (let j = 0; j < 3; j++)
      prop(
        box,
        0x283a44,
        x,
        y + 0.48 + j * 0.8,
        z + 0.44 - j * 0.084,
        0.135,
        0.22,
        0.06,
        0,
        0,
      );
  }

  function cactus(x, z, h) {
    const y = height(x, z);
    const green = pick([0x417b47, 0x49875a, 0x307455]);
    const w = h * 0.074;

    function stalk(dx, dy, len, r) {
      prop(post, green, x + dx, y + dy + len / 2, z, r, len, r);
      prop(rock, green, x + dx, y + dy + len, z, r, r, r);
    }

    stalk(0, 0, h, w);

    for (const side of [-1, 1]) {
      const dy = h * (side < 0 ? 0.42 : 0.57);
      prop(
        post,
        green,
        x + side * w * 1.5,
        y + dy,
        z,
        w * 0.78,
        w * 3,
        w * 0.78,
        PI / 2,
        0,
      );
      stalk(side * w * 3, dy, h * (0.2 + random() * 0.2), w * 0.78);
    }

    prop(rock, 0xff5240, x, y + h + w, z, w * 0.54, w * 0.52, w * 0.54);
  }

  function mesa(x, z, h) {
    const y = height(x, z);
    const strata = [0xa54429, 0xd86836, 0xe79a56, 0xaf4629, 0xd86730, 0xf69b5a];

    for (let i = 0; i < 6; i++) {
      const size = h * (0.38 - 0.036 * i);
      prop(
        cylinder(0.9, 1, 7),
        strata[i],
        x + i * 0.044,
        y + ((i + 0.5) * h) / 6,
        z,
        size,
        h / 6 + 0.008,
        size,
        0,
        0.12,
      );
    }
  }

  function palm(x, z, h) {
    const y = height(x, z);

    for (let j = 0; j < 7; j++)
      prop(
        trunk,
        j % 2 ? 0x966332 : 0xaa743a,
        x + j * 0.042,
        y + (h * (j + 0.5)) / 7,
        z,
        0.1,
        h / 7 + 0.045,
        0.1,
        -0.11,
        0,
      );

    for (let j = 0; j < 9; j++) {
      const a = (j * tau) / 9;
      const size = h * (0.32 + random() * 0.1);
      const color = pick([0x187848, 0x439944, 0x68ae38]);

      for (let i = 0; i < 4; i++) {
        const t = (i + 0.5) / 4,
          d = t * size;

        prop(
          rock,
          color,
          x + 0.27 + d * cos(a),
          y + h + size * (0.64 * t - 0.84 * t * t),
          z - d * sin(a),
          size * 0.21,
          0.06,
          size * (0.17 - 0.085 * t),
          Math.atan(0.64 - 1.68 * t),
          a,
        );
      }
    }

    for (let j = 0; j < 3; j++)
      prop(
        rock,
        0x724124,
        x + 0.17 + j * 0.11,
        y + h - 0.1,
        z + 0.05,
        0.105,
        0.115,
        0.1,
      );
  }

  function gate(x, z) {
    const y = height(x, z);

    for (const d of [-0.55, 0.55]) {
      prop(post, 0xc7381e, x + d, y + 0.9, z, 0.084, 1.8, 0.084);
      prop(post, 0x393135, x + d, y + 0.21, z, 0.114, 0.42, 0.114);
    }

    prop(box, 0xd3371b, x, y + 1.43, z, 1.73, 0.105, 0.13, 0, 0);
    prop(box, 0xd3371b, x, y + 1.82, z, 1.94, 0.15, 0.2, 0, 0);
    prop(box, 0x36303a, x, y + 1.94, z, 2.1, 0.105, 0.26, 0, 0);
    prop(box, 0xd3371b, x, y + 1.62, z, 0.12, 0.31, 0.12, 0, 0);
  }

  const locations = [
    [-5.35, -3, 2.8],
    [-6.25, -2.3, 1.94],
    [-4.36, -3.7, 1.62],
    [3.9, -4.08, 2.24],
    [4.95, -3.55, 3.02],
    [6.18, -2.74, 1.92],
    [7.18, -1.63, 1.36],
  ];

  for (const [i, [px, pz, h]] of locations.entries()) {
    const [x, z] = ring(px, pz);

    switch (name) {
      case "Coastal Links":
        if (i === 0) lighthouse(x, z);
        else if (i >= 3) {
          const a = height(x, z);
          prop(rock, 0x526573, x, a + h * 0.12, z, 0.62, h * 0.22, 0.63);
          prop(
            rock,
            0x929d94,
            x - 0.35,
            a + h * 0.08,
            z + 0.2,
            0.39,
            h * 0.14,
            0.38,
          );
        }

        break;
      case "Red Canyon":
        if (i === 0 || i === 2 || i === 5) mesa(x, z, h * 0.75);
        else cactus(x, z, h * 0.78);
        break;
      case "Autumn Grove":
        maple(x, z, h, false);
        break;
      case "Alpine Ridge":
        pine(x, z, h, true);
        break;
      case "Blossom Garden":
        if (i !== 2) maple(x, z, h * 0.86, true);
        break;
      case "Palm Cove":
        if (i !== 2 && i !== 6) palm(x, z, h * 0.85);
        break;
      default:
        pine(x, z, h, false);
    }
  }

  if (name === "Blossom Garden") gate(...ring(-2, -4.8));

  if (name === "Alpine Ridge") {
    for (const [u, v, h] of [
      [-2.85, -4.1, 2.45],
      [-1.47, -4.8, 3.25],
      [-0.3, -5, 1.9],
    ]) {
      const [x, z] = ring(u, v),
        y = height(x, z);

      prop(cone, 0x788699, x, y + h * 0.47, z, h * 0.4, h, h * 0.37, 0, 0.5);
      prop(
        cone,
        0xffffff,
        x,
        y + h * 0.84,
        z,
        h * 0.15,
        h * 0.37,
        h * 0.14,
        0,
        0.5,
      );
    }
  }

  if (palette.sea) {
    // A thin, scalloped shelf of surf follows the actual island outline.
    const water = new T.CylinderGeometry(1, 1, 0.105, 128);
    const points = water.attributes.position;

    for (let i = 0; i < points.count; i++) {
      const u = points.getX(i),
        v = points.getZ(i),
        a = Math.atan2(v, u);

      const r = edge(a) * (1.105 + 0.02 * cos(9 * a));
      points.setXYZ(i, u * r * 8, points.getY(i), v * r * 5.35);
    }

    prop(water, palette.sea, 0, -0.47, 0, 1, 1, 1, 0, 0);

    for (let i = 0; i < 115; i++) {
      const a = random() * tau,
        s = edge(a) * (1.01 + random() * 0.068);

      prop(
        rock,
        i % 4 ? 0xd5f9eb : 0x7ed3cd,
        8 * s * cos(a),
        -0.415,
        5.35 * s * sin(a),
        0.045,
        0.012,
        0.06 + random() * 0.15,
        0,
        -a,
      );
    }
  }
}
