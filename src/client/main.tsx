import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";

import "@/styles/globals.css";
import { queryClient } from "@/client/query";
import { router } from "@/client/router";
import { readBoot } from "@/client/shell";

/**
 * A page left open across a deployment asks for code that is no longer there.
 * The document knows the new names, so it is loaded again.
 */
window.addEventListener("vite:preloadError", () => window.location.reload());

readBoot();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
