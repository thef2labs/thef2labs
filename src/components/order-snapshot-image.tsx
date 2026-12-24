"use client";
import Image from "next/image";
import { useState } from "react";

export function OrderSnapshotImage({ src, alt, width, height }: { src: string; alt: string; width: number; height: number }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  return <Image src={failedSource === src ? "/images/unavailable.svg" : src} alt={alt} width={width} height={height} onError={() => setFailedSource(src)}/>;
}
