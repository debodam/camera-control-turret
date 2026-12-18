import { useCallback, useEffect, useRef, useState } from "react";

function params(): string[] {
  return window.location.search.slice(1).split("&").filter(Boolean);
}

/** The current URL with view=focus added or removed. Other params stay exactly as they are. */
function urlFor(focused: boolean): string {
  const kept = params().filter((param) => param !== "view" && !param.startsWith("view="));
  const search = (focused ? [...kept, "view=focus"] : kept).join("&");
  return window.location.pathname + (search && `?${search}`) + window.location.hash;
}

const isFocused = () => params().includes("view=focus");

/** Which view is showing. The URL decides, so refresh and browser Back both work. */
export function useFocusView(): { focused: boolean; enter: () => void; leave: () => void } {
  const [focused, setFocused] = useState(isFocused);
  const goingBack = useRef(false);

  useEffect(() => {
    const onPopState = () => {
      goingBack.current = false;
      setFocused(isFocused());
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const enter = useCallback(() => {
    if (isFocused()) return;
    window.history.pushState({ enteredFocus: true }, "", urlFor(true));
    setFocused(true);
  }, []);

  const leave = useCallback(() => {
    // history.back() finishes later. Ignore repeats until then, or they would leave the app.
    if (!isFocused() || goingBack.current) return;
    if (window.history.state?.enteredFocus) {
      goingBack.current = true;
      window.history.back();
    } else {
      window.history.replaceState(null, "", urlFor(false));
      setFocused(false);
    }
  }, []);

  return { focused, enter, leave };
}
