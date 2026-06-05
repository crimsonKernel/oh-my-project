import React from "react";
import ReactDOM from "react-dom/client";
import { getCurrentWindow } from "@tauri-apps/api/window";
import App from "./App";
import { I18nProvider } from "./i18n";
import { initializeThemeFromStorage, ThemeProvider } from "./theme";
import ProjectPickerWindow from "./components/ProjectPickerWindow";
import ProposalReviewWindow from "./components/ProposalReviewWindow";
import StrategyDetailsWindow from "./components/StrategyDetailsWindow";
import StrategyPickerWindow from "./components/StrategyPickerWindow";
import "./index.css";

initializeThemeFromStorage();

function hasTauriRuntime() {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function Root() {
  const windowLabel = hasTauriRuntime() ? getCurrentWindow().label : "main";
  if (windowLabel === "project-picker") {
    return (
      <I18nProvider>
        <ProjectPickerWindow />
      </I18nProvider>
    );
  }
  if (windowLabel === "strategy-picker") {
    return (
      <I18nProvider>
        <StrategyPickerWindow />
      </I18nProvider>
    );
  }
  if (windowLabel === "proposal-review") {
    return (
      <I18nProvider>
        <ProposalReviewWindow />
      </I18nProvider>
    );
  }
  if (windowLabel === "strategy-details") {
    return (
      <I18nProvider>
        <StrategyDetailsWindow />
      </I18nProvider>
    );
  }
  return <App />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeProvider>
      <Root />
    </ThemeProvider>
  </React.StrictMode>
);
