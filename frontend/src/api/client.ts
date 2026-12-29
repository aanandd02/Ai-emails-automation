import type {
  ContactsResponse,
  PreviewEmailResponse,
  ProfileResponse,
  RunnerState,
  SyncBouncesResponse,
  TrackMode,
  VerifyPendingResponse,
} from "../types";

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(path), {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      (data as { error?: string; reason?: string; message?: string })?.error ||
      (data as { reason?: string })?.reason ||
      (data as { message?: string })?.message ||
      `Request failed (${response.status})`;
    throw new Error(message);
  }

  return data as T;
}

export function fetchStatus(): Promise<RunnerState> {
  return requestJson<RunnerState>("/api/status");
}

export function startAutomation(
  limit?: number,
  track: TrackMode = "auto",
): Promise<{ started: boolean; reason?: string }> {
  return requestJson("/api/start", {
    method: "POST",
    body: JSON.stringify({
      ...(limit ? { limit } : {}),
      track,
    }),
  });
}

export function stopAutomation(): Promise<{ stopped: boolean; reason?: string }> {
  return requestJson("/api/stop", { method: "POST" });
}

export function fetchContacts(): Promise<ContactsResponse> {
  return requestJson<ContactsResponse>("/api/contacts");
}

export function updateContactStatus(
  rowNumber: number,
  status: "" | "Sent" | "Failed" | "Invalid" | "Bounced",
): Promise<{ updated: boolean; rowNumber: number; status: string; note?: string }> {
  return requestJson(`/api/contacts/${rowNumber}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function verifyPendingContacts(
  skipSmtp = false,
): Promise<VerifyPendingResponse> {
  return requestJson<VerifyPendingResponse>("/api/contacts/verify-pending", {
    method: "POST",
    body: JSON.stringify({ skipSmtp }),
  });
}

export function syncBounces(daysBack = 30): Promise<SyncBouncesResponse> {
  return requestJson<SyncBouncesResponse>("/api/contacts/sync-bounces", {
    method: "POST",
    body: JSON.stringify({ daysBack }),
  });
}

export function previewEmail(payload: {
  name: string;
  company: string;
  email: string;
  role?: string;
  track?: TrackMode;
}): Promise<PreviewEmailResponse> {
  return requestJson<PreviewEmailResponse>("/api/preview-email", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchProfile(): Promise<ProfileResponse> {
  return requestJson<ProfileResponse>("/api/profile");
}
