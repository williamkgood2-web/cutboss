import { useLayoutEffect, type DependencyList, type RefObject } from "react";

/**
 * Grain matching.
 *
 * Each species is one board the size of the whole keypad. Every key marked
 * with `data-wood` shows the part of its species' board that sits under it, so
 * grain runs through neighboring keys and the gaps swallow it like a saw kerf.
 *
 * This hook measures where each key sits inside the keypad and hands that to
 * the stylesheet as custom properties:
 *   on the keypad root:  --bw / --bh   board width and height
 *   on each key:         --wx / --wy   where that key's slice starts
 */
export function useWoodBoard(rootRef: RefObject<HTMLElement | null>, deps: DependencyList) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const layout = () => {
      const keys = Array.from(root.querySelectorAll<HTMLElement>("[data-wood]"));
      if (keys.length === 0) return;

      // offsetLeft/offsetTop ignore the press-down transform, so a key that is
      // being held while this runs still gets its resting position.
      const boxes = keys.map((el) => {
        let x = 0;
        let y = 0;
        let node: HTMLElement | null = el;
        while (node && node !== root) {
          x += node.offsetLeft;
          y += node.offsetTop;
          node = node.offsetParent as HTMLElement | null;
        }
        return { el, x, y, w: el.offsetWidth, h: el.offsetHeight };
      });

      const left = Math.min(...boxes.map((b) => b.x));
      const top = Math.min(...boxes.map((b) => b.y));
      const right = Math.max(...boxes.map((b) => b.x + b.w));
      const bottom = Math.max(...boxes.map((b) => b.y + b.h));

      root.style.setProperty("--bw", `${right - left}px`);
      root.style.setProperty("--bh", `${bottom - top}px`);
      for (const b of boxes) {
        b.el.style.setProperty("--wx", `${left - b.x}px`);
        b.el.style.setProperty("--wy", `${top - b.y}px`);
      }
    };

    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(root);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
