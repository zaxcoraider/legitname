import { ImageResponse } from "next/og";
import { OgFrame, OG_SIZE } from "../lib/og";

export const alt = "legitname: is this really bob.ai?";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <OgFrame>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ fontSize: 92, fontWeight: 800, letterSpacing: -3, lineHeight: 1.02 }}>Is this really bob.ai?</div>
        <div style={{ fontSize: 32, color: "#9a978c", maxWidth: 900 }}>Check if a Telegram, X, GitHub account or website really belongs to an Agent ID.</div>
      </div>
    </OgFrame>,
    size,
  );
}
