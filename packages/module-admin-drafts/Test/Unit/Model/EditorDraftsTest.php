<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminDrafts\Test\Unit\Model;

use MageOS\AdminExperienceCore\Model\EditorSaves;
use MageOS\AdminExperienceCore\Observer\NativeSave;
use MageOS\AdminDrafts\Model\EditorDrafts;
use Magento\Backend\Model\Auth\Session;
use Magento\Framework\App\CacheInterface;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\App\Request\Http;
use Magento\Framework\DataObject;
use Magento\Framework\Event;
use Magento\Framework\Event\Observer;
use Magento\Framework\AuthorizationInterface;
use Magento\Framework\Encryption\EncryptorInterface;
use Magento\Framework\Lock\LockManagerInterface;
use Magento\Framework\Serialize\Serializer\Json;
use Magento\User\Model\User;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\AbstractLogger;
use Psr\Log\NullLogger;

class EditorDraftsTest extends TestCase
{
    private const CHANGES = '[{"key":"data.product.name","before":"Pack","after":"Day pack"}]';

    /** @var EditorDrafts */
    private EditorDrafts $drafts;
    /** @var array */
    private array $cache = [];
    /** @var array */
    private array $tags = [];
    /** @var int */
    private int $admin = 7;
    /** @var string */
    private string $scope;
    /** @var string */
    private string $writer;

    /** @var array<int, array{int, string}> */
    private array $saves = [];
    /** @var string[] */
    private array $configPaths = [];

    /** @var bool */
    private bool $customerEnabled = false;
    /** @var bool */
    private bool $customerAccess = false;

    /** @var bool */
    private bool $lockAvailable = true;

    /** @var array<int, array> */
    private array $logged = [];

    protected function setUp(): void
    {
        $this->scope = hash('sha256', 'product:8:store:1');
        $this->writer = str_repeat('a', 32);
        $user = $this->createStub(User::class);
        $user->method('getId')->willReturnCallback(fn () => $this->admin);
        $session = $this->createStub(Session::class);
        $session->method('__call')->willReturn($user);
        $auth = $this->createStub(AuthorizationInterface::class);
        $auth->method('isAllowed')->willReturnCallback(
            fn ($acl) => $acl === 'Magento_Catalog::products'
                || ($acl === 'Magento_Customer::manage' && $this->customerAccess)
        );
        $cache = $this->createStub(CacheInterface::class);
        $cache->method('load')->willReturnCallback(fn ($key) => $this->cache[$key] ?? false);
        $cache->method('save')->willReturnCallback(function ($value, $key, $tags, $ttl) {
            // EditorDrafts catches \Exception around saves, so check recorded calls after the test instead.
            $this->saves[] = [$ttl, $value];
            $this->tags[$key] = $tags;
            $this->cache[$key] = $value;
            return true;
        });
        $encryptor = $this->createStub(EncryptorInterface::class);
        $encryptor->method('encrypt')->willReturnCallback(static fn ($value) => 'encrypted:' . $value);
        $encryptor->method('decrypt')->willReturnCallback(static fn ($value) => substr($value, 10));
        $locks = $this->createStub(LockManagerInterface::class);
        $locks->method('lock')->willReturnCallback(fn () => $this->lockAvailable);
        $config = $this->createStub(ScopeConfigInterface::class);
        $config->method('isSetFlag')->willReturnCallback(function ($path) {
            $this->configPaths[] = $path;
            return $this->customerEnabled;
        });
        $logged = &$this->logged;
        $logger = new class ($logged) extends AbstractLogger {
            public function __construct(private array &$records)
            {
            }

            public function log($level, \Stringable|string $message, array $context = []): void
            {
                $this->records[] = [$level, (string)$message, $context];
            }
        };
        $this->drafts = new EditorDrafts($session, $auth, $cache, $encryptor, new Json(), $locks, $config, $logger);
    }

    protected function assertPostConditions(): void
    {
        foreach ($this->saves as [$ttl, $value]) {
            self::assertSame(86400, $ttl);
            self::assertStringStartsWith('encrypted:', $value);
        }
        foreach ($this->configPaths as $path) {
            self::assertSame('admin/mageos_drafts/customer_enabled', $path);
        }
    }

    public function testOnlySameAdminAndEditorCanAccessSameStoreAndRecord(): void
    {
        self::assertTrue($this->drafts->allowed('product', 7));
        self::assertFalse($this->drafts->allowed('product', 4));
        self::assertFalse($this->drafts->allowed('customer', 7));
        self::assertFalse($this->drafts->allowed('unrecognized', 7));
        $this->drafts->write('product', $this->scope, '', $this->writer, 1, self::CHANGES);
        self::assertSame('Day pack', $this->drafts->read('product', $this->scope)['fields'][0]['after']);
        self::assertSame([], $this->drafts->read('product', hash('sha256', 'product:8:store:2'))['fields']);
        self::assertSame([], $this->drafts->read('category', $this->scope)['fields']);
        $this->admin = 8;
        self::assertSame([], $this->drafts->read('product', $this->scope)['fields']);
    }

    public function testCustomerRequiresConsentAndPermissionOnEveryRequest(): void
    {
        $this->customerAccess = true;
        self::assertFalse($this->drafts->allowed('customer', 7));
        $this->customerEnabled = true;
        self::assertTrue($this->drafts->allowed('customer', 7));
        self::assertFalse($this->drafts->allowed('customer', 8));
        $this->customerAccess = false;
        self::assertFalse($this->drafts->allowed('customer', 7));
        self::assertTrue($this->drafts->allowed('product', 7));
    }

    public function testOptingOutBlocksReadsOfEarlierCustomerDrafts(): void
    {
        $this->customerEnabled = true;
        $payload = '[{"key":"data.customer.firstname","before":"A","after":"B"}]';
        $this->drafts->write('customer', $this->scope, '', $this->writer, 1, $payload);
        self::assertSame('B', $this->drafts->read('customer', $this->scope)['fields'][0]['after']);
        $this->customerEnabled = false;
        $this->expectException(\InvalidArgumentException::class);
        $this->drafts->read('customer', $this->scope);
    }

    public function testCustomerCopiesHaveAnIndependentDeletionTag(): void
    {
        $this->customerEnabled = true;
        $this->drafts->write('customer', $this->scope, '', $this->writer, 1, '[]');
        $this->drafts->write('product', $this->scope, '', $this->writer, 1, self::CHANGES);
        self::assertSame([
            [EditorDrafts::CACHE_TAG, EditorDrafts::CUSTOMER_TAG],
            [EditorDrafts::CACHE_TAG]
        ], array_values($this->tags));
    }

    public function testCustomerBackupCannotWriteWithoutOptIn(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->drafts->write('customer', $this->scope, '', $this->writer, 1, '[]');
    }

    public function testSaveAndDiscardRejectLateBackupsAndOtherWriters(): void
    {
        $other = str_repeat('b', 32);
        self::assertTrue($this->drafts->write('product', $this->scope, '', $this->writer, 2, self::CHANGES));
        self::assertFalse($this->drafts->write('product', $this->scope, '', $this->writer, 1, '[]'));
        self::assertFalse($this->drafts->write('product', $this->scope, '', $other, 1, '[]'));
        $base = $this->drafts->read('product', $this->scope)['version'];
        self::assertTrue($this->drafts->write('product', $this->scope, $base, $other, 2, self::CHANGES));
        $this->drafts->finish('product', $this->scope . '.' . $this->writer . '.');
        self::assertNotEmpty($this->drafts->read('product', $this->scope)['fields']);
        $this->drafts->finish('product', $this->scope . '.' . $other . '.' . $base);
        self::assertSame([], $this->drafts->read('product', $this->scope)['fields']);
        self::assertFalse($this->drafts->write('product', $this->scope, $base, $other, 3, self::CHANGES));
    }

    public function testCustomerDraftFinalizesOnFormSuccessWithoutNavigation(): void
    {
        $request = $this->createStub(Http::class);
        $request->method('getFullActionName')->willReturn(
            'customer_index_inlineEdit',
            'customer_index_save',
            'customer_index_save'
        );
        $request->method('getPostValue')->willReturn('receipt');
        $drafts = $this->createPartialMock(EditorDrafts::class, ['finish']);
        $drafts->expects(self::once())->method('finish')->with('customer', 'receipt');
        $observer = new NativeSave($request, new EditorSaves(new NullLogger(), [$drafts]));
        $customer = new DataObject(['id' => 42]);
        $commit = new Event(['name' => 'customer_save_commit_after', 'data_object' => $customer]);
        $success = new Event(['name' => 'adminhtml_customer_save_after', 'customer' => $customer]);
        foreach ([$commit, $commit, $success] as $event) {
            $observer->execute(new Observer(['event' => $event]));
        }
    }

    public function testOnlyTheFullSaveWithItsOwnReceiptFinishesAProductDraft(): void
    {
        $this->drafts->write('product', $this->scope, '', $this->writer, 1, self::CHANGES);
        $receipt = $this->scope . '.' . $this->writer . '.';
        $this->drafts->afterSave('catalog_product', 8, 1, null);
        $this->drafts->afterSave('catalog_category', 8, 1, $receipt);
        self::assertNotEmpty($this->drafts->read('product', $this->scope)['fields']);
        $this->drafts->afterSave('catalog_product', 8, 1, $receipt);
        self::assertSame([], $this->drafts->read('product', $this->scope)['fields']);
    }

    public function testAFailedClearAfterSaveIsLoggedWithoutBlockingTheSave(): void
    {
        $this->drafts->write('product', $this->scope, '', $this->writer, 1, self::CHANGES);
        $this->lockAvailable = false;
        $this->drafts->afterSave('catalog_product', 8, 1, $this->scope . '.' . $this->writer . '.');
        self::assertSame([[
            'warning', 'Admin draft could not be cleared after save.', ['exception_type' => \RuntimeException::class]
        ]], $this->logged);
    }

    public function testNoDraftSurvivesItsLifetimeEvenIfTheCacheReturnsIt(): void
    {
        $this->drafts->write('product', $this->scope, '', $this->writer, 1, self::CHANGES);
        $this->cache[array_key_first($this->cache)] = 'encrypted:{"time":1,"fields":[{"after":"expired"}]}';
        self::assertSame([], $this->drafts->read('product', $this->scope)['fields']);
    }

    public function testLargePageAndBlockContentRetainsMarkupAndDirectives(): void
    {
        $layout = '<div data-content-type="text">' . str_repeat('<p>New arrivals</p>', 4000)
            . '{{media url="summer.jpg"}}</div>';
        $rows = [
            ['key' => 'data.title', 'before' => 'Sale', 'after' => 'Summer'],
            ['key' => 'data.content', 'before' => '<p>First</p>', 'after' => $layout]
        ];
        foreach (['cms_page', 'cms_block'] as $type) {
            $this->drafts->write($type, $this->scope, '', $this->writer, 1, (new Json())->serialize($rows));
            self::assertSame($rows, $this->drafts->read($type, $this->scope)['fields']);
        }
    }

    public static function invalidPayloads(): array
    {
        return [
            ['customer', '[{"key":"data.customer.dob","before":"","after":"2001-01-01"}]'],
            ['customer', '[{"key":"data.customer.address","before":"","after":"private"}]'],
            ['product', '[{"key":"data.product.api_token","before":"","after":"x"}]'],
            ['cms_page', '[{"key":"data.title","before":"","after":[]}]'],
            ['product', '[{"key":"data.product.name","before":"","after":"x","extra":"data"}]'],
            ['cms_block', '[{"key":"data.content","before":"","after":1}]'],
            ['cms_page', '[{"key":"data.content","before":"","after":"one"},'
                . '{"key":"data.content","before":"","after":"two"}]'],
            ['cms_block', '[{"key":"data.title","before":"","after":"' . str_repeat('x', 49153) . '"}]'],
            ['cms_page', '[{"key":"data.content","before":"","after":"' . str_repeat('x', 1048576) . '"}]'],
            ['category', '[{"key":"data.name","before":"","after":"' . str_repeat('x', 49152) . '"}]'],
            ['category', '[{"key":"data.name"']
        ];
    }

    #[DataProvider('invalidPayloads')]
    public function testRejectsSensitiveOrMalformedFields(string $type, string $payload): void
    {
        $this->customerEnabled = true;
        $this->expectException(\InvalidArgumentException::class);
        $this->drafts->write($type, $this->scope, '', $this->writer, 1, $payload);
    }
}
