import "leaflet/dist/leaflet.css";
import "./styles.css";
import {StrictMode} from "react";
import {createRoot} from "react-dom/client";
import {App} from "./App";
import {appWindow} from "./appWindow";

appWindow(window.location, document, EventSource);

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
