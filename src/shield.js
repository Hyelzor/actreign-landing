import {
  DoubleSide, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera,
  Scene, ShaderMaterial, Shape, SphereGeometry, TorusGeometry, WebGLRenderer,
} from 'three';

// A small, procedural studio instead of an environment texture or a post-processing pass.
// The bevels reflect long strip lights; the flat faces have a shallow optical curve.
const vertexShader = `
  varying vec3 p, n, eye;
  void main() {
    p = position;
    n = normalMatrix * normal;
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    eye = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;
const fragmentShader = `
  varying vec3 p, n, eye;
  uniform float finish;
  float strip(float x, float at, float width, float softness) {
    return 1. - smoothstep(width, width + softness, abs(x - at));
  }
  void main() {
    vec3 normal = normalize(n);
    vec3 view = normalize(eye);
    vec3 r = reflect(-view, normal);
    float facing = clamp(dot(normal,view), 0.,1.);
    float rim = pow(1. - facing, 2.);
    float side = 1. - smoothstep(.22, .78, facing);
    float band = r.x * .78 + r.y * .65;
    float spec = strip(band, -.28, .063, .077) * .9 + strip(band, .77, .16, .08) * .66
      + strip(r.y, .9, .03, .15) + strip(r.x, -.96, .01, .026) * .64;
    float light = clamp(.5 + .55 * normal.y - .26 * normal.x, 0., 1.);
    vec3 color;
    if (finish == 0.) {
      // Cobalt enamel, with a sweeping highlight and a deeper, reflective edge.
      float h = clamp(.47 + p.y * .31 - p.x * .19, 0., 1.);
      color = mix(vec3(.025,.085,.63), vec3(.10,.34,1.), smoothstep(.01,.8,h));
      color = mix(color, vec3(.23,.78,1.), smoothstep(.65,1.15,h) * .83);
      float arc = p.x * .39 + p.y * .72 + .12 * p.x * p.x + r.x * .58;
      color += vec3(.15,.18,.09) * smoothstep(.06,.11,arc) * (1.-smoothstep(.09,1.12,arc));
      color += vec3(.04,.11,.13) * strip(arc,-.64,.002,.47);
      color += vec3(.05,.14,.26) * pow(abs(p.x)*.7, 4.);
      vec3 edge = mix(vec3(.015,.046,.39), vec3(.19,.64,1.), light);
      color = mix(color, edge, side);
      color += (vec3(.36,.65,1.) * (spec * .69 + rim * .55)) * (.09 + side);
    } else if (finish == 1.) {
      // The bright, layered acrylic surround.
      color = mix(vec3(.1,.32,.89), vec3(.82,.95,1.), light);
      color *= .72 + .28 * sin(r.y * 12. + r.x * 7. + p.y * 2.);
      color += vec3(.56,.72,.92) * (spec * .76 + rim * .68);
      color += vec3(.08,.11,.16) * strip(p.z,0.,.025,.028);
    } else if (finish == 2.) {
      // A ceramic check, with cool reflections on the underside.
      color = mix(vec3(.42,.62,.96), vec3(1.), clamp(light + .29,0.,1.));
      color += vec3(.24,.2,.15) * spec;
      color = mix(color, vec3(.98,.995,1.), smoothstep(.68,.84,facing));
    } else if (finish == 3.) {
      color = mix(vec3(.025,.07,.45), vec3(.28,.68,1.), light);
      color += vec3(.25,.46,1.) * (spec * .48 + rim);
    } else {
      color = mix(vec3(.31,.46,.79), vec3(.95,.98,1.),light);
      color -= vec3(.26,.20,.12) * strip(r.y, -.04, .18,.36);
      color += vec3(.28,.28,.28) * spec;
    }
    gl_FragColor = vec4(color,1.);
  }
`;

function shieldOutline() {
  const s = new Shape();
  s.moveTo(0, 1.53);
  s.bezierCurveTo(.18, 1.53, .55, 1.22, 1.20, 1.09);
  s.quadraticCurveTo(1.34, 1.065, 1.34, .90);
  s.lineTo(1.34, .13);
  s.bezierCurveTo(1.34, -.72, .78, -1.33, .105, -1.635);
  s.quadraticCurveTo(0, -1.68, -.105, -1.635);
  s.bezierCurveTo(-.78, -1.33, -1.34, -.72, -1.34, .13);
  s.lineTo(-1.34, .90);
  s.quadraticCurveTo(-1.34, 1.065, -1.20, 1.09);
  s.bezierCurveTo(-.55, 1.22, -.18, 1.53, 0, 1.53);
  return s;
}

function checkOutline() {
  const s = new Shape();
  s.moveTo(-.73,.02);
  s.bezierCurveTo(-.84,.15,-.645,.34,-.51,.215);
  s.lineTo(-.235,-.055);
  s.lineTo(.50,.694);
  s.bezierCurveTo(.63,.83,.854,.627,.706,.47);
  s.lineTo(-.124,-.399);
  s.quadraticCurveTo(-.235,-.51,-.348,-.40);
  s.closePath();
  return s;
}

function plate(shape, depth, bevel, material) {
  const geometry = new ExtrudeGeometry(shape, {
    curveSegments: 20, depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 10,
  });
  geometry.translate(0, 0, -depth / 2);
  return new Mesh(geometry, material);
}

function makeShield(materials) {
  const [blue, glass, white, dark] = materials;
  const shape = shieldOutline();
  const shield = new Group();
  const body = plate(shape, .24, .09, glass);
  shield.add(body);
  const face = new Group();
  const layers = [
    // Size, depth, bevel, lift, material.
    [1.016, .036, .045, .125, dark],
    [1, .059, .065, .174, glass],
    [.963, .022, .035, .237, new MeshBasicMaterial({ color: 0xcdefff })],
    [.915, .055, .071, .265, blue],
  ];
  for (const [scale, depth, bevel, z, material] of layers) {
    const part = plate(shape, depth, bevel, material);
    part.scale.set(scale, scale, 1);
    part.position.z = z;
    face.add(part);
  }
  const check = checkOutline();
  const shade = plate(check, .012, .064, new MeshBasicMaterial({ color: 0x081c9f, transparent: true, opacity: .46 }));
  shade.position.set(.016, -.123, .35);
  const mark = plate(check, .075, .041, white);
  mark.position.set(0, -.055, .442);
  face.add(shade, mark);
  const back = face.clone();
  back.rotation.y = Math.PI;
  shield.add(face, back);
  return shield;
}

export function createShield(canvas, context) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, .1, 40);
  camera.position.z = 9.55;
  const materials = [0, 1, 2, 3, 4].map(value => new ShaderMaterial({
    vertexShader, fragmentShader, uniforms: { finish: { value } },
  }));
  const shield = makeShield(materials);
  scene.add(shield);

  // The rings pass both behind and in front of the shield, with orbiting glass beads.
  const beads = [];
  const sphere = new SphereGeometry(1, 36, 24);
  function orbit(radius, pitch, roll, color, opacity, size, dots) {
    const ring = new Group();
    ring.rotation.order = 'ZXY';
    ring.rotation.set(pitch, 0, roll);
    ring.add(new Mesh(new TorusGeometry(radius, size, 6, 220),
      new MeshBasicMaterial({ color, transparent: true, opacity, side: DoubleSide, depthWrite: false })));
    for (const [angle, scale, type, speed] of dots) {
      const bead = new Mesh(sphere, materials[type]);
      bead.scale.setScalar(scale);
      ring.add(bead);
      beads.push({ bead, angle, radius, speed });
    }
    scene.add(ring);
  }
  orbit(2.50, 1.98, .34, 0xffffff, .95, .006, [[.24,.105,3,.12], [3.59,.075,4,.12], [4.01,.028,3,.12]]);
  orbit(2.62, 1.99, .34, 0x5e91ff, .38, .003, [[2.43,.036,3,-.11]]);
  orbit(2.37, 1.08, -.66, 0xffffff, .84, .005, [[2.82,.125,4,-.08], [5.77,.085,3,-.08]]);
  orbit(2.30, 1.06, -.66, 0x638aff, .3, .003, [[3.25,.026,3,.10]]);

  return {
    resize(width, height) {
      if (!height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(width, height, false);
    },
    draw(turn, pitch, lift, phase) {
      shield.rotation.set(.115 + pitch, -.48 + turn, -.115, 'ZXY');
      shield.position.y = .10 + lift;
      for (const { bead, angle, radius, speed } of beads) {
        const t = angle + phase * speed;
        bead.position.set(radius * Math.cos(t), radius * Math.sin(t), 0);
      }
      renderer.render(scene, camera);
    },
  };
}
