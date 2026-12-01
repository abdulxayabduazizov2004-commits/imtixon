import { api } from "./api";
import { useAsync } from "./useAsync";
import type { Lawyer, Service } from "./types";

// Sahifalar orasida qayta so'rov yubormaslik uchun oddiy kesh (60 soniya)
const cache = new Map<string, { at: number; data: unknown }>();
const TTL = 60_000;

async function cached<T>(path: string, signal: AbortSignal): Promise<T> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < TTL) return hit.data as T;
  const data = await api.get<T>(path, signal);
  cache.set(path, { at: Date.now(), data });
  return data;
}

export function useServices() {
  return useAsync((s) => cached<{ items: Service[] }>("/services", s).then((r) => r.items), []);
}

export function useLawyers() {
  return useAsync((s) => cached<{ items: Lawyer[] }>("/lawyers", s).then((r) => r.items), []);
}
