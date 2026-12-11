import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";

export function startFixtureSite(): Promise<{ url: string; close: () => Promise<void> }> {
  const root = path.join(process.cwd(), "fixtures", "test-site");
  const server = createServer(async (request, response) => {
    const requestUrl = new URL(request.url ?? "/", "http://127.0.0.1");
    const pathname = requestUrl.pathname.replace(/\/$/, "") || "/";
    const relative = pathname === "/sitemap.xml" ? "sitemap.xml" : `${pathname.replace(/^\//, "")}/index.html`;
    try {
      const body = await readFile(path.join(root, relative));
      const type = relative.endsWith(".xml") ? "application/xml" : "text/html; charset=utf-8";
      response.writeHead(200, { "content-type": type });
      response.end(body);
    } catch {
      response.writeHead(404, { "content-type": "text/plain" });
      response.end("missing");
    }
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
}
