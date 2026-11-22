"use client";

import { useEffect, useState } from "react";
import { setSound, soundOn } from "../lib/sound";

export function SoundToggle() {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(soundOn()), []);
  return (
    <button type="button" className="soundtoggle" aria-pressed={on} onClick={() => { setSound(!on); setOn(!on); }}>
      sound: {on ? "on" : "off"}
    </button>
  );
}
