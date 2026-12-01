/** 输入采集：主循环只读状态，不直接绑 DOM 业务逻辑 */
export class Input {
  keys: Record<string, boolean> = {};
  yawDelta = 0;
  pitchDelta = 0;
  wheelDelta = 0;

  private dragging = false;
  private px = 0;
  private py = 0;
  private canvas: HTMLCanvasElement | null = null;

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keys[e.code] = true;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyJ', 'KeyF', 'KeyH', 'KeyR'].includes(
        e.code,
      )
    ) {
      e.preventDefault();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private onBlur = (): void => {
    this.keys = {};
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.wheelDelta += Math.sign(e.deltaY) * 3;
  };

  private onMouseDown = (e: MouseEvent): void => {
    this.dragging = true;
    this.px = e.clientX;
    this.py = e.clientY;
  };

  private onMouseUp = (): void => {
    this.dragging = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.dragging) return;
    this.yawDelta -= (e.clientX - this.px) * 0.005;
    this.pitchDelta += (e.clientY - this.py) * 0.004;
    this.px = e.clientX;
    this.py = e.clientY;
  };

  bind(canvas: HTMLCanvasElement): void {
    this.unbind();
    this.canvas = canvas;
    addEventListener('keydown', this.onKeyDown);
    addEventListener('keyup', this.onKeyUp);
    addEventListener('blur', this.onBlur);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('mousedown', this.onMouseDown);
    addEventListener('mouseup', this.onMouseUp);
    addEventListener('mousemove', this.onMouseMove);
  }

  unbind(): void {
    removeEventListener('keydown', this.onKeyDown);
    removeEventListener('keyup', this.onKeyUp);
    removeEventListener('blur', this.onBlur);
    removeEventListener('mouseup', this.onMouseUp);
    removeEventListener('mousemove', this.onMouseMove);
    if (this.canvas) {
      this.canvas.removeEventListener('wheel', this.onWheel);
      this.canvas.removeEventListener('mousedown', this.onMouseDown);
      this.canvas = null;
    }
  }

  /** 每帧末清空瞬时增量 */
  endFrame(): void {
    this.yawDelta = 0;
    this.pitchDelta = 0;
    this.wheelDelta = 0;
  }

  consumeJustPressed(code: string, prev: Record<string, boolean>): boolean {
    return !!this.keys[code] && !prev[code];
  }
}
