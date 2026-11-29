/** Three.js 资源释放 */
import type { Object3D } from 'three';
import { Material, Texture } from 'three';

export function disposeObject(obj: Object3D): void {
  obj.traverse((child) => {
    const mesh = child as Object3D & {
      geometry?: { dispose: () => void };
      material?: Material | Material[];
    };
    mesh.geometry?.dispose();
    const mat = mesh.material;
    if (!mat) return;
    const list = Array.isArray(mat) ? mat : [mat];
    for (const m of list) {
      for (const key of Object.keys(m) as Array<keyof Material>) {
        const val = m[key];
        if (val instanceof Texture) val.dispose();
      }
      m.dispose();
    }
  });
}
