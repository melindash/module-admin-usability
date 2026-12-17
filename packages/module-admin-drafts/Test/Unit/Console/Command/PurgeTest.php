<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminDrafts\Test\Unit\Console\Command;

use Magento\Framework\App\CacheInterface;
use MageOS\AdminDrafts\Console\Command\Purge;
use MageOS\AdminDrafts\Model\EditorDrafts;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Tester\CommandTester;

class PurgeTest extends TestCase
{
    #[DataProvider('scopes')]
    public function testCleansOnlyTheRequestedTag(string $scope, string $tag): void
    {
        $cache = $this->createMock(CacheInterface::class);
        $cache->expects(self::once())->method('clean')->with([$tag])->willReturn(true);
        $command = new CommandTester(new Purge($cache));
        self::assertSame(Command::SUCCESS, $command->execute(['scope' => $scope]));
    }

    public static function scopes(): array
    {
        return [
            ['customer', EditorDrafts::CUSTOMER_TAG],
            ['all', EditorDrafts::CACHE_TAG]
        ];
    }

    public function testUnknownScopeNeverFallsBackToCleaningAll(): void
    {
        $cache = $this->createMock(CacheInterface::class);
        $cache->expects(self::never())->method('clean');
        $command = new CommandTester(new Purge($cache));
        self::assertSame(Command::INVALID, $command->execute(['scope' => 'customers']));
    }

    public function testReportsCacheFailure(): void
    {
        $cache = $this->createMock(CacheInterface::class);
        $cache->expects(self::once())->method('clean')->with([EditorDrafts::CUSTOMER_TAG])->willReturn(false);
        $command = new CommandTester(new Purge($cache));
        self::assertSame(Command::FAILURE, $command->execute(['scope' => 'customer']));
        self::assertStringContainsString('Could not confirm deletion', $command->getDisplay());
    }
}
