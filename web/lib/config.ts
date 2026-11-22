export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? (process.env.NODE_ENV === "production" ? "/api" : "http://localhost:8787");
export const REGISTRY = process.env.NEXT_PUBLIC_REGISTRY ?? "(not deployed yet)";
export const BOT = "legitnamebot";
export const PANIC_AMOUNT = "0.000666";
export const CLEAR_AMOUNT = "0.000222";
export const GITHUB_URL = "https://github.com/"; // TODO: set when the repo is public
