"""Create a local Composer repository and verify its ZIPs before any release."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import time
from urllib.parse import urlsplit
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from dependencies import PACKAGES, PILOT, REQUIRES, check_packages, install

ROOT = PACKAGES.parent
LICENSES = ["COPYING.txt", "LICENSE.txt", "LICENSE_AFL.txt"]


def encode(data):
    return (json.dumps(data, indent=4, ensure_ascii=False) + "\n").encode()


def archive(directory, destination, version):
    # Preserve reproducibility without giving PHP files from every revision the same OPcache timestamp.
    timestamp = int(subprocess.check_output(["git", "show", "-s", "--format=%ct", "HEAD"], cwd=directory))
    date_time = time.gmtime(timestamp)[:6]
    files = subprocess.check_output(["git", "ls-files", "-z"], cwd=directory, text=True)
    sources = {name: directory / name for name in files.split("\0") if name and not name.startswith("Test/")}
    sources.update({name: ROOT / name for name in LICENSES})
    manifest = json.loads(sources["composer.json"].read_text())
    manifest["version"] = version
    # Shared JavaScript and its controllers must use the same release contract.
    for dependency in REQUIRES[directory.name]:
        manifest["require"]["mage-os/" + dependency] = version
    with ZipFile(destination, "x") as package:
        for name, source in sorted(sources.items()):
            if source.is_symlink() or not source.is_file():
                raise ValueError(f"Unexpected source: {source}")
            data = encode(manifest) if name == "composer.json" else source.read_bytes()
            entry = ZipInfo(name, date_time)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            package.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    return manifest


def build(output, version, base_url):
    subprocess.run(["git", "diff", "--exit-code", "HEAD", "--", "packages", *LICENSES], cwd=ROOT, check=True)
    check_packages()
    output.mkdir(parents=True, exist_ok=False)
    index = output / "packages.json"
    packages = {}
    checksums = []
    for name in sorted(REQUIRES):
        path = output / f"{name}-{version}.zip"
        manifest = archive(PACKAGES / name, path, version)
        data = path.read_bytes()
        checksums.append(f"{hashlib.sha256(data).hexdigest()}  {path.name}")
        manifest["dist"] = {"type": "zip", "url": path.as_uri(), "shasum": hashlib.sha1(data).hexdigest()}
        packages[manifest["name"]] = {version: manifest}
    index.write_bytes(encode({"packages": packages}))

    local = {"type": "composer", "url": output.as_uri()}
    for requested in [PILOT, set(REQUIRES)]:
        install(local, requested, version)

    if base_url:
        for versions in packages.values():
            dist = versions[version]["dist"]
            dist["url"] = base_url.rstrip("/") + "/" + dist["url"].split("/")[-1]
        index.write_bytes(encode({"packages": packages}))
    checksums.append(f"{hashlib.sha256(index.read_bytes()).hexdigest()}  {index.name}")
    (output / "SHA256SUMS").write_text("\n".join(checksums) + "\n")
    print(f"Verified {len(packages)} packages in {output}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version", help="Stable version, e.g. 1.0.0")
    parser.add_argument("output", type=Path, help="New directory for this build")
    parser.add_argument("--base-url", help="HTTPS directory that will serve the archives")
    args = parser.parse_args()
    if not re.fullmatch(r"(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)", args.version):
        parser.error("Expected a numeric major.minor.patch version without a prefix")
    if args.base_url:
        url = urlsplit(args.base_url)
        if url.scheme != "https" or not url.hostname or url.username is not None or url.query or url.fragment:
            parser.error("Expected an HTTPS directory URL without credentials, query or fragment")
    build(args.output.resolve(), args.version, args.base_url)
