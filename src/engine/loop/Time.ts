/** 帧时间：deltaTime 上限防止切后台后瞬移 */
export class Time {
  private last = performance.now();
  delta = 0;
  elapsed = 0;

  reset(): void {
    this.last = performance.now();
    this.delta = 0;
    this.elapsed = 0;
  }

  tick(now = performance.now()): number {
    this.delta = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.elapsed = now / 1000;
    return this.delta;
  }
}
