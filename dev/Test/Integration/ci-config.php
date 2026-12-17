<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

// Copy into dev/tests/integration/etc in the disposable platform checkout only.
// The integration framework drops and recreates this database.
$config = require __DIR__ . '/install-config-mysql.php.dist';
unset($config['amqp-host'], $config['amqp-port'], $config['amqp-user'], $config['amqp-password']);

return array_replace($config, [
    'db-host' => '127.0.0.1',
    'db-name' => 'admin_experience_integration',
    'db-user' => 'integration',
    'db-password' => 'integration',
    'opensearch-host' => '127.0.0.1',
    'opensearch-index-prefix' => 'admin_experience_integration',
]);
