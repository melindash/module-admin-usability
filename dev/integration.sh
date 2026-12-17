#!/usr/bin/env bash
set -euo pipefail

tests="$(realpath "$(dirname "$0")/Test/Integration")"
paths=("$tests/Common")
case "${1:-}" in
    pilot) ;;
    full) paths+=("$tests/Full") ;;
    *) echo "Usage: MAGENTO_ROOT=/path/to/disposable/checkout bash dev/integration.sh pilot|full" >&2; exit 2 ;;
esac
export ADMIN_EXPERIENCE_SUITE="$1"

cd "${MAGENTO_ROOT:?Set MAGENTO_ROOT to a disposable Mage-OS checkout}/dev/tests/integration"
if [[ ! -f etc/install-config-mysql.php ]]; then
    echo "Configure an isolated test database first. Magento drops and recreates it." >&2
    exit 2
fi
php -d memory_limit=2G ../../../vendor/bin/phpunit -c phpunit.xml.dist \
    --do-not-cache-result --fail-on-empty-test-suite --fail-on-skipped --fail-on-warning "${paths[@]}"
