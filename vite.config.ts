import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { createServer } from "./server";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "0.0.0.0", // Permite conexões externas
    port: 8081,
    strictPort: true,
    // SOLUÇÃO DEFINITIVA: 
    // Em algumas versões do Vite, definir como 'true' é mais eficaz que listar os nomes 
    // para ignorar completamente a verificação de host durante o desenvolvimento.
    allowedHosts: true, 
    hmr: {
      port: 8081,
      clientPort: 8081,
      // Se o HMR falhar, você pode precisar definir o host do Bore aqui futuramente
    },
  },
  build: {
    outDir: "dist/spa",
  },
  plugins: [react(), expressPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./client"),
      "@shared": path.resolve(__dirname, "./shared"),
    },
  },
}));

function expressPlugin(): Plugin {
  return {
    name: "express-plugin",
    apply: "serve",
    configureServer(server) {
      const app = createServer();

      // Adiciona o app Express como middleware no servidor de desenvolvimento do Vite
      server.middlewares.use(app);
    },
  };
}