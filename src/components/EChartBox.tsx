import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';

interface EChartBoxProps {
  option: echarts.EChartsCoreOption;
  className?: string;
  testId?: string;
  ariaLabel?: string;
  onChartClick?: (params: unknown) => void;
}

export function EChartBox({
  option,
  className = 'w-full h-full',
  testId,
  ariaLabel,
  onChartClick,
}: EChartBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const clickHandlerRef = useRef(onChartClick);
  clickHandlerRef.current = onChartClick;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const instance = echarts.init(el, undefined, { renderer: 'canvas' });
    chartRef.current = instance;

    const handleClick = (params: unknown) => {
      clickHandlerRef.current?.(params);
    };
    instance.on('click', handleClick);

    let rafId: number | null = null;
    let lastWidth = el.clientWidth;
    let lastHeight = el.clientHeight;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      const nextWidth = entry ? Math.round(entry.contentRect.width) : el.clientWidth;
      const nextHeight = entry ? Math.round(entry.contentRect.height) : el.clientHeight;
      if (nextWidth === lastWidth && nextHeight === lastHeight) return;
      lastWidth = nextWidth;
      lastHeight = nextHeight;

      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (!instance.isDisposed()) {
          instance.resize();
        }
      });
    });
    observer.observe(el);

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      observer.disconnect();
      instance.off('click', handleClick);
      instance.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.setOption(option, { notMerge: true, lazyUpdate: false });
    }
  }, [option]);

  return (
    <div
      ref={containerRef}
      className={className}
      data-testid={testId}
      role="img"
      aria-label={ariaLabel}
    />
  );
}
