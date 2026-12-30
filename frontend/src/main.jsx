import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import "./index.css";

import axios from "axios";
import { handleUnauthorized } from "./session.js";

axios.interceptors.response.use(undefined, error => {
  const headers = error.config?.headers;
  handleUnauthorized(error.response?.status, headers?.get?.("Authorization") ?? headers?.Authorization);
  return Promise.reject(error);
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);