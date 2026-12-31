#!/usr/bin/env python3
"""Unprivileged HTTPS receiver and restricted local deployment helper."""
import hashlib, hmac, http.server, json, os, re, shutil, subprocess, sys, tarfile, tempfile, time, urllib.request
from pathlib import Path, PurePosixPath

MAX_UPLOAD = 128 * 1024**2
MAX_EXPANDED = 1024**3
RELEASES = Path("/opt/shine-plan/releases")
DROPIN = Path("/etc/systemd/system/shine-plan.service.d/90-auto-release.conf")
SERVICE = "shine-plan.service"
ENDPOINT = "/_ops/shine-deploy"
SHA = re.compile(r"[0-9a-f]{40}")
DIGEST = re.compile(r"[0-9a-f]{64}")

def unpack(archive, dest):
    total = 0
    seen = set()
    with tarfile.open(archive, "r:gz") as tar:
        for m in tar:
            p = PurePosixPath(m.name)
            if (len(seen) >= 50000 or p.is_absolute() or ".." in p.parts
                or not p.parts or str(p) in seen
                or not (p.parts[0] == ".output" or str(p) in ("schema.sql", "release-commit.txt"))
                or not (m.isfile() or m.isdir())):
                raise ValueError("Unsupported archive entry")
            seen.add(str(p))
            target = dest.joinpath(*p.parts)
            if m.isdir():
                target.mkdir(parents=True, exist_ok=True)
                continue
            total += m.size
            if total > MAX_EXPANDED:
                raise ValueError("Expanded archive too large")
            target.parent.mkdir(parents=True, exist_ok=True)
            with tar.extractfile(m) as source, target.open("xb") as out:
                shutil.copyfileobj(source, out)
            target.chmod(0o755 if m.mode & 0o111 else 0o644)
    for required in (".output/server/index.mjs", "schema.sql", "release-commit.txt"):
        if not (dest / required).is_file():
            raise ValueError("Missing required release file")
    commit = (dest / "release-commit.txt").read_text().strip()
    if not SHA.fullmatch(commit):
        raise ValueError("Invalid release commit")
    return commit

def command(*args):
    return subprocess.check_output(args, text=True, timeout=45).strip()

def atomic_write(path, content):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        f.write(content)
    try:
        tmp.chmod(0o644)
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)

def healthy():
    try:
        with urllib.request.urlopen("http://127.0.0.1:5190/api/config", timeout=2) as r:
            if not isinstance(json.load(r).get("pushAvailable"), bool):
                return False
        with urllib.request.urlopen("http://127.0.0.1:5190/", timeout=2) as r:
            if r.status != 200:
                return False
        return command("systemctl", "is-active", SERVICE) == "active"
    except Exception:
        return False

def wait_healthy():
    deadline = time.monotonic() + 30
    while time.monotonic() < deadline:
        if healthy():
            return
        time.sleep(1)
    raise RuntimeError("Service health check failed")

def apply_release():
    import fcntl
    if os.geteuid() != 0:
        raise RuntimeError("Root helper required")
    os.umask(0o022)
    for directory in (RELEASES.parent, RELEASES):
        info = directory.stat()
        if directory.is_symlink() or info.st_uid != 0 or info.st_mode & 0o022:
            raise RuntimeError("Release parent must be root-owned and not writable by others")
    lockdir = Path("/run/shine-plan-deploy")
    lockdir.mkdir(mode=0o700, exist_ok=True)
    with (lockdir / "apply.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        current = Path(command("systemctl", "show", SERVICE, "-p", "WorkingDirectory", "--value")).resolve()
        if (current.parent != RELEASES.resolve() or not current.is_dir()
            or command("systemctl", "show", SERVICE, "-p", "User", "--value") != "shineapp"
            or not (current / "schema.sql").is_file()):
            raise RuntimeError("Unexpected service layout")
        if not healthy():
            raise RuntimeError("Existing service unhealthy; deployment stopped")
        if shutil.disk_usage(RELEASES).free < 2 * 1024**3:
            raise RuntimeError("Insufficient free disk space")
        with tempfile.TemporaryDirectory(prefix=".deploy-", dir=RELEASES) as work:
            work = Path(work)
            archive = work / "release.tar.gz"
            size = 0
            with archive.open("xb") as out:
                while chunk := sys.stdin.buffer.read(1024 * 1024):
                    size += len(chunk)
                    if size > MAX_UPLOAD:
                        raise ValueError("Upload too large")
                    out.write(chunk)
            stage = work / "release"
            stage.mkdir()
            commit = unpack(archive, stage)
            if (stage / "schema.sql").read_bytes() != (current / "schema.sql").read_bytes():
                raise RuntimeError("Schema changed; manual migration required")
            if current.name == commit:
                print("Already deployed: " + commit, flush=True)
                return
            target = RELEASES / commit
            if target.exists():
                raise RuntimeError("Release already exists; inspect manually")
            stage.chmod(0o755)
            os.rename(stage, target)
            DROPIN.parent.mkdir(mode=0o755, exist_ok=True)
            previous = DROPIN.read_bytes() if DROPIN.exists() else None
            try:
                atomic_write(DROPIN, ("[Service]\nWorkingDirectory=" + str(target) + "\n").encode())
                command("systemctl", "daemon-reload")
                command("systemctl", "restart", SERVICE)
                wait_healthy()
            except Exception:
                if previous is None:
                    DROPIN.unlink(missing_ok=True)
                else:
                    atomic_write(DROPIN, previous)
                command("systemctl", "daemon-reload")
                command("systemctl", "restart", SERVICE)
                wait_healthy()
                shutil.rmtree(target)
                raise RuntimeError("Deployment failed; previous release restored")
            print("Deployed: " + commit, flush=True)

class Handler(http.server.BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(20)
    def respond(self, status, message):
        body = json.dumps({"message": message}).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Connection", "close")
        self.end_headers()
        self.wfile.write(body)
        self.close_connection = True
    def do_POST(self):
        if self.path != ENDPOINT:
            return self.respond(404, "Not found")
        if not hmac.compare_digest(self.headers.get("Authorization", "").encode(), b"Bearer " + self.server.token):
            return self.respond(401, "Unauthorized")
        if self.headers.get("Transfer-Encoding") or len(self.headers.get_all("Content-Length", [])) != 1:
            return self.respond(400, "Invalid length")
        try:
            size = int(self.headers["Content-Length"])
        except (ValueError, TypeError):
            return self.respond(400, "Invalid length")
        digest = self.headers.get("X-Release-SHA256", "")
        if not 0 < size <= MAX_UPLOAD or not DIGEST.fullmatch(digest):
            return self.respond(400, "Invalid package metadata")
        with tempfile.TemporaryFile() as upload:
            remaining = size
            sha = hashlib.sha256()
            while remaining:
                chunk = self.rfile.read(min(remaining, 1024 * 1024))
                if not chunk:
                    return self.respond(400, "Incomplete upload")
                sha.update(chunk)
                upload.write(chunk)
                remaining -= len(chunk)
            if not hmac.compare_digest(sha.hexdigest(), digest):
                return self.respond(400, "Checksum mismatch")
            upload.seek(0)
            result = subprocess.run(["sudo", "-n", "/usr/local/sbin/shine-plan-apply"], stdin=upload)
            if result.returncode:
                return self.respond(409, "Deployment failed; inspect server journal")
        self.respond(200, "Release deployed")
    def log_message(self, fmt, *args):
        print("Deployment HTTP request completed", flush=True)

def serve():
    token = (Path(os.environ["CREDENTIALS_DIRECTORY"]) / "deploy-token").read_bytes().strip()
    if not DIGEST.fullmatch(token.decode("ascii")):
        raise ValueError("Invalid deployment token")
    server = http.server.HTTPServer(("127.0.0.1", 5191), Handler)
    server.token = token
    server.serve_forever()

if __name__ == "__main__":
    if sys.argv[1:] == ["serve"]:
        serve()
    elif sys.argv[1:] == ["apply"]:
        apply_release()
    elif len(sys.argv) == 3 and sys.argv[1] == "check":
        with tempfile.TemporaryDirectory() as tmp:
            print(unpack(Path(sys.argv[2]), Path(tmp)))
    else:
        sys.exit("Invalid command")
