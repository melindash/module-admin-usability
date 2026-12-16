<?php
declare(strict_types=1);

$root = getenv('MAGENTO_ROOT');
$loader = require $root . '/vendor/autoload.php';
foreach (glob(__DIR__ . '/../packages/*/composer.json') as $file) {
    $package = json_decode(file_get_contents($file), true, flags: JSON_THROW_ON_ERROR);
    foreach ($package['autoload']['psr-4'] as $namespace => $path) {
        $loader->addPsr4($namespace, dirname($file) . '/' . $path);
    }
}
require $root . '/dev/tests/unit/framework/bootstrap.php';
