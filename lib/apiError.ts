import { isAxiosError } from "axios";

// Returns the message the API sent back ({ message: "..." }), or the fallback
// when there is none (network down, unexpected error). Lets screens show the
// real reason, e.g. "Email is not set up on this server".
export const getApiErrorMessage = (err: unknown, fallback: string): string => {
  if (isAxiosError<{ message?: string }>(err)) {
    return err.response?.data?.message || fallback;
  }
  return fallback;
};
