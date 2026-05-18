export function createId(prefix: string) {
  const randomId = globalThis.crypto?.randomUUID?.() ?? fallbackId();
  return `${prefix}_${randomId}`;
}

function fallbackId() {
  const time = Date.now().toString(36);
  const random =
    globalThis.crypto?.getRandomValues !== undefined
      ? Array.from(globalThis.crypto.getRandomValues(new Uint32Array(2)), (value) => value.toString(36)).join("")
      : Math.random().toString(36).slice(2);

  return `${time}_${random}`;
}
