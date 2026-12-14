/** 输入采集：主循环只读状态，不直接绑 DOM 业务逻辑 */
export class Input {
  keys: Record<string, boolean> = {};
  yawDelta = 0;
  pitchDelta = 0;
  wheelDelta = 0;
  /** 指针（编辑器射线 / 是否拦截镜头拖拽） */
  pointer = {
    ndcX: 0,
    ndcY: 0,
    leftDown: false,
    rightDown: false,
    leftClicked: false,
    rightClicked: false,
  };
  /** 为 true 时左键不驱动镜头拖拽（编辑模式） */
  blockCameraDrag = false;

  private dragging = false;
  private px = 0;
  private py = 0;
  private canvas: HTMLCanvasElement | null = null;

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keys[e.code] = true;
    if (
      [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
        'KeyJ',
        'KeyK',
        'KeyL',
        'KeyB',
        'KeyT',
        'KeyQ',
        'KeyE',
        'KeyF',
        'KeyH',
        'KeyR',
        'Digit1',
        'Digit2',
        'Digit3',
        'Digit4',
        'Escape',
      ].includes(e.code)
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

  private updateNdc = (e: MouseEvent): void => {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    this.pointer.ndcX = x;
    this.pointer.ndcY = y;
  };

  private onMouseDown = (e: MouseEvent): void => {
    this.updateNdc(e);
    if (e.button === 0) {
      this.pointer.leftDown = true;
      this.pointer.leftClicked = true;
      if (!this.blockCameraDrag) {
        this.dragging = true;
        this.px = e.clientX;
        this.py = e.clientY;
      }
    } else if (e.button === 2) {
      this.pointer.rightDown = true;
      this.pointer.rightClicked = true;
      e.preventDefault();
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.pointer.leftDown = false;
      this.dragging = false;
    } else if (e.button === 2) {
      this.pointer.rightDown = false;
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    this.updateNdc(e);
    if (!this.dragging) return;
    this.yawDelta -= (e.clientX - this.px) * 0.005;
    this.pitchDelta += (e.clientY - this.py) * 0.004;
    this.px = e.clientX;
    this.py = e.clientY;
  };

  private onContextMenu = (e: Event): void => {
    if (this.blockCameraDrag) e.preventDefault();
  };

  bind(canvas: HTMLCanvasElement): void {
    this.unbind();
    this.canvas = canvas;
    addEventListener('keydown', this.onKeyDown);
    addEventListener('keyup', this.onKeyUp);
    addEventListener('blur', this.onBlur);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('contextmenu', this.onContextMenu);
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
      this.canvas.removeEventListener('contextmenu', this.onContextMenu);
      this.canvas = null;
    }
  }

  /** 每帧末清空瞬时增量 */
  endFrame(): void {
    this.yawDelta = 0;
    this.pitchDelta = 0;
    this.wheelDelta = 0;
    this.pointer.leftClicked = false;
    this.pointer.rightClicked = false;
  }

  consumeJustPressed(code: string, prev: Record<string, boolean>): boolean {
    return !!this.keys[code] && !prev[code];
  }
}
