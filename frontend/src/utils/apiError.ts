import axios from "axios";
import type { ApiErrorResponse } from "../types/auth";

export function getApiErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  if (!axios.isAxiosError<ApiErrorResponse>(error)) {
    return error instanceof Error ? error.message : fallback;
  }

  const response = error.response;
  if (!response) {
    return "Could not reach CareConnect. Check your connection and try again.";
  }

  const fieldMessage = Object.values(response.data?.errors ?? {})
    .flat()
    .find((message) => typeof message === "string" && message.length > 0);

  return fieldMessage || response.data?.message || fallback;
}
