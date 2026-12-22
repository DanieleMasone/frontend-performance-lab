export interface VirtualWindowInput {
  itemCount: number;
  rowHeight: number;
  viewportHeight: number;
  scrollTop: number;
  overscan?: number;
}

export interface VirtualWindow {
  startIndex: number;
  endIndex: number;
  offsetTop: number;
  totalHeight: number;
  visibleCount: number;
}

export function calculateVirtualWindow({
  itemCount,
  rowHeight,
  viewportHeight,
  scrollTop,
  overscan = 6
}: VirtualWindowInput): VirtualWindow {
  if (itemCount <= 0 || rowHeight <= 0 || viewportHeight <= 0) {
    return {
      startIndex: 0,
      endIndex: 0,
      offsetTop: 0,
      totalHeight: Math.max(0, itemCount * rowHeight),
      visibleCount: 0
    };
  }

  const totalHeight = itemCount * rowHeight;
  const offset = Math.min(Math.max(0, scrollTop), Math.max(0, totalHeight - viewportHeight));
  const buffer = Math.max(0, overscan);
  const startIndex = Math.max(0, Math.floor(offset / rowHeight) - buffer);
  const endIndex = Math.min(itemCount, Math.ceil((offset + viewportHeight) / rowHeight) + buffer);

  return {
    startIndex,
    endIndex,
    offsetTop: startIndex * rowHeight,
    totalHeight,
    visibleCount: endIndex - startIndex
  };
}
