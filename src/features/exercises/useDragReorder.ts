import { useCallback, useRef, useState } from 'react';
import type { DragEvent } from 'react';

type UseDragReorderOptions = {
  onReorder: (sourceId: string, targetId: string) => void;
  canDrop?: (sourceId: string, targetId: string) => boolean;
};

export type DragReorderProps = {
  draggable: boolean;
  onDragStart: (event: DragEvent<HTMLElement>) => void;
  onDragOver: (event: DragEvent<HTMLElement>) => void;
  onDragLeave: (event: DragEvent<HTMLElement>) => void;
  onDrop: (event: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
  isDragging: boolean;
  isDropTarget: boolean;
  isDropInvalid: boolean;
};

export function useDragReorder({ onReorder, canDrop }: UseDragReorderOptions) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [invalidOverId, setInvalidOverId] = useState<string | null>(null);
  const draggedIdRef = useRef<string | null>(null);

  const reset = useCallback(() => {
    draggedIdRef.current = null;
    setDraggedId(null);
    setOverId(null);
    setInvalidOverId(null);
  }, []);

  const getDragProps = useCallback(
    (itemId: string): DragReorderProps => ({
      draggable: true,
      onDragStart: (event: DragEvent<HTMLElement>) => {
        draggedIdRef.current = itemId;
        setDraggedId(itemId);
        setOverId(null);
        setInvalidOverId(null);
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', itemId);
      },
      onDragOver: (event: DragEvent<HTMLElement>) => {
        const sourceId = draggedIdRef.current;
        if (!sourceId || sourceId === itemId) return;

        const allowed = canDrop ? canDrop(sourceId, itemId) : true;
        if (allowed) {
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          setOverId(itemId);
          setInvalidOverId(null);
        } else {
          event.dataTransfer.dropEffect = 'none';
          setOverId(null);
          setInvalidOverId(itemId);
        }
      },
      onDragLeave: (event: DragEvent<HTMLElement>) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setOverId((current) => (current === itemId ? null : current));
        setInvalidOverId((current) => (current === itemId ? null : current));
      },
      onDrop: (event: DragEvent<HTMLElement>) => {
        const sourceId = draggedIdRef.current ?? event.dataTransfer.getData('text/plain');
        if (!sourceId || sourceId === itemId) {
          reset();
          return;
        }
        const allowed = canDrop ? canDrop(sourceId, itemId) : true;
        if (allowed) {
          event.preventDefault();
          onReorder(sourceId, itemId);
        }
        reset();
      },
      onDragEnd: reset,
      isDragging: draggedId === itemId,
      isDropTarget: overId === itemId,
      isDropInvalid: invalidOverId === itemId,
    }),
    [canDrop, draggedId, invalidOverId, onReorder, overId, reset],
  );

  return { draggedId, getDragProps };
}
