<?php
declare(strict_types=1);

use Magento\Framework\Config\Dom\UrnResolver;

require getenv('MAGENTO_ROOT') . '/app/autoload.php';
$resolver = new UrnResolver();
libxml_set_external_entity_loader([$resolver, 'registerEntityLoader']);
$count = 0;
foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator(__DIR__ . '/../packages')) as $file) {
    if ($file->getExtension() !== 'xml') {
        continue;
    }
    $xml = new DOMDocument();
    if (!$xml->load($file->getPathname(), LIBXML_NONET)) {
        throw new RuntimeException('Invalid XML in ' . $file);
    }
    $urn = $xml->documentElement->getAttribute('xsi:noNamespaceSchemaLocation');
    if (!$xml->schemaValidate($resolver->getRealPath($urn))) {
        throw new RuntimeException('Invalid schema in ' . $file);
    }
    $count++;
}
echo "$count XML files validated\n";
