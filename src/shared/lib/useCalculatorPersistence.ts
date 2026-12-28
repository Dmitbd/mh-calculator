import { useRef, useState } from "react";

const STORAGE_ERROR_MESSAGE =
  "Не удалось сохранить изменения. Калькулятор продолжает работать.";

/** Serialize writes per mounted calculator. The feature owns keys and payloads. */
export function useCalculatorPersistence() {
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [storageError, setStorageError] = useState<string | null>(null);

  const persist = async (write: () => Promise<unknown>) => {
    const current = queue.current.then(write);
    // Keep the queue usable after rejection, but report this write's own result.
    queue.current = current.catch(() => undefined);
    try {
      await current;
      setStorageError(null);
    } catch {
      setStorageError(STORAGE_ERROR_MESSAGE);
    }
  };

  return { persist, storageError };
}
