export const authFetch: typeof fetch = (input, init) => {
  const timeout = AbortSignal.timeout(5000);
  const original = init?.signal ?? (input instanceof Request ? input.signal : undefined);
  // Do not rely on AbortSignal.any, which older iPhone Safari versions lack.
  if (!original) return fetch(input, { ...init, signal: timeout });
  const controller = new AbortController();
  const cancel = () => controller.abort(original.aborted ? original.reason : timeout.reason);
  if (original.aborted) cancel();
  else original.addEventListener("abort", cancel, { once: true });
  timeout.addEventListener("abort", cancel, { once: true });
  return fetch(input, { ...init, signal: controller.signal }).finally(() => {
    original.removeEventListener("abort", cancel);
    timeout.removeEventListener("abort", cancel);
  });
};
