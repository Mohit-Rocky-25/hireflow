// ============================================================
// HireFlow — display names for the free AI services the server may use.
// Browser-safe (no server code): the server reports which provider answered, and the UI names it,
// so the person always knows where their (redacted) text went.
// ============================================================

const LABELS: Record<string, string> = {
  gemini: 'Google Gemini',
  groq: 'Groq',
  cerebras: 'Cerebras',
  mistral: 'Mistral',
  openrouter: 'OpenRouter',
};

/** "Google Gemini", "Groq", ... ; an owner-added provider shows its own id. Defaults to Gemini for older servers. */
export function aiProviderLabel(provider: string | null | undefined): string {
  const id = String(provider || 'gemini').toLowerCase();
  return LABELS[id] ?? id.replace(/[^a-z0-9 _-]/g, '').slice(0, 30);
}

/** "Groq (openai/gpt-oss-120b)" for one-line attributions. */
export function aiReadingSource(provider: string | null | undefined, model: string | null | undefined): string {
  const label = aiProviderLabel(provider);
  return model ? `${label} (${model})` : label;
}

