import React from "react";
import ReactDOM from "react-dom/client";
import "@xyflow/react/dist/style.css";
import "@fontsource-variable/inter";
// The app's styles, one file per part of the app. The order matters (a later file wins when two
// rules are equally specific): shared bases first, then each workspace.
import "./styles/base.css";
import "./styles/components.css";
import "./styles/app-shell.css";
import "./styles/topology.css";
import "./styles/racks.css";
import "./styles/plans.css";
import "./styles/addressing.css";
import "./styles/motion.css";
import App from "./app/App";
import { registerServiceWorker } from "./app/serviceWorker";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

registerServiceWorker();
