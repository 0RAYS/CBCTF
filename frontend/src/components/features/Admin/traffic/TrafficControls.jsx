import { IconPlayerPause, IconPlayerPlay, IconPlayerTrackNext, IconPlayerTrackPrev } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { Button, Input } from '@/components/common';
import {
  formatDurationMs,
  INPUT_STEP_MS,
  MIN_SLICE_MS,
  PLAYBACK_SPEEDS,
  trafficSlicePresets,
} from '@/components/features/Admin/traffic/trafficPresentation.js';

export default function TrafficControls({ playback, isFetching }) {
  const { t } = useTranslation();
  const {
    shift,
    setShift,
    slice,
    sliceInput,
    speed,
    setSpeed,
    applySlice,
    setIsPlaying,
    handleSliceInputChange,
    commitSliceInput,
    isPlaying,
    playbackIndex,
    playbackFrames,
    stepPlayback,
    canStepBackward,
    canStepForward,
    togglePlayback,
    totalDuration,
    availableSlices,
  } = playback;
  const presets = trafficSlicePresets(totalDuration, availableSlices, slice);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          className="!h-8 !px-2 !text-xs !text-neutral-400 hover:!text-neutral-100"
          onClick={() => {
            setIsPlaying(false);
            setShift(0);
          }}
          disabled={shift <= 0}
          title={t('admin.contests.trafficGraph.controls.jumpStart')}
        >
          {t('admin.contests.trafficGraph.controls.jumpStart')}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="!h-8 !w-8 !text-neutral-300 hover:!text-neutral-100"
          onClick={() => stepPlayback(-1)}
          disabled={!canStepBackward || isFetching}
          title={t('common.previous')}
        >
          <IconPlayerTrackPrev size={16} className="opacity-60" />
        </Button>
        <Button
          variant={isPlaying ? 'outline' : 'primary'}
          size="sm"
          className="!h-8 !px-3"
          onClick={togglePlayback}
          disabled={totalDuration <= 0 || isFetching}
          icon={isPlaying ? <IconPlayerPause size={14} /> : <IconPlayerPlay size={14} />}
        >
          {isPlaying
            ? t('admin.contests.trafficGraph.controls.pauseReplay')
            : t('admin.contests.trafficGraph.controls.playReplay')}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="!h-8 !w-8 !text-neutral-300 hover:!text-neutral-100"
          onClick={() => stepPlayback(1)}
          disabled={!canStepForward || isFetching}
          title={t('common.next')}
        >
          <IconPlayerTrackNext size={16} className="opacity-60" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="!h-8 !px-2 !text-xs !text-neutral-400 hover:!text-neutral-100"
          onClick={() => {
            setIsPlaying(false);
            setShift(playback.maxShift);
          }}
          disabled={shift >= playback.maxShift}
          title={t('admin.contests.trafficGraph.controls.jumpEnd')}
        >
          {t('admin.contests.trafficGraph.controls.jumpEnd')}
        </Button>
        <span className="font-mono text-xs text-neutral-400">
          {t('admin.contests.trafficGraph.footer.playing', {
            current: playbackIndex,
            total: playbackFrames,
          })}
        </span>
        <div
          className="ml-auto flex items-center gap-1"
          role="group"
          aria-label={t('admin.contests.trafficGraph.controls.speed')}
        >
          <span className="mr-1 text-xs text-neutral-500">{t('admin.contests.trafficGraph.controls.speed')}</span>
          {PLAYBACK_SPEEDS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={speed === value}
              onClick={() => setSpeed(value)}
              className={`rounded border px-2 py-0.5 text-xs font-mono transition-colors ${
                speed === value
                  ? 'border-geek-400/60 bg-geek-400/20 text-geek-300'
                  : 'border-neutral-600 bg-black/20 text-neutral-400 hover:border-neutral-500 hover:text-neutral-200'
              }`}
            >
              {value}x
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-neutral-700/70 pt-2">
        <span className="text-xs text-neutral-400">{t('admin.contests.trafficGraph.controls.timeSlice')}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((value) => {
            const label =
              totalDuration > 0 && value === totalDuration
                ? t('admin.contests.trafficGraph.controls.fullCapture')
                : formatDurationMs(value);
            return (
              <button
                key={value}
                type="button"
                aria-pressed={slice === value}
                onClick={() => applySlice(value)}
                className={`rounded border px-2 py-0.5 text-xs font-mono transition-colors ${
                  slice === value
                    ? 'border-geek-400/60 bg-geek-400/20 text-geek-300'
                    : 'border-neutral-600 bg-black/20 text-neutral-400 hover:border-neutral-500 hover:text-neutral-200'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <label className="sr-only" htmlFor="traffic-graph-slice-ms">
            {t('admin.contests.trafficGraph.controls.customSlice')}
          </label>
          <div className="w-[104px]">
            <Input
              id="traffic-graph-slice-ms"
              type="number"
              min={MIN_SLICE_MS}
              step={INPUT_STEP_MS}
              value={sliceInput}
              title={t('admin.contests.trafficGraph.controls.customSlice')}
              onChange={handleSliceInputChange}
              onBlur={commitSliceInput}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
              className="!h-8 !border-neutral-600 !bg-black/20 !px-3 text-xs font-mono"
            />
          </div>
          <span className="text-xs font-mono text-neutral-500">
            {t('admin.contests.trafficGraph.controls.milliseconds')}
          </span>
        </div>
      </div>
    </div>
  );
}
