<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminExperience\Test\Integration\Full;

use Magento\Customer\Api\CustomerRepositoryInterface;
use Magento\Customer\Test\Fixture\Customer;
use Magento\Framework\App\Cache\Frontend\Pool;
use Magento\Framework\App\ResourceConnection;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\DataFixture;
use Magento\TestFramework\Fixture\DataFixtureStorageManager;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;
use MageOS\AdminDrafts\Model\EditorDrafts;
use MageOS\AdminDrafts\Model\ResourceModel\Draft;
use MageOS\AdminExperienceCore\Model\EditorSaves;

#[AppArea('adminhtml')]
#[DbIsolation(true)]
class DraftRecoveryTest extends AbstractBackendController
{
    /** @var string */
    protected $resource = 'Magento_Cms::save';

    /** @var string */
    protected $uri = 'backend/admindrafts/draft/index';

    /** @var string */
    protected $httpMethod = 'POST';

    protected function setUp(): void
    {
        parent::setUp();
        $this->getRequest()->setMethod('POST')->setPostValue([
            'operation' => 'read',
            'owner' => $this->_auth->getUser()->getId(),
            'type' => 'cms_page',
            'scope' => bin2hex(random_bytes(32)),
        ]);
    }

    public function testAnotherOwnerCannotRequestDrafts(): void
    {
        $this->getRequest()->setPostValue('owner', (int)$this->_auth->getUser()->getId() + 1);
        $this->dispatch($this->uri);
        self::assertSame(403, $this->getResponse()->getHttpResponseCode());
    }

    public function testCustomerDraftsRequireOptIn(): void
    {
        $this->getRequest()->setPostValue('type', 'customer');
        $this->dispatch($this->uri);
        self::assertSame(403, $this->getResponse()->getHttpResponseCode());
    }

    public function testCmsRecoveryRejectsStaleWritesAndClearsOnSuccessfulSave(): void
    {
        $scope = $this->getRequest()->getPostValue('scope');
        $writer = bin2hex(random_bytes(16));
        $fields = [[
            'key' => 'data.content',
            'before' => '<p>Original</p>',
            'after' => '<div data-content-type="row"><p>Revised</p></div>',
        ]];
        $drafts = $this->_objectManager->get(EditorDrafts::class);
        $signature = $drafts->sign('cms_page', $scope, 1);
        $write = static fn (...$backup) => $drafts->write('cms_page', $scope, 1, $signature, ...$backup);
        self::assertTrue($write('', $writer, 2, json_encode($fields, JSON_THROW_ON_ERROR)));
        self::assertFalse($write('', $writer, 1, '[]'));
        self::assertFalse($write('', bin2hex(random_bytes(16)), 1, '[]'));

        $this->dispatch($this->uri);
        self::assertSame(200, $this->getResponse()->getHttpResponseCode());
        self::assertStringContainsString('no-store', $this->getResponse()->getHeader('Cache-Control')->getFieldValue());
        $draft = json_decode($this->getResponse()->getBody(), true, flags: JSON_THROW_ON_ERROR);
        self::assertSame($fields, $draft['fields']);

        $receipt = $scope . '.' . $writer . '.' . $draft['version'];
        $this->_objectManager->get(EditorSaves::class)->notify('cms_page', 1, 0, $receipt);
        self::assertSame([], $drafts->read('cms_page', $scope)['fields']);
        self::assertFalse($write('', $writer, 3, '[]'));
    }

    public function testDraftsSurviveACacheFlushAndEndWithTheirAdminOrLifetime(): void
    {
        $storage = $this->_objectManager->get(Draft::class);
        $connection = $this->_objectManager->get(ResourceConnection::class)->getConnection();
        $user = (int)$this->_auth->getUser()->getId();
        $storage->save($user, 'kept', 'product', null, 'first');
        $storage->save($user, 'kept', 'product', null, 'second');
        $storage->save($user, 'expired', 'product', null, 'old');
        $table = $connection->getTableName('mageos_admin_draft');
        $connection->update(
            $table,
            ['updated_at' => gmdate('Y-m-d H:i:s', time() - Draft::LIFETIME)],
            ['draft_key = ?' => 'expired']
        );
        foreach ($this->_objectManager->get(Pool::class) as $frontend) {
            $frontend->clean();
        }
        self::assertSame('second', $storage->load($user, 'kept'));
        self::assertNull($storage->load($user, 'expired'));
        self::assertNull($storage->load($user + 1, 'kept'));

        $storage->deleteExpired();
        $keys = $connection->fetchCol($connection->select()->from($table, 'draft_key'));
        self::assertContains('kept', $keys);
        self::assertNotContains('expired', $keys);

        $connection->delete($connection->getTableName('admin_user'), ['user_id = ?' => $user]);
        self::assertNull($storage->load($user, 'kept'));
    }

    #[DataFixture(Customer::class, as: 'deleted')]
    #[DataFixture(Customer::class, as: 'imported')]
    #[DataFixture(Customer::class, as: 'other')]
    public function testDeletingACustomerRemovesOnlyThatCustomersDrafts(): void
    {
        $storage = $this->_objectManager->get(Draft::class);
        $user = (int)$this->_auth->getUser()->getId();
        $fixtures = DataFixtureStorageManager::getStorage();
        $ids = [];
        foreach (['deleted', 'imported', 'other'] as $name) {
            $ids[$name] = (int)$fixtures->get($name)->getId();
            $storage->save($user, $name, 'customer', $ids[$name], 'x');
        }
        $storage->save($user, 'product', 'product', null, 'x');

        $this->_objectManager->get(CustomerRepositoryInterface::class)->deleteById($ids['deleted']);
        self::assertNull($storage->load($user, 'deleted'));
        // Customer import deletes rows directly, without model events.
        $connection = $this->_objectManager->get(ResourceConnection::class)->getConnection();
        $connection->delete($connection->getTableName('customer_entity'), ['entity_id = ?' => $ids['imported']]);
        self::assertNull($storage->load($user, 'imported'));
        self::assertSame('x', $storage->load($user, 'other'));
        self::assertSame('x', $storage->load($user, 'product'));

        try {
            $storage->save($user, 'deleted', 'customer', $ids['deleted'], 'x');
            self::fail('An open tab recreated the draft of a deleted customer');
        } catch (\Zend_Db_Exception) {
            self::assertNull($storage->load($user, 'deleted'));
        }

        $storage->purge('customer');
        self::assertNull($storage->load($user, 'other'));
        self::assertSame('x', $storage->load($user, 'product'));
        $storage->purge();
        self::assertNull($storage->load($user, 'product'));
    }
}
