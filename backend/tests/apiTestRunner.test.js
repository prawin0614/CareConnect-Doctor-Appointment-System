const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { test } = require("node:test");
const {
  isExpectedHealthResponse,
  terminateProcess,
  waitForServer,
} = require("../scripts/runApiTests");

test("accepts only the exact healthy CareConnect response", () => {
  assert.equal(isExpectedHealthResponse(200, { status: "healthy" }), true);
  assert.equal(isExpectedHealthResponse(201, { status: "healthy" }), false);
  assert.equal(isExpectedHealthResponse(200, { status: "ok" }), false);
  assert.equal(isExpectedHealthResponse(404, { status: "healthy" }), false);
});

test("waits for the exact health response", async () => {
  const serverProcess = new EventEmitter();
  serverProcess.removeListener = serverProcess.removeListener.bind(serverProcess);
  const port = await new Promise((resolve, reject) => {
    const http = require("node:http");
    const server = http.createServer((request, response) => {
      response.statusCode = request.url === "/api/v1/health" ? 200 : 404;
      response.end(JSON.stringify({ status: "healthy" }));
    });
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve(server.address().port));
    serverProcess.once("close", () => server.close());
  });

  await waitForServer(port, serverProcess, 1000);
  serverProcess.emit("close");
});

test("reports a server that exits before readiness", async () => {
  const serverProcess = new EventEmitter();
  const waiting = waitForServer(1, serverProcess, 1000);
  serverProcess.emit("exit", 1, null);
  await assert.rejects(waiting, /exited before readiness/);
});

test("waits for child termination during cleanup", async () => {
  const child = new EventEmitter();
  child.pid = 1234;
  child.exitCode = null;
  child.signalCode = null;
  child.kill = () => child.emit("exit", null, "SIGTERM");

  await terminateProcess(child, { platform: "linux" });
});
