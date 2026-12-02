/** 编辑器树木：点种与半径擦除（仅文档树层） */
import { newId, type EditorTree } from './scene-document';

export function plantTree(
  trees: EditorTree[],
  x: number,
  z: number,
  scale = 1,
  variant = 0,
): EditorTree {
  const t: EditorTree = {
    id: newId('tree'),
    x,
    z,
    scale,
    variant,
  };
  trees.push(t);
  return t;
}

/** 擦除半径内编辑器树，返回删除数量 */
export function eraseTrees(trees: EditorTree[], x: number, z: number, radius: number): number {
  let n = 0;
  for (let i = trees.length - 1; i >= 0; i--) {
    const t = trees[i]!;
    if (Math.hypot(t.x - x, t.z - z) <= radius) {
      trees.splice(i, 1);
      n++;
    }
  }
  return n;
}
