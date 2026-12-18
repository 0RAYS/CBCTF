import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/common';
import {
  clamp,
  directionColor,
  formatDurationMs,
  sampleTimeline,
  timelineSampleParts,
  TRAFFIC_DIRECTION_ORDER,
} from '@/components/features/Admin/traffic/trafficPresentation.js';
import { formatBytes } from '@/utils/format';

export default function TrafficTimeline({
  timeline = [],
  bucketMs = 1000,
  windowInfo,
  totalDuration = 0,
  markers = [],
  setShift,
  maxShift = 0,
  slice = 1000,
  isFetching = false,
  onInteract,
  controls,
}) {
  const { t } = useTranslation();
  const plotRef = useRef(null);
  const dragRef = useRef(null);
  const [hoverIndex, setHoverIndex] = useState(null);
  const [dragTime, setDragTime] = useState(null);
  const samples = useMemo(() => sampleTimeline(timeline, bucketMs, 120), [timeline, bucketMs]);
  const domain = Math.max(1, totalDuration || samples.at(-1)?.endMs || 1);
  const peakBytes = Math.max(1, ...samples.map((sample) => sample.bytes || 0));
  const previewStart = dragTime !== null ? clamp(dragTime, 0, maxShift) : windowInfo?.start || 0;
  const windowWidth = windowInfo?.duration || slice;

  const timeFromEvent = (event) => {
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect?.width) return 0;
    return clamp((event.clientX - rect.left) / rect.width, 0, 1) * domain;
  };
  const sampleIndexAt = (time) => {
    if (!samples.length) return -1;
    const index = samples.findIndex((sample) => time >= sample.startMs && time < sample.endMs);
    if (index >= 0) return index;
    return time < samples[0].startMs ? 0 : samples.length - 1;
  };
  const commitShift = (time) => {
    if (!maxShift && maxShift !== 0) return;
    setShift(clamp(Math.round(time), 0, maxShift));
  };
  const handlePointerDown = (event) => {
    if (event.button !== 0 || !samples.length) return;
    const time = timeFromEvent(event);
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX };
    setDragTime(time);
    setHoverIndex(sampleIndexAt(time));
    event.currentTarget.setPointerCapture?.(event.pointerId);
    onInteract?.();
  };
  const handlePointerMove = (event) => {
    if (!samples.length) return;
    const time = timeFromEvent(event);
    setHoverIndex(sampleIndexAt(time));
    if (!dragRef.current) return;
    if (Math.abs(event.clientX - dragRef.current.startX) > 2) dragRef.current.moved = true;
    setDragTime(time);
  };
  const handlePointerUp = (event) => {
    if (!dragRef.current) return;
    event.currentTarget.releasePointerCapture?.(dragRef.current.pointerId);
    dragRef.current = null;
    setDragTime(null);
    setHoverIndex(null);
    commitShift(timeFromEvent(event));
  };
  const handlePointerCancel = () => {
    dragRef.current = null;
    setDragTime(null);
  };
  const handleKeyDown = (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    onInteract?.();
    const current = windowInfo?.start || 0;
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? maxShift
          : current + (event.key === 'ArrowRight' ? slice : -slice);
    commitShift(next);
  };
  const hovered = hoverIndex >= 0 ? samples[hoverIndex] : null;
  const readout = hovered
    ? {
        time: hovered.startMs,
        bytes: hovered.bytes,
        packets: hovered.packets,
        connections: hovered.connections,
        parts: timelineSampleParts(hovered),
      }
    : null;
  const flagMarkers = markers.filter((marker) => marker.kind === 'flag').length;
  const indicatorMarkers = markers.filter((marker) => marker.kind === 'indicator').length;

  return (
    <Card padding="sm" className="min-w-0 rounded-md border-neutral-600 bg-neutral-900">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-sm font-mono text-neutral-300">{t('admin.contests.trafficGraph.timeline.title')}</div>
          <div className="mt-0.5 text-xs text-neutral-500">{t('admin.contests.trafficGraph.timeline.hint')}</div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 text-xs font-mono text-neutral-400">
          {markers.length > 0 ? (
            <span className="inline-flex items-center gap-2">
              {flagMarkers > 0 ? (
                <span className="inline-flex items-center gap-1">
                  <span aria-hidden="true" className="h-2 w-2 rotate-45 bg-geek-400" />
                  {t('admin.contests.trafficGraph.timeline.markers.flag', { count: flagMarkers })}
                </span>
              ) : null}
              {indicatorMarkers > 0 ? (
                <span className="inline-flex items-center gap-1">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-amber-400" />
                  {t('admin.contests.trafficGraph.timeline.markers.indicator', { count: indicatorMarkers })}
                </span>
              ) : null}
            </span>
          ) : null}
          <span className="text-geek-400">
            {t('admin.contests.trafficGraph.hero.windowAt', {
              start: formatDurationMs(previewStart),
              end: formatDurationMs(previewStart + windowWidth),
            })}
          </span>
        </div>
      </div>

      {samples.length > 0 ? (
        <>
          <div
            ref={plotRef}
            role="slider"
            tabIndex={0}
            aria-label={t('admin.contests.trafficGraph.timeline.title')}
            aria-valuemin={0}
            aria-valuemax={Math.max(0, Math.round(maxShift))}
            aria-valuenow={Math.round(previewStart)}
            aria-valuetext={formatDurationMs(previewStart)}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onPointerLeave={() => {
              if (!dragRef.current) setHoverIndex(null);
            }}
            onKeyDown={handleKeyDown}
            className={`relative mt-3 h-40 select-none touch-none rounded-md border border-neutral-700/80 bg-black/30 px-1.5 pb-2 pt-3 outline-none transition-opacity focus-visible:border-geek-400 ${isFetching ? 'opacity-70' : ''}`}
          >
            <div className="pointer-events-none absolute inset-x-1.5 bottom-2 top-3 flex items-end gap-1 border-b border-neutral-700">
              {samples.map((sample, index) => {
                const parts = timelineSampleParts(sample);
                const heightRatio = clamp((sample.bytes || 0) / peakBytes, 0, 1);
                const active = index === hoverIndex;
                return (
                  <div key={sample.startMs} className="flex h-full min-w-0 flex-1 items-end">
                    <div
                      className={`flex w-full flex-col-reverse gap-[1px] transition-opacity ${active ? 'opacity-100' : 'opacity-85'}`}
                      style={{ height: `${heightRatio * 100}%` }}
                    >
                      {parts.map((part, partIndex) => (
                        <div
                          key={part.direction}
                          className={`w-full ${partIndex === parts.length - 1 ? 'rounded-t-[2px]' : ''}`}
                          style={{
                            flexGrow: part.value,
                            flexBasis: 0,
                            minHeight: 1,
                            backgroundColor: directionColor(part.direction),
                          }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <div
              className="pointer-events-none absolute bottom-2 top-3 rounded-sm border border-geek-400 bg-geek-400/10"
              style={{
                left: `${clamp((previewStart / domain) * 100, 0, 100)}%`,
                width: `max(3px, ${clamp((windowWidth / domain) * 100, 0, 100)}%)`,
              }}
            />
            {markers.map((marker, index) => (
              <button
                key={`${marker.kind}-${marker.offset}-${index}`}
                type="button"
                title={`${marker.label} · ${formatDurationMs(Math.round(marker.offset))}`}
                aria-label={marker.label}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  onInteract?.();
                  commitShift(marker.offset);
                }}
                className="absolute top-1 z-10 flex h-5 w-3 -translate-x-1/2 items-start justify-center"
                style={{ left: `${clamp((marker.offset / domain) * 100, 0, 100)}%` }}
              >
                <span
                  aria-hidden="true"
                  className={`block h-2 w-2 ${marker.kind === 'flag' ? 'rotate-45 bg-geek-400' : 'rounded-full bg-amber-400'}`}
                />
              </button>
            ))}
            <div
              className="pointer-events-none absolute bottom-2 top-3 w-px -translate-x-1/2 bg-neutral-100/80"
              style={{ left: `${clamp(((previewStart + windowWidth) / domain) * 100, 0, 100)}%` }}
            />
            {readout ? (
              <div
                className="pointer-events-none absolute top-1 z-20 w-48 max-w-[70%] rounded-md border border-neutral-600 bg-neutral-900/95 p-2 text-[11px] text-neutral-300 shadow-lg"
                style={{ left: `${clamp((readout.time / domain) * 100, 14, 86)}%`, transform: 'translateX(-50%)' }}
              >
                <div className="flex items-baseline justify-between gap-2 font-mono">
                  <span className="text-neutral-100">{formatDurationMs(Math.round(readout.time))}</span>
                  <span className="text-neutral-100">{formatBytes(readout.bytes, 1)}</span>
                </div>
                <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-neutral-400">
                  <span>{t('admin.contests.trafficGraph.timeline.packets', { count: readout.packets })}</span>
                  <span>{t('admin.contests.trafficGraph.rankings.connections', { count: readout.connections })}</span>
                </div>
                <div className="mt-1 grid gap-0.5">
                  {TRAFFIC_DIRECTION_ORDER.map((direction) => {
                    const part = readout.parts.find((item) => item.direction === direction);
                    if (!part) return null;
                    return (
                      <div key={direction} className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5">
                          <span
                            aria-hidden="true"
                            className="inline-block h-[2px] w-3 rounded-full"
                            style={{ backgroundColor: directionColor(direction) }}
                          />
                          {t(`admin.contests.trafficGraph.direction.${direction}`)}
                        </span>
                        <span className="font-mono tabular-nums">{formatBytes(part.value, 1)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-neutral-500">
            <span>{formatDurationMs(0)}</span>
            <span>{t('admin.contests.trafficGraph.timeline.peak', { value: formatBytes(peakBytes, 1) })}</span>
            <span>{formatDurationMs(totalDuration)}</span>
          </div>
        </>
      ) : (
        <div className="mt-3 flex h-28 items-center justify-center rounded-md border border-neutral-700/80 bg-black/20 text-xs text-neutral-500">
          {t('admin.contests.trafficGraph.timeline.empty')}
        </div>
      )}
      {controls ? <div className="mt-3 border-t border-neutral-700/80 pt-3">{controls}</div> : null}
    </Card>
  );
}
