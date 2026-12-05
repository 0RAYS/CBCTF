import { useEffect, useState } from 'react';
import { clamp, DEFAULT_SLICE_MS, sanitizeSlice } from '@/components/features/Admin/traffic/trafficPresentation.js';

const PLAYBACK_INTERVAL_MS = 900;

export default function useTrafficPlayback({ isOpen, containerId, scopeKey, topology, isFetching }) {
  const [shift, setShift] = useState(0);
  const [slice, setSlice] = useState(DEFAULT_SLICE_MS);
  const [sliceInput, setSliceInput] = useState(String(DEFAULT_SLICE_MS));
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
    const timer = window.setTimeout(() => {
      setShift((current) => Math.min(current + slice, maxShift));
    }, PLAYBACK_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [containerId, ended, isFetching, isOpen, isPlaying, maxShift, shift, slice]);

  const stepPlayback = (direction) => {
    setIsPlaying(false);
    setShift((current) => clamp(current + direction * slice, 0, maxShift));
  };
  const handleSliceInputChange = (event) => setSliceInput(event.target.value);
  const commitSliceInput = () => {
    const nextSlice = sanitizeSlice(sliceInput);
    setSliceInput(String(nextSlice));
    setSlice(nextSlice);
    setIsPlaying(false);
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
    windowInfo,
    totalDuration,
    maxShift,
    playbackFrames,
    playbackIndex,
    canStepBackward: shift > 0,
    canStepForward: shift < maxShift,
    stepPlayback,
    handleSliceInputChange,
    commitSliceInput,
    togglePlayback,
  };
}
