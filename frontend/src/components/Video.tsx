import { useEffect, useRef } from "react";

/** The live stream. Mount it only while there is video: each mount opens a new stream. */
export function Video() {
  const image = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const element = image.current!;
    element.src = `/video.mjpg?t=${Date.now()}`;
    // Removing an <img> doesn't reliably close its stream. Clearing the address does.
    return () => element.removeAttribute("src");
  }, []);

  // Without crossOrigin the browser sends no Origin header, and the backend refuses it.
  return <img ref={image} className="video" crossOrigin="anonymous" alt="Live video" />;
}
