"""Verify module boundaries and exercise Composer without contacting a registry."""
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
from xml.etree import ElementTree

PACKAGES = Path(__file__).resolve().parents[1] / "packages"
CORE = "module-admin-experience-core"
FORMS = "module-admin-forms"
GRIDS = "module-admin-grids"
CATALOG = "admin-catalog"
NAVIGATION = "module-admin-navigation"
CATEGORIES = "module-admin-categories"
PILOT = {CORE, NAVIGATION, FORMS, CATEGORIES, GRIDS}

# This is the intended install contract, independent of the manifests under test.
REQUIRES = {
    CORE: set(),
    CATALOG: set(),
    NAVIGATION: {CORE},
    FORMS: {CORE},
    GRIDS: {CORE},
    "module-admin-drafts": {CORE, FORMS},
    CATEGORIES: {CORE, CATALOG},
    "module-admin-bulk-edit": {CORE, CATALOG, GRIDS},
    "module-admin-quick-look": {CORE, CATALOG, GRIDS},
}
# Synthetic lower bounds, not a substitute for installing the distribution.
PLATFORM = {
    "magento/framework": "103.0.0",
    "magento/framework-message-queue": "100.4.0",
    "magento/module-asynchronous-operations": "100.4.0",
    "magento/module-authorization": "100.4.0",
    "magento/module-backend": "102.0.0",
    "magento/module-catalog": "104.0.0",
    "magento/module-cms": "104.0.0",
    "magento/module-config": "101.0.0",
    "magento/module-customer": "103.0.0",
    "magento/module-message-queue": "100.4.0",
    "magento/module-sales": "103.0.0",
    "magento/module-store": "101.0.0",
    "magento/module-ui": "101.0.0",
    "magento/module-user": "101.0.0",
    "psr/log": "3.0.0",
    "symfony/console": "6.4.0",
}


def module(name):
    return "MageOS_" + name.removeprefix("module-").title().replace("-", "")


def check_packages():
    if {p.name for p in PACKAGES.iterdir() if p.is_dir()} != REQUIRES.keys():
        raise ValueError("Update the install contract for the package directories")
    for name, dependencies in REQUIRES.items():
        source = PACKAGES / name
        file = source / "composer.json"
        subprocess.run(["composer", "validate", "--strict", str(file)], check=True)
        data = json.loads(file.read_text())
        if data["name"] != "mage-os/" + name:
            raise ValueError(f"Incorrect package name in {file}")
        required = {key for key in data["require"] if key.startswith("mage-os/")}
        if required != {"mage-os/" + dep for dep in dependencies}:
            raise ValueError(f"Unexpected dependencies for {name}: {required}")
        namespace = module(name).replace("_", "\\") + "\\"
        if data["autoload"]["psr-4"] != {namespace: ""}:
            raise ValueError(f"Incorrect namespace for {name}")
        registration = source / "registration.php"
        xml = source / "etc/module.xml"
        if name == CATALOG:
            if data["type"] != "library" or registration.exists() or xml.exists() or data["autoload"].get("files"):
                raise ValueError("Admin Catalog must be a plain PHP library")
        else:
            if data["type"] != "magento2-module" or data["autoload"]["files"] != ["registration.php"]:
                raise ValueError(f"Incorrect module autoload for {name}")
            entry = ElementTree.parse(xml).find("module")
            if entry.get("name") != module(name) or f"'{module(name)}'" not in registration.read_text():
                raise ValueError(f"Inconsistent registration for {name}")
            sequence = {item.get("name") for item in entry.findall("sequence/module")}
            expected = {module(dep) for dep in dependencies - {CATALOG}}
            expected.update("Magento_" + "".join(map(str.title, key.removeprefix("magento/module-").split("-")))
                            for key in data["require"] if key.startswith("magento/module-"))
            if sequence != expected:
                raise ValueError(f"Sequence mismatch for {name}: {sequence ^ expected}")
        allowed = {module(dep) for dep in dependencies | {name}}
        for path in source.rglob("*"):
            if "Test" in path.parts or path.suffix not in {".js", ".php", ".xml", ".phtml", ".html", ".less"}:
                continue
            refs = re.findall(r"MageOS[_\\](Admin\w+)", path.read_text())
            missing = {"MageOS_" + ref for ref in refs} - allowed
            if missing:
                raise ValueError(f"Undeclared references in {path}: {missing}")


def check_theme_fallbacks():
    fallback = PACKAGES / CORE / "view/adminhtml/web/css/source/_module.less"
    defined = set(re.findall(r"^(@color-mageos-[\w-]+)\s*:", fallback.read_text(), re.M))
    for path in PACKAGES.rglob("*.less"):
        missing = set(re.findall(r"@color-mageos-[\w-]+", path.read_text())) - defined
        if missing:
            raise ValueError(f"Add {sorted(missing)} to {fallback.relative_to(PACKAGES)} for {path}")


def install(repository, requested, version):
    with tempfile.TemporaryDirectory() as tmp:
        project = Path(tmp)
        config = {
            "name": "test/admin-experience",
            "repositories": [repository, {"packagist.org": False}],
            "require": {"mage-os/" + key: version for key in sorted(requested)},
            "replace": PLATFORM,
        }
        (project / "composer.json").write_text(json.dumps(config))
        subprocess.run(["composer", "install", "--no-plugins", "--no-scripts", "--no-interaction", "--quiet"],
                       check=True, cwd=project, env={**os.environ, "COMPOSER_DISABLE_NETWORK": "1"})
        installed = {p["name"] for p in json.loads((project / "composer.lock").read_text())["packages"]}
        expected = set(requested).union(*(REQUIRES[name] for name in requested))
        if installed != {"mage-os/" + name for name in expected}:
            raise ValueError(f"Unexpected install for {requested}: {installed}")
        if repository["type"] == "composer":
            for name in expected:
                target = project / "vendor/mage-os" / name
                manifest = json.loads((target / "composer.json").read_text())
                if manifest["version"] != version or (target / "Test").exists():
                    raise ValueError(f"Unexpected archive contents for {name}")
                if (target / "registration.php").exists() != (name != CATALOG):
                    raise ValueError(f"Incorrect registration in {name}")
                for file in ("COPYING.txt", "LICENSE.txt", "LICENSE_AFL.txt", "README.md"):
                    if not (target / file).is_file():
                        raise ValueError(f"Missing {file} in {name}")
        print("Installed", ", ".join(sorted(requested)), "with prerequisites")


if __name__ == "__main__":
    check_packages()
    check_theme_fallbacks()
    repo = {"type": "path", "url": str(PACKAGES / "*"),
            "options": {"versions": {"mage-os/" + name: "1.0.0" for name in REQUIRES}}}
    for selection in [*({name} for name in REQUIRES), {CORE, FORMS, NAVIGATION}, PILOT, set(REQUIRES)]:
        install(repo, selection, "1.0.0")
