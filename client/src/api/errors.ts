import axios from "axios";

export function apiErrorDetails(error: unknown): { message: string; familyName?: string } {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (data && typeof data === "object") {
      const raw = "message" in data ? data.message : undefined;
      const message = typeof raw === "string" ? raw : Array.isArray(raw) && raw.every((item) => typeof item === "string") ? raw.join(", ") : "error.generic";
      const familyName = "familyName" in data && typeof data.familyName === "string" ? data.familyName : undefined;
      return { message, familyName };
    }
  }
  return { message: "error.generic" };
}

export function apiErrorMessage(error: unknown): string {
  return apiErrorDetails(error).message;
}
