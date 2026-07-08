import { CauseEffectItem } from "@/lib/types";

export async function fetchJson<T>(input: RequestInfo | URL, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const fallback = `Request failed with status ${response.status}`;

    try {
      const body = (await response.json()) as { error?: string };
      throw new Error(body.error ?? fallback);
    } catch {
      throw new Error(fallback);
    }
  }

  return (await response.json()) as T;
}

export async function upsertResponses(studentId: string, items: CauseEffectItem[]) {
  await fetchJson(`/api/students/${studentId}/responses`, {
    method: "PUT",
    body: JSON.stringify({ items }),
  });
}
