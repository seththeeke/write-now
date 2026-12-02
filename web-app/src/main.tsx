import { StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { App } from "./App";
import { ConfigError, loadConfig, type StageConfig } from "./config";
import { ConfigErrorPage } from "./pages/ConfigErrorPage";
import { createServices } from "./services/createServices";
import "./index.css";

/** Loads the stage config, builds the services, and renders the app or the config error page. */
export async function start(
  root: Root,
  load: () => Promise<StageConfig> = loadConfig,
): Promise<void> {
  try {
    const config = await load();
    const services = await createServices(config);
    root.render(
      <StrictMode>
        <App services={services} />
      </StrictMode>,
    );
  } catch (error: unknown) {
    const message =
      error instanceof ConfigError ? error.message : "The app configuration could not be loaded.";
    root.render(<ConfigErrorPage message={message} />);
  }
}

const container = document.getElementById("root");
if (container !== null) void start(createRoot(container));
