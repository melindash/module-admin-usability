"""Fail when core changes a template this suite forked, and show what core changed."""
import difflib
import os
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
BASELINE = ROOT / "dev" / "forks" / "Magento_Ui"
GRIDS = "packages/module-admin-grids/view/adminhtml/web/template/grid/"
CORE = "view/base/web/templates/grid/"
# Fork -> the Magento_Ui template it copies. The baseline holds that core template as last reviewed.
FORKS = {
    GRIDS + "columns/text.html": CORE + "columns/text.html",
    GRIDS + "controls/columns.html": CORE + "controls/columns.html",
    GRIDS + "filters/chips.html": CORE + "filters/chips.html",
    GRIDS + "filters/filters.html": CORE + "filters/filters.html",
}
# Mage-OS and Magento ship different copyright headers on otherwise identical templates.
HEADER = re.compile(r"\A\s*<!--.*?-->\s*", re.S)


def module_ui(magento):
    for candidate in ("app/code/Magento/Ui", "vendor/mage-os/module-ui", "vendor/magento/module-ui"):
        if (magento / candidate).is_dir():
            return magento / candidate
    sys.exit(f"Magento_Ui not found under {magento}")


def body(path):
    return HEADER.sub("", path.read_text(), count=1)


def main():
    ui = module_ui(Path(os.environ["MAGENTO_ROOT"]))
    update = sys.argv[1:] == ["--update"]
    changed = False
    for fork, core in FORKS.items():
        if not (ROOT / fork).is_file():
            sys.exit(f"Missing fork {fork}; remove it from dev/forks.py if it was dropped.")
        current = body(ui / core)
        baseline = BASELINE / core
        if update:
            baseline.parent.mkdir(parents=True, exist_ok=True)
            baseline.write_text(current)
            continue
        recorded = baseline.read_text()
        if recorded != current:
            changed = True
            print(f"Core changed {core} since {fork} was last reviewed.")
            sys.stdout.writelines(difflib.unified_diff(
                recorded.splitlines(True), current.splitlines(True), "reviewed/" + core, "core/" + core
            ))
    if changed:
        sys.exit("Port the core changes into the forks, then run: python3 dev/forks.py --update")


if __name__ == "__main__":
    main()
