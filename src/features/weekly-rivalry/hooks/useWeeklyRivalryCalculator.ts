import { useEffect, useMemo, useRef, useState } from "react";

import { useCalculatorPersistence } from "@/shared/lib/useCalculatorPersistence";

import type { WeeklyRivalryEventConfig } from "@/features/game-data/weekly-rivalry";

import { calculateWeeklyRivalryEventProgress } from "../model/calculateWeeklyRivalryEventProgress";
import { normalizeWeeklyRivalryInput } from "../model/normalizeWeeklyRivalryInput";
import type { NormalizedWeeklyRivalryInput } from "../model/types";
import {
  createEmptyWeeklyRivalryInput,
  loadWeeklyRivalryCalculator,
  resetWeeklyRivalryCalculator,
  saveWeeklyRivalryCalculator,
} from "../storage/weeklyRivalryStorage";

type InputUpdater = (
  current: NormalizedWeeklyRivalryInput,
) => unknown;

export function useWeeklyRivalryCalculator(config: WeeklyRivalryEventConfig) {
  const [input, setInput] = useState(createEmptyWeeklyRivalryInput);
  const inputRef = useRef(input);
  const [isLoaded, setIsLoaded] = useState(false);
  const { persist, storageError } = useCalculatorPersistence();

  useEffect(() => {
    let isMounted = true;

    void (async () => {
      const record = await loadWeeklyRivalryCalculator(config.id);
      if (!isMounted) {
        return;
      }

      const loadedInput = normalizeWeeklyRivalryInput(record);
      inputRef.current = loadedInput;
      setInput(loadedInput);
      setIsLoaded(true);
    })();

    return () => {
      isMounted = false;
    };
  }, [config.id]);

  const updateInput = async (updater: InputUpdater) => {
    const nextInput = normalizeWeeklyRivalryInput(updater(inputRef.current));
    inputRef.current = nextInput;
    setInput(nextInput);
    await persist(() => saveWeeklyRivalryCalculator(config.id, nextInput));
  };

  const setOwnedSpendResource = async (ownedSpendResource: unknown) => {
    await updateInput((current) => ({ ...current, ownedSpendResource }));
  };

  const setOwnedWeeklyEventChests = async (
    ownedWeeklyEventChests: unknown,
  ) => {
    await updateInput((current) => ({
      ...current,
      ownedWeeklyEventChests,
    }));
  };

  const setIncludeRivalryCashback = async (
    includeRivalryCashback: boolean,
  ) => {
    await updateInput((current) => ({
      ...current,
      includeRivalryCashback,
    }));
  };

  const setIncludeWeeklyEventChestCashback = async (
    includeWeeklyEventChestCashback: boolean,
  ) => {
    await updateInput((current) => ({
      ...current,
      includeWeeklyEventChestCashback,
    }));
  };

  const setIncludeQuestCashback = async (includeQuestCashback: boolean) => {
    await updateInput((current) => ({
      ...current,
      includeQuestCashback,
    }));
  };

  const setIncludeSharedCashback = async (
    includeSharedCashback: boolean,
  ) => {
    await updateInput((current) => ({
      ...current,
      includeSharedCashback,
    }));
  };

  const reset = async () => {
    const nextInput = createEmptyWeeklyRivalryInput();
    inputRef.current = nextInput;
    setInput(nextInput);
    await persist(() => resetWeeklyRivalryCalculator(config.id));
  };

  const { rivalryProgress, questProgress } = useMemo(
    () => calculateWeeklyRivalryEventProgress(input, config),
    [config, input],
  );

  return {
    input,
    rivalryProgress,
    questProgress,
    isLoaded,
    storageError,
    setOwnedSpendResource,
    setOwnedWeeklyEventChests,
    setIncludeRivalryCashback,
    setIncludeWeeklyEventChestCashback,
    setIncludeQuestCashback,
    setIncludeSharedCashback,
    reset,
  };
}
