import { apiClient } from "@/lib/api/client";
import type { HealthStatus } from "@/types/api";

export function getHealth(signal?: AbortSignal): Promise<HealthStatus> {
  return apiClient.get<HealthStatus>("/health", { signal });
}
