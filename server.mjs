import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import handler from "./dist/server/server.js";
const app = new Hono();
app.use(bodyLimit({ maxSize: 6 * 1024 * 1024 }));
app.use(serveStatic({ root: "./dist/client" }));
app.all("*", (c) => handler.fetch(c.req.raw));
serve({
  fetch: app.fetch,
  port: Number(process.env.PORT || 3000),
  hostname: process.env.HOST || "127.0.0.1",
});
