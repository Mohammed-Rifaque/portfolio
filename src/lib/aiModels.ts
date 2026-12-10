import "server-only";
import { MODELS } from "@/lib/ai";

/**
 * Every model Rifaq.ai can use, read live from each provider (so names never go stale):
 * - Rifaq presets: Gemini with automatic fallback (always listed).
 * - Gemini: chat models your GEMINI_API_KEY can call.
 * - Groq: models on your GROQ_API_KEY (only when set).
 * - OpenRouter: models marked ":free" (only when OPENROUTER_API_KEY is set).
 * Cached for an hour per server instance.
 */

export type Provider = "rifaq" | "gemini" | "groq" | "openrouter";
export type ModelOption = { key: string; label: string; provider: Provider; hint?: string; vision: boolean; web: boolean };

export const PROVIDER_LABEL: Record<Provider, string> = {
  rifaq: "Rifaq.ai",
  gemini: "Google Gemini",
  groq: "Groq (fast open models)",
  openrouter: "OpenRouter (free models)",
};

let cache: { at: number; list: ModelOption[] } | null = null;
const TTL = 60 * 60 * 1000;

const presets = (): ModelOption[] =>
  Object.entries(MODELS).map(([k, m]) => ({ key: `rifaq:${k}`, label: m.label, provider: "rifaq", hint: m.hint, vision: true, web: true }));

async function json(url: string, headers: Record<string, string> = {}) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(6000), cache: "no-store" });
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  return r.json();
}

async function gemini(): Promise<ModelOption[]> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return [];
  const j = await json("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { "x-goog-api-key": key });
  const skip = /embed|tts|transcribe|custom-?tools|image|imagen|veo|live|audio|native|robotics|computer-use|aqa|learnlm|lyria|nano-banana/i;
  return (j.models ?? [])
    .filter((m: { name: string; supportedGenerationMethods?: string[] }) =>
      m.supportedGenerationMethods?.includes("generateContent") && /^models\/(gemini|gemma)/.test(m.name) && !skip.test(m.name))
    .map((m: { name: string; displayName?: string; description?: string }) => {
      const id = m.name.replace(/^models\//, "");
      const gemma = id.startsWith("gemma");
      return { key: `gemini:${id}`, label: m.displayName || id, provider: "gemini" as const, hint: id, vision: !gemma, web: !gemma };
    })
    .sort((a: ModelOption, b: ModelOption) => Number(/latest/.test(b.key)) - Number(/latest/.test(a.key)) || a.label.localeCompare(b.label));
}

async function groq(): Promise<ModelOption[]> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return [];
  const j = await json("https://api.groq.com/openai/v1/models", { authorization: `Bearer ${key}` });
  return (j.data ?? [])
    .filter((m: { id: string; active?: boolean }) => m.active !== false && !/whisper|tts|guard|playai|orpheus|prompt-guard|distil/i.test(m.id))
    .map((m: { id: string }) => ({ key: `groq:${m.id}`, label: m.id, provider: "groq" as const, hint: "Groq", vision: false, web: false }))
    .sort((a: ModelOption, b: ModelOption) => a.label.localeCompare(b.label));
}

async function openrouter(): Promise<ModelOption[]> {
  if (!process.env.OPENROUTER_API_KEY) return [];
  const j = await json("https://openrouter.ai/api/v1/models");
  return (j.data ?? [])
    .filter((m: { id: string; architecture?: { output_modalities?: string[] } }) =>
      m.id.endsWith(":free") && (m.architecture?.output_modalities ?? ["text"]).includes("text"))
    .map((m: { id: string; name?: string }) => ({
      key: `openrouter:${m.id}`,
      label: (m.name || m.id).replace(/\s*\(free\)\s*$/i, ""),
      provider: "openrouter" as const,
      hint: m.id,
      vision: false,
      web: false,
    }))
    .sort((a: ModelOption, b: ModelOption) => a.label.localeCompare(b.label));
}

export async function listModels(): Promise<ModelOption[]> {
  if (cache && Date.now() - cache.at < TTL) return cache.list;
  const results = await Promise.allSettled([gemini(), groq(), openrouter()]);
  for (const r of results) if (r.status === "rejected") console.error("[ai] model list", String(r.reason));
  const list = [...presets(), ...results.flatMap((r) => (r.status === "fulfilled" ? r.value : []))];
  // Keep a failed provider from sticking for an hour: retry sooner when anything failed.
  cache = { at: results.some((r) => r.status === "rejected") ? Date.now() - TTL + 5 * 60 * 1000 : Date.now(), list };
  return list;
}

export async function findModel(key: unknown): Promise<ModelOption | null> {
  if (typeof key !== "string") return null;
  return (await listModels()).find((m) => m.key === key) ?? null;
}
