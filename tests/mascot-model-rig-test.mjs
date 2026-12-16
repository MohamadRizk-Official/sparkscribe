// The 3D mascot model (src/mascot/model.js buildMascot): its joint hierarchy, mirrored limbs, deterministic geometry and clean disposal.
import assert from 'node:assert/strict';
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };
const { buildMascot } = await import(new URL('../src/mascot/model.js', import.meta.url).href);
const { DIM, FOOT_Y } = await import(new URL('../src/mascot/motion.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

const m = buildMascot();
ok(['root', 'spin', 'yaw', 'body', 'torso', 'armL', 'armR', 'legL', 'legR', 'gemPivot', 'gem', 'speaker', 'eye', 'expr', 'update', 'dispose', 'blush'].every((k) => k in m), 'the model exposes every joint and control the stage needs');
ok(m.root === m.spin && m.spin.children[0] === m.yaw && m.yaw.children[0] === m.body && m.body.children[0] === m.torso, 'the rig nests spin > yaw > body > torso');
ok(m.body.rotation.order === 'YXZ', 'the body turns about its own vertical axis first (YXZ order)');
ok(m.torso.children.includes(m.speaker) && m.torso.children.includes(m.gemPivot), 'the speaker and the bolt gem ride on the squashing torso');
ok(m.body.children.includes(m.armL) && m.body.children.includes(m.armR) && m.body.children.includes(m.legL.hip) && m.body.children.includes(m.legR.hip), 'arms and hips hang from the body, so they do not squash with the torso');

// limbs are placed from the shared DIM table and are mirror images of each other
ok(near(m.armL.position.x, DIM.shoulder[0]) && near(m.armR.position.x, -DIM.shoulder[0]) && near(m.armL.position.y, m.armR.position.y), 'shoulders sit at +-DIM.shoulder[0], level');
ok(near(m.armL.rotation.z, DIM.armRest) && near(m.armR.rotation.z, -DIM.armRest), 'arms start held out to the sides at the rest angle');
ok(near(m.legL.hip.position.x, DIM.hip[0]) && near(m.legR.hip.position.x, -DIM.hip[0]) && near(m.legL.hip.position.y, DIM.hip[1]), 'hips sit at +-DIM.hip[0]');
ok(near(m.legL.foot.position.y, FOOT_Y) && near(m.legR.foot.position.y, FOOT_Y), 'feet hang FOOT_Y below the hips');
ok(m.armL.userData.mesh && m.armL.userData.mesh.parent === m.armL && m.armR.userData.mesh.parent === m.armR, 'each shoulder remembers its arm mesh (the stage extends it)');
ok(m.blush.length === 2 && m.blush[0].position.x * m.blush[1].position.x < 0, 'two blush bars, one each side of the speaker');
ok(m.speaker.position.z > 0.5 && m.gemPivot.position.y > 0.5, 'the speaker faces front and the gem sits on top');

// the character is deterministic: two builds have identical geometry and colors
function bodyMesh(model) { return model.torso.children.find((c) => c.geometry && c.geometry.attributes.color && c.geometry.attributes.position.count > 100); }
const b1 = bodyMesh(m), m2 = buildMascot(), b2 = bodyMesh(m2);
ok(b1 && b2 && b1.geometry.attributes.position.count === b2.geometry.attributes.position.count, 'the crystal body has facets (a flat-shaded icosphere with per-vertex colors)');
const c1 = b1.geometry.attributes.color.array, c2 = b2.geometry.attributes.color.array, p1 = b1.geometry.attributes.position.array, p2 = b2.geometry.attributes.position.array;
let same = true;
for (let i = 0; i < c1.length; i++) if (c1[i] !== c2[i]) { same = false; break; }
for (let i = 0; i < p1.length; i++) if (p1[i] !== p2[i]) { same = false; break; }
ok(same, 'two builds are identical: vertex colors and positions come from a seeded generator');

// updating and disposing
m.update(0.016);
ok(m.expr.base === 'idle', 'a new mascot starts in the idle expression');
let disposed = 0;
m.root.traverse((o) => { if (o.geometry) o.geometry.addEventListener('dispose', () => disposed++); });
m.dispose();
ok(disposed > 20, `dispose() frees the geometries of the whole tree (${disposed})`);
m2.dispose();

console.log(`\n${pass} checks passed`);
