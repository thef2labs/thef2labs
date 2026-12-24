"use client";
export function Quantity({ value, change, max = 99 }: { value: number; change: (n: number) => void; max?: number }) {
  return <div className="quantity" role="group" aria-label="Quantity"><button type="button" aria-label="Decrease quantity" disabled={value <= 1} onClick={() => change(value - 1)}>−</button><output aria-live="polite">{value}</output><button type="button" aria-label="Increase quantity" disabled={value >= Math.min(99, max)} onClick={() => change(value + 1)}>+</button></div>;
}
