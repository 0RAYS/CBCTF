import { useEffect, useState } from 'react';
import {
  clamp,
  DEFAULT_SLICE_MS,
  PLAYBACK_SPEEDS,
  sanitizeSlice,
} from '@/components/features/Admin/traffic/trafficPresentation.js';

const PLAYBACK_INTERVAL_MS = 900;

export default function useTrafficPlayback({ isOpen, containerId, scopeKey, topology, isFetching }) {
  const [shift, setShift] = useState(0);
  const [slice, setSlice] = useState(DEFAULT_SLICE_MS);
  const [sliceInput, setSliceInput] = useState(String(DEFAULT_SLICE_MS));
  const [speed, setSpeedState] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const windowInfo = topology?.window || {
    start: 0,
    end: 0,
    duration: slice,
    total: 0,
  };
  const totalDuration = Math.max(windowInfo.total || 0, topology?.total_duration || 0);
  const maxShift = Math.max(0, (Math.ceil(totalDuration / Math.max(slice, 1)) - 1) * slice);
  const playbackFrames = Math.max(1, Math.floor(maxShift / Math.max(slice, 1)) + 1);
  const playbackIndex = Math.min(playbackFrames, Math.floor(Math.max(shift, 0) / Math.max(slice, 1)) + 1);
  const ended = maxShift <= 0 || shift >= maxShift;

  // The playback position belongs to the scope it was made for, so a new scope starts over before the render is committed.
  const playbackScope = `${isOpen}:${scopeKey}`;
  const [seenScope, setSeenScope] = useState(playbackScope);
  if (seenScope !== playbackScope) {
    setSeenScope(playbackScope);
    setIsPlaying(false);
    if (isOpen) {
      setShift(0);
      setSlice(DEFAULT_SLICE_MS);
      setSliceInput(String(DEFAULT_SLICE_MS));
      setSpeedState(1);
    }
  }
  // A shorter capture pulls the position back to the last reachable frame.
  const [seenWindow, setSeenWindow] = useState({ topology, maxShift });
  if (seenWindow.topology !== topology || seenWindow.maxShift !== maxShift) {
    setSeenWindow({ topology, maxShift });
    if (topology) setShift((current) => Math.min(current, maxShift));
  }
  // The typed duration belongs to the duration it was typed for.
  const [seenSlice, setSeenSlice] = useState(slice);
  if (seenSlice !== slice) {
    setSeenSlice(slice);
    setSliceInput(String(slice));
  }
  // Playback stops itself once the last frame is reached.
  const [seenPlaying, setSeenPlaying] = useState({ isPlaying, ended });
  if (seenPlaying.isPlaying !== isPlaying || seenPlaying.ended !== ended) {
    setSeenPlaying({ isPlaying, ended });
    if (isPlaying && isOpen && containerId && ended) setIsPlaying(false);
  }

  useEffect(() => {
    if (!isPlaying || !isOpen || !containerId || ended || isFetching) return;
    const delay = Math.max(120, Math.round(PLAYBACK_INTERVAL_MS / Math.max(speed, 0.25)));
    const timer = window.setTimeout(() => {
      setShift((current) => Math.min(current + slice, maxShift));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [containerId, ended, isFetching, isOpen, isPlaying, maxShift, shift, slice, speed]);

  const stepPlayback = (direction) => {
    setIsPlaying(false);
    setShift((current) => clamp(current + direction * slice, 0, maxShift));
  };
  const handleSliceInputChange = (event) => setSliceInput(event.target.value);
  const applySlice = (value) => {
    const nextSlice = sanitizeSlice(value);
    setSlice(nextSlice);
    setSliceInput(String(nextSlice));
    setIsPlaying(false);
  };
  const commitSliceInput = () => applySlice(sliceInput);
  const setSpeed = (value) => {
    const nextSpeed = Number(value);
    if (PLAYBACK_SPEEDS.includes(nextSpeed)) setSpeedState(nextSpeed);
  };
  const togglePlayback = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (shift >= maxShift && maxShift > 0) setShift(0);
    setIsPlaying(true);
  };

  return {
    shift,
    setShift,
    slice,
    sliceInput,
    isPlaying,
    setIsPlaying,
    speed,
    setSpeed,
    windowInfo,
    totalDuration,
    availableSlices: topology?.available_slices || [],
    maxShift,
    playbackFrames,
    playbackIndex,
    canStepBackward: shift > 0,
    canStepForward: shift < maxShift,
    stepPlayback,
    applySlice,
    handleSliceInputChange,
    commitSliceInput,
    togglePlayback,
  };
}
