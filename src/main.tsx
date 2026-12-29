import "@fontsource-variable/archivo/wdth.css";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { keepUpdated } from "./lib/appUpdates";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);
keepUpdated();
