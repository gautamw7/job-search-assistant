import React from "react";
import ReactDOM from "react-dom/client";
import App from "./app/App";
import "./index.css";
import { mark } from "./lib/timing";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// Two frames after render = the first screen is really on the display.
requestAnimationFrame(() => requestAnimationFrame(() => mark("first-paint")));
