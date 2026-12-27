export const ART_BACKGROUND = "#f4f1e9";
export const ART_PALETTE = [
  "#263446",
  "#e85f65",
  "#ef9c43",
  "#e7c64e",
  "#55a77d",
  "#4a90d9",
  "#7862bd",
  "#df83b3",
  "#f7f3ea",
] as const;
export const MAX_ART_POINTS = 24;
export const MAX_SHARED_ART_STROKES = 40;

export type ArtPoint = { x: number; y: number };
export type ArtStroke = {
  id: string;
  color: string;
  width: number;
  points: ArtPoint[];
  authorId?: string;
};

export function isArtStroke(value: unknown): value is ArtStroke {
  if (!value || typeof value !== "object") return false;
  const stroke = value as Partial<ArtStroke>;
  if (typeof stroke.id !== "string" || !/^[a-f0-9-]{36}$/i.test(stroke.id)) return false;
  if (typeof stroke.color !== "string"
    || (!(ART_PALETTE as readonly string[]).includes(stroke.color) && stroke.color !== ART_BACKGROUND)) return false;
  if (typeof stroke.width !== "number" || !Number.isFinite(stroke.width) || stroke.width < 2 || stroke.width > 18) {
    return false;
  }
  if (!Array.isArray(stroke.points) || stroke.points.length < 1 || stroke.points.length > MAX_ART_POINTS) {
    return false;
  }
  if (stroke.authorId !== undefined
    && (typeof stroke.authorId !== "string" || !/^[a-z0-9_-]{1,64}$/i.test(stroke.authorId))) {
    return false;
  }
  return stroke.points.every((point) => Boolean(point)
    && typeof point.x === "number" && Number.isFinite(point.x) && point.x >= 0 && point.x <= 1
    && typeof point.y === "number" && Number.isFinite(point.y) && point.y >= 0 && point.y <= 1);
}

export class ArtStudio {
  private readonly context: CanvasRenderingContext2D;
  private readonly strokes: ArtStroke[] = [];
  private activePoints: ArtPoint[] | null = null;
  private activePointer: number | null = null;
  private color: string = ART_PALETTE[0];
  private width = 5;
  private authorId = "solo-player";

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly onStroke: (stroke: ArtStroke) => void,
  ) {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("2D çizim tuvali başlatılamadı.");
    this.context = context;
    this.resize();
    this.bindEvents();
    window.addEventListener("resize", this.resize);
  }

  private readonly resize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width * ratio));
    const height = Math.max(1, Math.round(rect.height * ratio));
    if (this.canvas.width === width && this.canvas.height === height) return;
    this.canvas.width = width;
    this.canvas.height = height;
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.redraw();
  };

  refreshSize(): void {
    this.resize();
  }

  private bindEvents(): void {
    this.canvas.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      if (this.activePointer !== null) return;
      this.activePointer = event.pointerId;
      this.canvas.setPointerCapture(event.pointerId);
      const point = this.normalizedPoint(event);
      this.activePoints = [point];
      this.drawStroke({
        color: this.color,
        width: this.width,
        points: [point],
      });
    });
    this.canvas.addEventListener("pointermove", (event) => {
      if (event.pointerId !== this.activePointer || !this.activePoints) return;
      event.preventDefault();
      const point = this.normalizedPoint(event);
      const previous = this.activePoints[this.activePoints.length - 1]!;
      if (Math.hypot(point.x - previous.x, point.y - previous.y) < 0.003) return;
      if (this.activePoints.length < MAX_ART_POINTS) this.activePoints.push(point);
      else this.activePoints[this.activePoints.length - 1] = point;
      this.drawStroke({
        color: this.color,
        width: this.width,
        points: this.activePoints,
      });
    });
    const finish = (event: PointerEvent): void => {
      if (event.pointerId !== this.activePointer || !this.activePoints) return;
      this.activePointer = null;
      const points = this.activePoints;
      this.activePoints = null;
      const stroke: ArtStroke = {
        id: crypto.randomUUID(),
        color: this.color,
        width: this.width,
        points: points.length === 1 ? [points[0]!, points[0]!] : points,
        authorId: this.authorId,
      };
      this.applyStroke(stroke);
      this.onStroke(stroke);
    };
    this.canvas.addEventListener("pointerup", finish);
    this.canvas.addEventListener("pointercancel", finish);
  }

  private normalizedPoint(event: PointerEvent): ArtPoint {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height))),
    };
  }

  private drawStroke(stroke: Pick<ArtStroke, "color" | "width" | "points">): void {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height || stroke.points.length === 0) return;
    const first = stroke.points[0]!;
    this.context.strokeStyle = stroke.color;
    this.context.fillStyle = stroke.color;
    this.context.lineWidth = stroke.width;
    this.context.lineCap = "round";
    this.context.lineJoin = "round";
    if (stroke.points.length === 1) {
      this.context.beginPath();
      this.context.arc(first.x * rect.width, first.y * rect.height, stroke.width / 2, 0, Math.PI * 2);
      this.context.fill();
      return;
    }
    this.context.beginPath();
    this.context.moveTo(first.x * rect.width, first.y * rect.height);
    for (const point of stroke.points.slice(1)) {
      this.context.lineTo(point.x * rect.width, point.y * rect.height);
    }
    this.context.stroke();
  }

  private redraw(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.context.clearRect(0, 0, rect.width, rect.height);
    this.context.fillStyle = ART_BACKGROUND;
    this.context.fillRect(0, 0, rect.width, rect.height);
    for (const stroke of this.strokes) this.drawStroke(stroke);
    if (this.activePoints) {
      this.drawStroke({ color: this.color, width: this.width, points: this.activePoints });
    }
  }

  setAuthorId(id: string): void {
    this.authorId = /^[a-z0-9_-]{1,64}$/i.test(id) ? id : "solo-player";
  }

  setColor(color: string): void {
    if ((ART_PALETTE as readonly string[]).includes(color)) this.color = color;
  }

  setEraser(): void {
    this.color = ART_BACKGROUND;
  }

  setWidth(width: number): void {
    if (Number.isFinite(width)) this.width = Math.max(2, Math.min(18, width));
  }

  applyStroke(stroke: unknown): boolean {
    if (!isArtStroke(stroke) || this.strokes.some((existing) => existing.id === stroke.id)) return false;
    this.strokes.push({
      id: stroke.id,
      color: stroke.color,
      width: stroke.width,
      points: stroke.points.map((point) => ({ x: point.x, y: point.y })),
      ...(stroke.authorId ? { authorId: stroke.authorId } : {}),
    });
    while (this.strokes.length > MAX_SHARED_ART_STROKES) this.strokes.shift();
    this.redraw();
    return true;
  }

  loadStrokes(strokes: unknown): void {
    this.strokes.length = 0;
    if (Array.isArray(strokes)) {
      for (const stroke of strokes.slice(-MAX_SHARED_ART_STROKES)) this.applyStroke(stroke);
    }
    this.redraw();
  }

  lastLocalStrokeId(): string | null {
    for (let index = this.strokes.length - 1; index >= 0; index -= 1) {
      if (this.strokes[index]!.authorId === this.authorId) return this.strokes[index]!.id;
    }
    return null;
  }

  removeStroke(id: string): boolean {
    const index = this.strokes.findIndex((stroke) => stroke.id === id);
    if (index < 0) return false;
    this.strokes.splice(index, 1);
    this.redraw();
    return true;
  }

  clear(): void {
    this.strokes.length = 0;
    this.activePoints = null;
    this.activePointer = null;
    this.redraw();
  }

  getStrokes(): ArtStroke[] {
    return this.strokes.map((stroke) => ({
      ...stroke,
      points: stroke.points.map((point) => ({ ...point })),
    }));
  }
}
