/**
 * Run an async mapper over an array with bounded concurrency.
 * Results preserve input order; rejections propagate to the caller.
 * @param items - Items to process
 * @param limit - Maximum number of concurrent calls (clamped to >= 1)
 * @param fn - Async mapper, receives the item and its index
 */
export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const effectiveLimit = Math.max(1, Math.floor(limit));
  const results: R[] = new Array<R>(items.length);
  let nextIndex = 0;

  const worker = async () => {
    while (true) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= items.length) return;
      results[index] = await fn(items[index], index);
    }
  };

  const workers = Array.from(
    { length: Math.min(effectiveLimit, items.length) },
    () => worker(),
  );
  await Promise.all(workers);

  return results;
}
