const root = new URL("./dist/", import.meta.url);

const types = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".woff2", "font/woff2"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
]);

const server = Bun.serve({
  port: Number(process.env.PORT ?? 4173),
  async fetch(request) {
    const url = new URL(request.url);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === "/") pathname = "/index.html";
    const file = Bun.file(new URL("." + pathname, root));
    if (!(await file.exists())) {
      return new Response("Not found", { status: 404 });
    }
    const ext = pathname.slice(pathname.lastIndexOf("."));
    return new Response(file, {
      headers: {
        "content-type": types.get(ext) ?? "application/octet-stream",
        "cache-control": "no-store",
      },
    });
  },
});

console.log(`Bad Piggies workshop: http://localhost:${server.port}`);
