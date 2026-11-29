import {
  AdditiveBlending,
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
} from 'three';
import { COMBAT } from '../config/combat';
import type { World } from '../world/World';

function mat(c: number): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.9 });
}

/** 构建玩家低模；挂到 scene，句柄写入 world */
export function buildPlayer(world: World): void {
  const player = new Group();
  const legs: Group[] = [];

  const torso = new Mesh(new CylinderGeometry(0.6, 0.72, 1.2, 6), mat(0x2f8d7d));
  torso.position.y = 2.0;
  player.add(torso);

  const cloak = new Mesh(new ConeGeometry(0.86, 1.2, 6, 1, true), mat(0x2a7d70));
  cloak.position.set(0, 1.98, 0.1);
  player.add(cloak);

  const head = new Mesh(new IcosahedronGeometry(0.48, 0), mat(0xe8c39b));
  head.position.y = 2.95;
  player.add(head);

  const hood = new Mesh(new ConeGeometry(0.62, 0.85, 6), mat(0x2f8d7d));
  hood.position.y = 3.28;
  player.add(hood);

  const pack = new Mesh(new BoxGeometry(0.9, 1.0, 0.5), mat(0x7a4f2a));
  pack.position.set(0, 2.0, -0.62);
  player.add(pack);

  const flap = new Mesh(new BoxGeometry(0.95, 0.3, 0.54), mat(0x5d3a20));
  flap.position.set(0, 2.3, -0.66);
  player.add(flap);

  for (let i = 0; i < 2; i++) {
    const leg = new Group();
    leg.position.set(i ? 0.32 : -0.32, 1.26, 0);
    player.add(leg);
    legs.push(leg);

    const thigh = new Mesh(new BoxGeometry(0.34, 0.56, 0.36), mat(0x4a3a2c));
    thigh.position.y = -0.28;
    leg.add(thigh);

    const knee = new Mesh(new IcosahedronGeometry(0.17, 0), mat(0x8a6a45));
    knee.position.set(0, -0.58, 0.04);
    knee.scale.set(0.95, 0.75, 1.05);
    leg.add(knee);

    const kneePivot = new Group();
    kneePivot.position.y = -0.58;
    leg.add(kneePivot);
    leg.userData.knee = kneePivot;

    const shin = new Mesh(new BoxGeometry(0.29, 0.48, 0.31), mat(0x6b5138));
    shin.position.y = -0.24;
    kneePivot.add(shin);

    const boot = new Mesh(new BoxGeometry(0.36, 0.2, 0.52), mat(0x35271d));
    boot.position.set(0, -0.575, 0.07);
    kneePivot.add(boot);

    const arm = new Mesh(new BoxGeometry(0.28, 1.15, 0.32), mat(0x2f8d7d));
    arm.position.set(i ? 0.86 : -0.86, 1.95, 0);
    player.add(arm);
  }

  const sword = new Mesh(new BoxGeometry(0.1, 1.25, 0.14), mat(0xd6e2ea));
  sword.position.set(0.92, 0.85, 0.32);
  player.add(sword);

  const arcGeo = new RingGeometry(
    2.4,
    COMBAT.attackRange,
    24,
    1,
    -Math.PI * 0.5 - COMBAT.attackHalfAngle,
    COMBAT.attackHalfAngle * 2,
  );
  arcGeo.rotateX(-Math.PI / 2);
  const slashArc = new Mesh(
    arcGeo,
    new MeshBasicMaterial({
      color: 0xbdf2ff,
      transparent: true,
      opacity: 0,
      side: DoubleSide,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  slashArc.position.y = 1.5;
  slashArc.visible = false;
  player.add(slashArc);

  player.traverse((o) => {
    if ((o as Mesh).isMesh && o !== slashArc) o.castShadow = true;
  });

  world.player = player;
  world.playerLegs = legs;
  world.playerSword = sword;
  world.slashArc = slashArc;
  world.scene.add(player);
}
