import { useEffect, useRef, useState } from "react";
import { getHeatmapDayKeys } from "../../data/dateUtils";
import { SelectedRange } from "../../data/contracts";

const CELL = 12;
const GAP = 3;
const HEATMAP_COLORS = ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"];

function levelForCount(count: number, max: number): number {
  if (count <= 0) return 0;
  if (max <= 0) return 1;
  const ratio = count / max;
  if (ratio < 0.25) return 1;
  if (ratio < 0.5) return 2;
  if (ratio < 0.75) return 3;
  return 4;
}

export interface ContributionCanvasProps {
  dailyCounts: Record<string, number>;
  maxCount?: number;
  selected?: SelectedRange;
  onSelectDay?: (dayKey: string, expand: boolean) => void;
  onHoverDay?: (dayKey: string | null) => void;
}

export function ContributionCanvas({
  dailyCounts,
  maxCount,
  selected,
  onSelectDay,
  onHoverDay,
}: ContributionCanvasProps): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dayKeys = getHeatmapDayKeys(52);
  const cols = 53;
  const rows = 7;
  const width = cols * (CELL + GAP);
  const height = rows * (CELL + GAP);
  const [focusedIndex, setFocusedIndex] = useState(0);

  const localMax =
    maxCount && maxCount > 0
      ? maxCount
      : Math.max(1, ...Object.values(dailyCounts));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);

    dayKeys.forEach((key, index) => {
      const col = Math.floor(index / rows);
      const row = index % rows;
      const x = col * (CELL + GAP);
      const y = row * (CELL + GAP);
      const count = dailyCounts[key] ?? 0;
      const level = levelForCount(count, localMax);
      ctx.fillStyle = HEATMAP_COLORS[level];
      ctx.fillRect(x, y, CELL, CELL);

      if (
        selected &&
        key >= selected.startDayKey &&
        key <= selected.endDayKey
      ) {
        ctx.strokeStyle = "#1f6feb";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, CELL - 2, CELL - 2);
      }

      if (index === focusedIndex) {
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
      }
    });
  }, [dailyCounts, localMax, selected, focusedIndex, dayKeys, width, height]);

  const hitTest = (clientX: number, clientY: number): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const col = Math.floor(x / (CELL + GAP));
    const row = Math.floor(y / (CELL + GAP));
    if (col < 0 || row < 0 || col >= cols || row >= rows) return null;
    const index = col * rows + row;
    return index < dayKeys.length ? index : null;
  };

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="contribution-canvas"
      role="grid"
      aria-label="Contribution heatmap"
      tabIndex={0}
      onClick={(e) => {
        const index = hitTest(e.clientX, e.clientY);
        if (index == null) return;
        setFocusedIndex(index);
        onSelectDay?.(dayKeys[index], e.shiftKey);
      }}
      onMouseMove={(e) => {
        const index = hitTest(e.clientX, e.clientY);
        onHoverDay?.(index == null ? null : dayKeys[index]);
      }}
      onMouseLeave={() => onHoverDay?.(null)}
      onKeyDown={(e) => {
        let next = focusedIndex;
        if (e.key === "ArrowRight") next = Math.min(dayKeys.length - 1, focusedIndex + 7);
        if (e.key === "ArrowLeft") next = Math.max(0, focusedIndex - 7);
        if (e.key === "ArrowDown") next = Math.min(dayKeys.length - 1, focusedIndex + 1);
        if (e.key === "ArrowUp") next = Math.max(0, focusedIndex - 1);
        if (e.key === "Enter" || e.key === " ") {
          onSelectDay?.(dayKeys[focusedIndex], e.shiftKey);
          e.preventDefault();
          return;
        }
        if (next !== focusedIndex) {
          setFocusedIndex(next);
          e.preventDefault();
        }
      }}
    />
  );
}
