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

    const observer = new ResizeObserver(() => {
      instance.resize();
    });
    observer.observe(el);

    return () => {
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
