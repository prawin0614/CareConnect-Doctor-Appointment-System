require("dotenv").config();

const { spawn } = require("node:child_process");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");
const { validateApiTestEnvironment } = require("../config/apiTest");

function isExpectedHealthResponse(statusCode, body) {
  return statusCode === 200 && body?.status === "healthy";
}

function assertPortAvailable(port) {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", () => {
      reject(new Error(`API test port ${port} is already in use`));
    });
    probe.listen(port, "127.0.0.1", () => {
      probe.close((error) => (error ? reject(error) : resolve()));
    });
  });
}

function waitForServer(port, serverProcess, timeoutMs = 30000) {
  const startedAt = Date.now();

  return new Promise((resolve, reject) => {
    let settled = false;
    let timer;

    const fail = (error) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      serverProcess.removeListener("exit", onExit);
      reject(error);
    };

    const succeed = () => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      serverProcess.removeListener("exit", onExit);
      resolve();
    };

    const onExit = (code, signal) => {
      fail(
        new Error(
          `API test server exited before readiness (code=${code}, signal=${signal})`,
        ),
      );
    };

    serverProcess.once("exit", onExit);

    function check() {
      const request = http.get(
        `http://127.0.0.1:${port}/api/v1/health`,
        (response) => {
          let body = "";
          response.setEncoding("utf8");
          response.on("data", (chunk) => {
            body += chunk;
          });
          response.on("end", () => {
            let parsedBody;
            try {
              parsedBody = JSON.parse(body);
            } catch {
              retry();
              return;
            }

            if (isExpectedHealthResponse(response.statusCode, parsedBody)) {
              succeed();
            } else {
              retry();
            }
          });
        },
      );

      request.on("error", retry);

      function retry() {
        if (settled) {
          return;
        }
        if (Date.now() - startedAt >= timeoutMs) {
          fail(new Error("Timed out waiting for the API test server"));
          return;
        }
        setTimeout(check, 250);
      }
    }

    timer = setTimeout(
      () => fail(new Error("Timed out waiting for the API test server")),
      timeoutMs,
    );
    check();
  });
}

function terminateProcess(
  child,
  { platform = process.platform, spawnProcess = spawn } = {},
) {
  if (!child || child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error) => {
      if (settled) {
        return;
      }
      settled = true;
      child.removeListener("exit", onExit);
      error ? reject(error) : resolve();
    };
    const onExit = () => finish();
    child.once("exit", onExit);

    if (platform === "win32") {
      const killer = spawnProcess(
        "taskkill",
        ["/PID", String(child.pid), "/T", "/F"],
        {
        stdio: "ignore",
        },
      );
      killer.once("error", finish);
      killer.once("exit", (code) => {
        if (code !== 0 && child.exitCode === null) {
          finish(new Error(`taskkill failed with exit code ${code}`));
        }
      });
    } else {
      child.kill("SIGTERM");
    }

    setTimeout(
      () => finish(new Error("Timed out waiting for API test server shutdown")),
      10000,
    );
  });
}

async function run() {
  let server;
  let newman;
  let cleanupStarted = false;
  let exitCode = 0;

  const cleanup = async () => {
    if (cleanupStarted) {
      return;
    }
    cleanupStarted = true;
    for (const child of [newman, server]) {
      if (child) {
        try {
          await terminateProcess(child);
        } catch (error) {
          console.error(`API test cleanup failed: ${error.message}`);
          exitCode = 1;
        }
      }
    }
  };

  const onSignal = async () => {
    exitCode = 1;
    await cleanup();
    process.exitCode = exitCode;
  };
  process.once("SIGINT", onSignal);
  process.once("SIGTERM", onSignal);

  try {
    validateApiTestEnvironment();
    const port = process.env.PORT || "5000";
    await assertPortAvailable(port);
    server = spawn(
      process.execPath,
      [path.join(__dirname, "..", "server.js")],
      {
        env: process.env,
        stdio: "inherit",
      },
    );

    await waitForServer(port, server);
    newman = spawn(
      process.execPath,
      [
        require.resolve("newman/bin/newman.js"),
        "run",
        "postman/CareConnect_API_Tests.postman_collection.json",
        "--environment",
        "postman/CareConnect_Local.postman_environment.json",
        "--reporters",
        "cli",
        "--color",
        "off",
      ],
      { env: process.env, stdio: "inherit" },
    );
    exitCode = await new Promise((resolve, reject) => {
      newman.on("error", reject);
      newman.on("exit", (code, signal) =>
        resolve(code ?? (signal ? 1 : 0)),
      );
    });
  } catch (error) {
    console.error(`API tests could not start: ${error.message}`);
    exitCode = 1;
  } finally {
    await cleanup();
    process.removeListener("SIGINT", onSignal);
    process.removeListener("SIGTERM", onSignal);
    process.exitCode = exitCode;
  }
}

if (require.main === module) {
  run();
}

module.exports = {
  assertPortAvailable,
  isExpectedHealthResponse,
  terminateProcess,
  waitForServer,
};
