<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminDrafts\Test\Unit\Console\Command;

use MageOS\AdminDrafts\Console\Command\Purge;
use MageOS\AdminDrafts\Model\ResourceModel\Draft;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Tester\CommandTester;

class PurgeTest extends TestCase
{
    #[DataProvider('scopes')]
    public function testDeletesOnlyTheRequestedDrafts(string $scope, ?string $type): void
    {
        $storage = $this->createMock(Draft::class);
        $storage->expects(self::once())->method('purge')->with(self::identicalTo($type));
        $command = new CommandTester(new Purge($storage));
        self::assertSame(Command::SUCCESS, $command->execute(['scope' => $scope]));
    }

    public static function scopes(): array
    {
        return [
            ['customer', 'customer'],
            ['all', null]
        ];
    }

    public function testUnknownScopeNeverFallsBackToDeletingAll(): void
    {
        $storage = $this->createMock(Draft::class);
        $storage->expects(self::never())->method('purge');
        $command = new CommandTester(new Purge($storage));
        self::assertSame(Command::INVALID, $command->execute(['scope' => 'customers']));
    }

    public function testAFailedDeletionIsNeverReportedAsSuccess(): void
    {
        $storage = $this->createStub(Draft::class);
        $storage->method('purge')->willThrowException(new \RuntimeException('Connection lost'));
        $this->expectExceptionMessage('Connection lost');
        (new CommandTester(new Purge($storage)))->execute(['scope' => 'customer']);
    }
}
