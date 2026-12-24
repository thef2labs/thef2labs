"use client";
import Image from "next/image";
import { useId } from "react";

export type CatalogImageAsset = { id: string; alt_text: string; provenance: string; width: number; height: number; ready: boolean; approved_at: string | null; published_at: string | null };

export function VariantPhoto({ name, assetId, assets, disabled, onChange }: { name: string; assetId?: string; assets: CatalogImageAsset[]; disabled: boolean; onChange: (id: string) => void }) {
  const inputId = useId(), helpId = useId();
  const label = name.trim() || "this option";
  const asset = assets.find(item => item.id === assetId && item.ready);
  return <div className="op-option-photo">
    {asset ? <Image className="op-option-photo-thumb" src={`/api/admin/media/${asset.id}`} alt={asset.alt_text} width={88} height={88} unoptimized/> : <div className="op-option-photo-empty">No color<br/>photo</div>}
    <div><label htmlFor={inputId}>Photo for {label}</label><select id={inputId} aria-describedby={helpId} disabled={disabled} value={assetId ?? ""} onChange={event => onChange(event.target.value)}><option value="">Use the main product photo</option>{assets.filter(item => item.ready).map(item => <option key={item.id} value={item.id}>{item.alt_text}{item.approved_at ? "" : " · needs approval"}</option>)}</select>
      <small id={helpId}>{asset ? `Selecting ${label} will show this photo in the shop, product page and cart.${asset.approved_at ? "" : " Approve it before publishing."}` : "No matching photo assigned. Customers will see the main image with a notice on the product page."}</small>
      {!assets.some(item => item.ready) && <small>Upload photos under Product imagery, then choose the matching finish here.</small>}
    </div>
  </div>;
}
