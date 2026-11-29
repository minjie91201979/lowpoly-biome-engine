/** 新手村烟火 / 钟摆 / 烟囱烟雾 */
import { DodecahedronGeometry, Mesh, MeshStandardMaterial, type Group } from 'three';
import type { World } from '../../world/World';

export function makeSmokePuff(world: World, group: Group, x: number, y: number, z: number, period: number, rise: number): void {
  const puffs: Array<{ m: Mesh; off: number }> = [];
  const N = 5;
  for (let i = 0; i < N; i++) {
    const m = new Mesh(
      new DodecahedronGeometry(0.55, 0),
      new MeshStandardMaterial({
        color: 0xf0f2f4,
        transparent: true,
        opacity: 0,
        flatShading: true,
        roughness: 1,
        depthWrite: false,
      }),
    );
    m.renderOrder = 5;
    m.position.set(x, y, z);
    group.add(m);
    puffs.push({ m, off: i / N });
  }
  world.villageFx.smoke.push({ puffs, x, y, z, period, rise });
}

export function updateVillageFx(dt: number, time: number, world: World): void {
  const fx = world.villageFx;
  if (fx.fire) {
    const pulse = 1 + 0.18 * Math.sin(time * 5.2) + 0.1 * Math.sin(time * 11.7);
    fx.fire.scale.set(pulse, pulse * (1 + 0.12 * Math.sin(time * 3.4)), pulse);
    fx.fire.rotation.y += dt * 1.6;
  }
  if (fx.bellRing > 0) fx.bellRing = Math.max(0, fx.bellRing - dt);
  if (fx.bell) {
    const ringing = fx.bellRing > 0;
    const amp = ringing ? 0.32 : 0.045;
    const spd = ringing ? 7.2 : 0.9;
    fx.bellSwing = Math.sin(time * spd) * amp;
    fx.bell.rotation.z = fx.bellSwing;
  }
  for (const sk of fx.smoke) {
    for (const p of sk.puffs) {
      const ph = (((time / sk.period + p.off) % 1) + 1) % 1;
      const op = ph < 0.12 ? ph / 0.12 : 1 - (ph - 0.12) / 0.88;
      const mat = p.m.material as MeshStandardMaterial;
      mat.opacity = op * 0.58;
      p.m.position.set(
        sk.x + Math.sin((time + p.off * 40) * 0.7 + p.off * 21) * 0.5 * ph,
        sk.y + ph * sk.rise,
        sk.z + Math.cos((time + p.off * 40) * 0.55) * 0.4 * ph,
      );
      const s2 = 0.35 + ph * 1.7;
      p.m.scale.set(s2, s2 * 0.85, s2);
      p.m.rotation.y = time * 0.8 + p.off * 31;
    }
  }
}