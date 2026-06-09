import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { TanStackRouterVite } from "@tanstack/router-plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";

const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL ||
  "https://gjdddjfgzbtxoizzflsx.supabase.co";

const SUPABASE_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdqZGRkamZnemJ0eG9penpmbHN4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg2NDgyNjksImV4cCI6MjA5NDIyNDI2OX0.Nb-pnZ9oHpxI5WqiMyP58eZwRuAH3OvX1vaQpxx9Zto";

export default defineConfig({
  plugins: [
    TanStackRouterVite({ target: "react", autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    tsconfigPaths(),
  ],
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(SUPABASE_URL),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(SUPABASE_KEY),
  },
  build: {
    outDir: "dist-vercel",
    emptyOutDir: true,
    rollupOptions: {
      input: "index.html",
      output: {
        manualChunks: {
          react: ["react", "react-dom"],
          router: ["@tanstack/react-router"],
          supabase: ["@supabase/supabase-js"],
          ui: ["lucide-react", "sonner"],
        },
      },
    },
  },
  server: {
    allowedHosts: true,
  },
});
