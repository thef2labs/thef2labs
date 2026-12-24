import { readEnvironment } from "./lib/environment";

// Validate before serving even statically prerendered pages.
export function register() {
  readEnvironment();
}
