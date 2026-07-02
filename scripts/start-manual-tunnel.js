const { spawn } = require("child_process");
const path = require("path");

const projectRoot = path.resolve(__dirname, "..");
const isWindows = process.platform === "win32";
const ngrokBin = path.join(
  projectRoot,
  "node_modules",
  ".bin",
  isWindows ? "ngrok.cmd" : "ngrok",
);
const expoBin = path.join(
  projectRoot,
  "node_modules",
  ".bin",
  isWindows ? "expo.cmd" : "expo",
);
const port = process.env.EXPO_TUNNEL_PORT || "8081";
const clearCache = process.argv.includes("--clear");

let ngrokProcess = null;
let expoProcess = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getTunnelUrl() {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      const response = await fetch("http://127.0.0.1:4040/api/tunnels");
      if (!response.ok) {
        await sleep(1000);
        continue;
      }

      const data = await response.json();
      const tunnel =
        data.tunnels?.find((item) => item.proto === "https") ??
        data.tunnels?.find((item) => item.proto === "http");

      if (tunnel?.public_url) {
        return tunnel.public_url;
      }
    } catch {
      // Ngrok inspector may not be ready yet.
    }

    await sleep(1000);
  }

  throw new Error(
    "Ngrok tunnel tidak berhasil dibuat. Pastikan akun/authtoken ngrok sudah aktif.",
  );
}

function shutdown(code = 0) {
  if (expoProcess && !expoProcess.killed) {
    expoProcess.kill("SIGINT");
  }
  if (ngrokProcess && !ngrokProcess.killed) {
    ngrokProcess.kill("SIGINT");
  }
  process.exit(code);
}

async function main() {
  console.log(`[manual-tunnel] Starting ngrok on port ${port}...`);

  ngrokProcess = spawn(ngrokBin, ["http", port], {
    cwd: projectRoot,
    stdio: ["ignore", "pipe", "pipe"],
    shell: false,
  });

  ngrokProcess.stdout.on("data", (chunk) => {
    const text = chunk.toString().trim();
    if (text) {
      console.log(`[ngrok] ${text}`);
    }
  });

  ngrokProcess.stderr.on("data", (chunk) => {
    const text = chunk.toString().trim();
    if (text) {
      console.error(`[ngrok] ${text}`);
    }
  });

  ngrokProcess.on("exit", (code) => {
    if (!expoProcess) {
      console.error(`[manual-tunnel] ngrok exited before Expo started (code ${code ?? 0}).`);
      process.exit(code ?? 1);
    }
  });

  const publicUrl = await getTunnelUrl();
  const host = new URL(publicUrl).host;

  console.log(`[manual-tunnel] Tunnel ready: ${publicUrl}`);
  console.log(`[manual-tunnel] Expo Go URL: exp://${host}`);
  console.log(
    "[manual-tunnel] Jika perlu, di Expo Go pilih 'Enter URL manually' lalu isi URL di atas.",
  );

  const expoArgs = ["start", "--port", port];
  if (clearCache) {
    expoArgs.push("-c");
  }

  expoProcess = spawn(expoBin, expoArgs, {
    cwd: projectRoot,
    stdio: "inherit",
    env: {
      ...process.env,
      REACT_NATIVE_PACKAGER_HOSTNAME: host,
    },
    shell: false,
  });

  expoProcess.on("exit", (code) => {
    shutdown(code ?? 0);
  });
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

main().catch((error) => {
  console.error(`[manual-tunnel] ${error.message}`);
  shutdown(1);
});
