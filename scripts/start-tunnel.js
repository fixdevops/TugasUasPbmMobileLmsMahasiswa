const { spawn } = require("child_process");
const net = require("net");
const path = require("path");

const projectRoot = path.resolve(__dirname, "..");
const isWindows = process.platform === "win32";
const clearCache = process.argv.includes("--clear");
const configuredSubdomain =
  process.env.EXPO_TUNNEL_SUBDOMAIN || "apppzaki-dev";

const env = {
  ...process.env,
  EXPO_TUNNEL_SUBDOMAIN: configuredSubdomain,
};

function isPortFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer();

    server.once("error", () => resolve(false));
    server.once("listening", () => {
      server.close(() => resolve(true));
    });

    server.listen(port, "127.0.0.1");
  });
}

async function findAvailablePort(startPort) {
  for (let port = startPort; port < startPort + 20; port += 1) {
    if (await isPortFree(port)) {
      return port;
    }
  }

  throw new Error(`Tidak menemukan port kosong mulai dari ${startPort}.`);
}

async function main() {
  const preferredPort = Number(process.env.EXPO_TUNNEL_PORT || 8081);
  const port = await findAvailablePort(preferredPort);
  const expoArgs = ["start", "--tunnel", "--port", String(port)];

  if (clearCache) {
    expoArgs.push("--clear");
  }

  console.log(`[tunnel] Using port ${port}`);
  console.log(`[tunnel] Subdomain ${configuredSubdomain}`);

  const child = isWindows
    ? spawn(
        process.env.ComSpec || "cmd.exe",
        ["/d", "/s", "/c", `npx expo ${expoArgs.join(" ")}`],
        {
          cwd: projectRoot,
          stdio: "inherit",
          env,
          shell: false,
        },
      )
    : spawn("npx", ["expo", ...expoArgs], {
        cwd: projectRoot,
        stdio: "inherit",
        env,
        shell: false,
      });

  child.on("exit", (code) => {
    process.exit(code ?? 0);
  });
}

main().catch((error) => {
  console.error(`[tunnel] ${error.message}`);
  process.exit(1);
});
