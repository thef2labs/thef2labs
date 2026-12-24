import Image from "next/image";

export function Brand() {
  return (
    <span className="brand">
      <Image
        className="brand-image"
        src="/images/f2-labs-logo.png"
        alt="F2 Labs"
        width={1080}
        height={1920}
        loading="eager"
        sizes="(max-width: 479px) 190px, 360px"
      />
    </span>
  );
}
