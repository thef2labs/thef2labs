"use client";
import { useRef } from "react";

export function useSubmissionKey() {
  const previous = useRef<{ body: string; id: string } | null>(null);
  return (payload: object) => {
    const body = JSON.stringify(payload);
    if (!previous.current || previous.current.body !== body) previous.current = { body, id: crypto.randomUUID() };
    return previous.current.id;
  };
}
