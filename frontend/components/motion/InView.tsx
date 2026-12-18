'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const DRAW = 'stroke-dashoffset 800ms cubic-bezier(0.22, 1, 0.36, 1)';

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useInViewOnce<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || seen) return undefined;
    if (reducedMotion()) {
      setSeen(true);
      return undefined;
    }
    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) {
      setSeen(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [seen]);

  return { ref, seen };
}

function drawLines(root: HTMLElement) {
  const paths = Array.from(root.querySelectorAll<SVGPathElement>('.recharts-line-curve'));
  const pending = paths.filter((path) => path.dataset.drawn !== '1');
  if (pending.length === 0) return paths.length > 0;
  if (reducedMotion()) {
    pending.forEach((path) => {
      path.dataset.drawn = '1';
      path.style.opacity = '1';
      path.style.transition = 'none';
      path.style.strokeDasharray = 'none';
      path.style.strokeDashoffset = '0';
    });
    return true;
  }
  pending.forEach((path) => {
    const length = path.getTotalLength();
    if (!Number.isFinite(length) || length <= 0) return;
    path.dataset.drawn = '1';
    path.style.transition = 'none';
    path.style.opacity = '1';
    path.style.strokeDasharray = `${length}`;
    path.style.strokeDashoffset = `${length}`;
  });
  requestAnimationFrame(() => {
    pending.forEach((path) => {
      if (path.dataset.drawn !== '1') return;
      path.style.transition = DRAW;
      path.style.strokeDashoffset = '0';
      const clear = () => {
        path.style.strokeDasharray = 'none';
        path.style.strokeDashoffset = '0';
      };
      path.addEventListener('transitionend', clear, { once: true });
    });
  });
  return true;
}

export function useDrawOnView<T extends HTMLElement>() {
  const { ref, seen } = useInViewOnce<T>();

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || !seen) return undefined;
    if (drawLines(root)) return undefined;
    let frames = 0;
    let raf = 0;
    const retry = () => {
      frames += 1;
      if (drawLines(root) || frames > 12) return;
      raf = requestAnimationFrame(retry);
    };
    raf = requestAnimationFrame(retry);
    return () => cancelAnimationFrame(raf);
  }, [ref, seen]);

  return { ref, seen };
}

export function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  const { ref, seen } = useInViewOnce<HTMLDivElement>();
  return (
    <div ref={ref} className={`reveal${seen ? ' is-in' : ''}${className ? ` ${className}` : ''}`}>
      {children}
    </div>
  );
}

export function ChartMotion({ children, className = '' }: { children: ReactNode; className?: string }) {
  const { ref, seen } = useDrawOnView<HTMLDivElement>();
  return (
    <div ref={ref} className={`chart-motion${seen ? ' is-in' : ''}${className ? ` ${className}` : ''}`}>
      {children}
    </div>
  );
}
