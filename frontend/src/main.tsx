import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import "@fontsource/jetbrains-mono/latin-600.css";
import "./styles/tokens.css";
import "./styles/console.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MockSource } from "./data/mockSource";
import { Console } from "./layout/Console";

const source = new MockSource();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Console source={source} />
  </StrictMode>,
);
