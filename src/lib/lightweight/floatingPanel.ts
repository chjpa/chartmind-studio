export type FloatingPanelPosition = {
  x: number;
  y: number;
};

type RectLike = {
  left: number;
  top: number;
  width: number;
  height: number;
};

type SizeLike = {
  width: number;
  height: number;
};

type PointLike = {
  clientX: number;
  clientY: number;
};

export const createFloatingPanelDragPosition = ({
  pointer,
  containerRect,
  panelSize,
  dragOffset,
  margin = 8
}: {
  pointer: PointLike;
  containerRect: RectLike;
  panelSize: SizeLike;
  dragOffset: FloatingPanelPosition;
  margin?: number;
}): FloatingPanelPosition => ({
  x: clamp(pointer.clientX - containerRect.left - dragOffset.x, margin, containerRect.width - panelSize.width - margin),
  y: clamp(pointer.clientY - containerRect.top - dragOffset.y, margin, containerRect.height - panelSize.height - margin)
});

const clamp = (value: number, min: number, max: number) => {
  if (max < min) {
    return min;
  }

  return Math.min(Math.max(value, min), max);
};
