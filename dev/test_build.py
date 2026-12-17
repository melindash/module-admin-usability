"""Rehearse an incompatible partial update against the generated Composer metadata."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
import unittest
from zipfile import ZipFile

from build import archive
from dependencies import CORE, GRIDS, PACKAGES, PLATFORM, REQUIRES


class ArchiveTest(unittest.TestCase):
    def test_archive_entries_use_the_source_revision_time(self):
        source = PACKAGES / CORE
        timestamp = int(subprocess.check_output(["git", "log", "-1", "--format=%ct"], cwd=source))
        # ZIP stores time with two-second precision.
        expected = time.gmtime(timestamp - timestamp % 2)[:6]
        with tempfile.TemporaryDirectory() as tmp:
            paths = [Path(tmp) / name for name in ("first.zip", "second.zip")]
            for path in paths:
                archive(source, path, "1.0.1")
                with ZipFile(path) as package:
                    self.assertEqual({expected}, {entry.date_time for entry in package.infolist()})
            self.assertEqual(paths[0].read_bytes(), paths[1].read_bytes())

    def test_only_suite_dependencies_follow_the_release(self):
        with tempfile.TemporaryDirectory() as tmp:
            for name, dependencies in REQUIRES.items():
                with self.subTest(package=name):
                    source = PACKAGES / name
                    expected = json.loads((source / "composer.json").read_text())["require"]
                    for dependency in dependencies:
                        expected["mage-os/" + dependency] = "1.0.1"
                    path = Path(tmp) / f"{name}.zip"
                    metadata = archive(source, path, "1.0.1")
                    self.assertEqual(expected, metadata["require"])
                    with ZipFile(path) as package:
                        self.assertEqual(metadata, json.loads(package.read("composer.json")))

    def test_composer_rejects_new_grids_with_old_core(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            packages = []
            for name, version in [(CORE, "1.0.0"), (CORE, "1.0.1"), (GRIDS, "1.0.1")]:
                path = root / f"{name}-{version}.zip"
                package = archive(PACKAGES / name, path, version)
                package["dist"] = {"type": "zip", "url": path.as_uri()}
                packages.append(package)
            for core, expected in [("1.0.1", 0), ("1.0.0", 2)]:
                project = {
                    "name": "test/upgrade",
                    "repositories": [{"type": "package", "package": packages}, {"packagist.org": False}],
                    "require": {"mage-os/" + CORE: core, "mage-os/" + GRIDS: "1.0.1"},
                    "replace": PLATFORM,
                }
                (root / "composer.json").write_text(json.dumps(project))
                result = subprocess.run(
                    ["composer", "update", "--dry-run", "--no-plugins", "--no-scripts", "--no-interaction"],
                    cwd=root, env={**os.environ, "COMPOSER_DISABLE_NETWORK": "1"}, capture_output=True, text=True,
                )
                self.assertEqual(expected, result.returncode, result.stderr)
                if expected:
                    self.assertIn(f"mage-os/{GRIDS} 1.0.1 requires mage-os/{CORE} 1.0.1", result.stderr)


if __name__ == "__main__":
    unittest.main()
