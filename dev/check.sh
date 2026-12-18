#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
MAGENTO_ROOT="$(realpath "${MAGENTO_ROOT:?Set MAGENTO_ROOT to a Mage-OS source checkout with dev dependencies}")"
export MAGENTO_ROOT
python3 dev/dependencies.py
python3 dev/forks.py
python3 dev/test_build.py
find packages -name '*.js' -print0 | xargs -0 -n1 node --check
find packages dev -name node_modules -prune -o \( -name '*.php' -o -name '*.phtml' \) -print0 | xargs -0 php -l | sed '/^No syntax errors detected/d'
php dev/schema.php
"$MAGENTO_ROOT/vendor/bin/phpcs" -q --standard=Magento2 --extensions=php,phtml packages dev/Test/Integration
"$MAGENTO_ROOT/vendor/bin/phpunit" -c "$MAGENTO_ROOT/dev/tests/unit/phpunit.xml.dist" \
    --bootstrap dev/bootstrap.php --no-extensions --do-not-cache-result --fail-on-empty-test-suite \
    --fail-on-phpunit-deprecation \
    dev/Test/Unit packages/*/Test/Unit
node dev/browser.cjs
