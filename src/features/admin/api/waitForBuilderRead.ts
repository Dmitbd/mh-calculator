/**
 * Bound the initial read, never a save or a publication. The auth SDK and
 * import() may finish later, but their results cannot reopen the editor.
 */
export async function waitForBuilderRead<T>(
  read: Promise<T>,
  timeoutMs = 7_000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Время ожидания истекло.")), timeoutMs);
  });
  try {
    return await Promise.race([read, deadline]);
  } finally {
    clearTimeout(timer);
  }
}
