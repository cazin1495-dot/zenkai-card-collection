export function createSingleFlight<T>() {
  const pending = new Map<string, Promise<T>>();

  function run(key: string, request: () => Promise<T>): Promise<T> {
    const existing = pending.get(key);
    if (existing) return existing;

    const flight = Promise.resolve().then(request).finally(() => {
      if (pending.get(key) === flight) pending.delete(key);
    });

    pending.set(key, flight);
    return flight;
  }

  return Object.assign(run, {
    invalidate(key: string) {
      pending.delete(key);
    },
    clear() {
      pending.clear();
    },
  });
}


export function createInitialFlight<T>() {
  const run = createSingleFlight<T>();
  return (key: string, initial: boolean, request: () => Promise<T>) => {
    if (initial) return run(key, request);
    run.invalidate(key);
    return request();
  };
}
