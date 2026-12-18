// Restricted local ingress for a temporary Testing-only Quick Tunnel.
import http from "node:http";

const target = "/api/payments/razorpay/webhook";
http.createServer({ requestTimeout: 10000, headersTimeout: 10000 }, (req, res) => {
  const started = Date.now();
  const route = req.method === "POST" && req.url === target ? "webhook" : "blocked";
  res.on("finish", () => console.info(JSON.stringify({
    component: "restricted_webhook_proxy", time: new Date().toISOString(),
    route, status: res.statusCode, duration_ms: Date.now() - started,
  })));
  if (route !== "webhook") { res.writeHead(404).end(); return; }
  if (Number(req.headers["content-length"] || 0) > 65536) { res.writeHead(413).end(); return; }
  let size = 0;
  const chunks = [];
  req.on("data", chunk => {
    size += chunk.length;
    if (size > 65536) { res.writeHead(413).end(); req.destroy(); return; }
    chunks.push(chunk);
  });
  req.on("end", () => {
    if (size > 65536) return;
    const headers = {};
    for (const name of ["content-type", "x-razorpay-signature", "x-razorpay-event-id"])
      if (typeof req.headers[name] === "string") headers[name] = req.headers[name];
    const upstream = http.request({ hostname: "127.0.0.1", port: 3108, path: target, method: "POST", headers,
      timeout: 10000 }, response => { response.resume(); res.writeHead(response.statusCode || 502).end(); });
    upstream.on("timeout", () => upstream.destroy());
    upstream.on("error", () => { if (!res.headersSent) res.writeHead(502).end(); });
    upstream.end(Buffer.concat(chunks));
  });
  req.on("error", () => { if (!res.headersSent) res.writeHead(400).end(); });
}).listen(3109, "127.0.0.1", () => console.info("Restricted webhook proxy listening on 127.0.0.1:3109"));