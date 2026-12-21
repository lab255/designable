import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { claudeRoute } from './claude.server';

export default defineConfig(({ command, isPreview, mode }) => {
  const key = command === 'serve' && !isPreview && mode !== 'test' && process.env.ANTHROPIC_API_KEY;
  return {
    define: { 'import.meta.env.WORKSPACE_CLAUDE': JSON.stringify(!!key) },
    plugins: [react(), {
      name: 'workspace-claude',
      configureServer(server) {
        if (key) server.middlewares.use('/__workspace/claude', claudeRoute(key));
      },
    }],
  };
});
