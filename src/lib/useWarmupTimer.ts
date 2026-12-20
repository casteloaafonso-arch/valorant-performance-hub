import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { PlayerProfile, WarmupPreset } from '@/types';
import { advanceTimer } from './timer';
import { audioEngine } from '@/lib/audio';
import { formatClock } from '@/lib/utils';

interface UseWarmupTimerOptions {
  warmups: WarmupPreset[];
  profile: PlayerProfile;
  onCompletePreset: (preset: WarmupPreset, elapsedMinutes: number) => void;
}

export function useWarmupTimer({ warmups, profile, onCompletePreset }: UseWarmupTimerOptions) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(warmups[2]?.id || warmups[0]?.id || 'warmup_tournament');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingSec, setRemainingSec] = useState<number>(() => {
    const preset = warmups.find((w) => w.id === (warmups[2]?.id || warmups[0]?.id));
    return preset?.exercises[0]?.durationSec ?? 120;
  });
  const [isRunning, setIsRunning] = useState(false);
  const [completedAll, setCompletedAll] = useState(false);
  const [elapsedTotalSec, setElapsedTotalSec] = useState(0);

  const preset = warmups.find((w) => w.id === selectedPresetId) || warmups[0];
  const currentExercise = preset?.exercises[currentIndex] || preset?.exercises[0];
  const totalPresetSec = (preset?.exercises || []).reduce((acc, ex) => acc + ex.durationSec, 0);

  const stateRef = useRef({ currentIndex, remainingSec, preset, profile, elapsedTotalSec, onCompletePreset });
  stateRef.current = { currentIndex, remainingSec, preset, profile, elapsedTotalSec, onCompletePreset };

  const selectPreset = useCallback((id: string) => {
    const target = warmups.find((w) => w.id === id);
    if (!target) return;
    setIsRunning(false);
    setCompletedAll(false);
    setSelectedPresetId(id);
    setCurrentIndex(0);
    setElapsedTotalSec(0);
    setRemainingSec(target.exercises[0]?.durationSec ?? 60);
  }, [warmups]);

  // Keep remainingSec sane if user edits exercises while paused
  useEffect(() => {
    if (!preset) return;
    if (currentIndex >= preset.exercises.length) {
      setCurrentIndex(0);
      setRemainingSec(preset.exercises[0]?.durationSec ?? 60);
    }
  }, [preset, currentIndex]);

  useEffect(() => {
    if (!isRunning || !preset) return;
    let previousTick = Date.now();
    const interval = window.setInterval(() => {
      const delta = Math.floor((Date.now() - previousTick) / 1000);
      if (delta <= 0) return;
      previousTick += delta * 1000;
      const current = stateRef.current;
      const next = advanceTimer(current.preset.exercises.map(e => e.durationSec), current.currentIndex, current.remainingSec, delta);
      setElapsedTotalSec(e => e + next.consumed);
      setRemainingSec(next.remaining);
      if (next.done) {
        setIsRunning(false); setCompletedAll(true);
        if (current.profile.soundEnabled) audioEngine.playWarmupComplete(current.profile.soundVolume);
        current.onCompletePreset(current.preset, Math.max(1, Math.round((current.elapsedTotalSec + next.consumed) / 60)));
        toast.success('Warmup concluído e tempo real registado.');
      } else if (next.index !== current.currentIndex) {
        setCurrentIndex(next.index);
        if (current.profile.soundEnabled) audioEngine.playExerciseComplete(current.profile.soundVolume);
      } else if (current.profile.soundEnabled && current.profile.countdownBeeps && next.remaining > 0 && next.remaining <= 3) { audioEngine.playTick(current.profile.soundVolume); }
    }, 250);
    return () => window.clearInterval(interval);
  }, [isRunning, preset]);

  // Update browser tab title while active
  useEffect(() => {
    if (isRunning && currentExercise) {
      document.title = `[${formatClock(remainingSec)}] ${currentExercise.title} — VALHUB`;
    } else {
      document.title = 'VALORANT PERFORMANCE HUB';
    }
  }, [isRunning, remainingSec, currentExercise]);

  const toggleRun = useCallback(() => {
    audioEngine.unlock();
    if (completedAll && preset) {
      setCompletedAll(false);
      setCurrentIndex(0);
      setElapsedTotalSec(0);
      setRemainingSec(preset.exercises[0]?.durationSec ?? 60);
      setIsRunning(true);
      if (profile.soundEnabled) audioEngine.playStart(profile.soundVolume);
      return;
    }
    setIsRunning((prev) => {
      const next = !prev;
      if (profile.soundEnabled) {
        if (next) audioEngine.playStart(profile.soundVolume);
        else audioEngine.playPause(profile.soundVolume);
      }
      return next;
    });
  }, [completedAll, preset, profile.soundEnabled, profile.soundVolume]);

  const skipNext = useCallback(() => {
    if (!preset) return;
    audioEngine.unlock();
    const nextIdx = currentIndex + 1;
    if (nextIdx < preset.exercises.length) {
      if (profile.soundEnabled) audioEngine.playExerciseComplete(profile.soundVolume);
      setCurrentIndex(nextIdx);
      setRemainingSec(preset.exercises[nextIdx].durationSec);
      setCompletedAll(false);
    } else {
      setIsRunning(false);
      setCompletedAll(true);
      setRemainingSec(0);
      if (profile.soundEnabled) audioEngine.playWarmupComplete(profile.soundVolume);
      const mins = Math.round(elapsedTotalSec / 60);
      if (mins > 0) onCompletePreset(preset, mins);
      toast.success(`${preset.name} concluído e registado!`);
    }
  }, [preset, currentIndex, profile.soundEnabled, profile.soundVolume, totalPresetSec, onCompletePreset]);

  const skipPrev = useCallback(() => {
    if (!preset) return;
    const prevIdx = Math.max(0, currentIndex - 1);
    setCurrentIndex(prevIdx);
    setRemainingSec(preset.exercises[prevIdx]?.durationSec ?? 60);
    setCompletedAll(false);
  }, [preset, currentIndex]);

  const jumpTo = useCallback((index: number) => {
    if (!preset || !preset.exercises[index]) return;
    setCurrentIndex(index);
    setRemainingSec(preset.exercises[index].durationSec);
    setCompletedAll(false);
  }, [preset]);

  const reset = useCallback(() => {
    if (!preset) return;
    setIsRunning(false);
    setCompletedAll(false);
    setCurrentIndex(0);
    setElapsedTotalSec(0);
    setRemainingSec(preset.exercises[0]?.durationSec ?? 60);
  }, [preset]);

  const completedPriorSec = preset
    ? preset.exercises.slice(0, currentIndex).reduce((acc, ex) => acc + ex.durationSec, 0)
    : 0;
  const currentElapsedSec = currentExercise ? Math.max(0, currentExercise.durationSec - remainingSec) : 0;
  const globalElapsedSec = completedAll ? totalPresetSec : completedPriorSec + currentElapsedSec;
  const globalRemainingSec = Math.max(0, totalPresetSec - globalElapsedSec);

  const exerciseProgressPct = currentExercise
    ? Math.min(100, (currentElapsedSec / Math.max(1, currentExercise.durationSec)) * 100)
    : 0;
  const globalProgressPct = totalPresetSec
    ? Math.min(100, (globalElapsedSec / totalPresetSec) * 100)
    : 0;

  return {
    preset,
    selectedPresetId,
    selectPreset,
    currentIndex,
    currentExercise,
    nextExercise: preset?.exercises[currentIndex + 1] || null,
    remainingSec,
    totalPresetSec,
    globalRemainingSec,
    globalProgressPct,
    exerciseProgressPct,
    isRunning,
    completedAll,
    toggleRun,
    skipNext,
    skipPrev,
    jumpTo,
    reset,
    activeBadge: isRunning && currentExercise ? `${formatClock(remainingSec)} · ${currentExercise.title.slice(0, 18)}` : null,
  };
}
