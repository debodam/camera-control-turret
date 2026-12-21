import { useEffect, useRef } from "react";

/** A backend stream. Mount it only while there is video: each mount opens a new stream. */
export function Video({
  path = "/video.mjpg",
  alt = "Live video",
}: {
  path?: string;
  alt?: string;
}) {
  const image = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const element = image.current!;
    element.src = `${path}?t=${Date.now()}`;
    // Removing an <img> doesn't reliably close its stream. Clearing the address does.
    return () => element.removeAttribute("src");
  }, [path]);

  // Without crossOrigin the browser sends no Origin header, and the backend refuses it.
  return <img ref={image} className="video" crossOrigin="anonymous" alt={alt} />;
}
