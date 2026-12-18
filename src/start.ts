import { createStart, createMiddleware } from "@tanstack/react-start";

import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  // Let all errors propagate so TanStack can serialize server-function errors
  // back to the client (otherwise validation throws blank-screen the app).
  // src/server.ts wraps truly catastrophic SSR failures with renderErrorPage.
  return await next();
});

export const startInstance = createStart(() => ({
  functionMiddleware: [attachSupabaseAuth],
  requestMiddleware: [errorMiddleware],
}));
