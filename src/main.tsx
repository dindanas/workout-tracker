document.body.insertAdjacentHTML("afterbegin", '<div style="padding:12px;font-size:18px">JS RAN</div>');
window.addEventListener("error", (e) => alert("ERROR: " + (e.message || e.error)));
window.addEventListener("unhandledrejection", (e) => alert("PROMISE: " + e.reason));
import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import { AppStateProvider } from "./state/AppState";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppStateProvider>
      <App />
    </AppStateProvider>
  </React.StrictMode>
);
