<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminExperience\Test\Integration\Full;

use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;
use MageOS\AdminDrafts\Model\EditorDrafts;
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
        self::assertTrue($drafts->write('cms_page', $scope, '', $writer, 2, json_encode($fields, JSON_THROW_ON_ERROR)));
        self::assertFalse($drafts->write('cms_page', $scope, '', $writer, 1, '[]'));
        self::assertFalse($drafts->write('cms_page', $scope, '', bin2hex(random_bytes(16)), 1, '[]'));

        $this->dispatch($this->uri);
        self::assertSame(200, $this->getResponse()->getHttpResponseCode());
        self::assertStringContainsString('no-store', $this->getResponse()->getHeader('Cache-Control')->getFieldValue());
        $draft = json_decode($this->getResponse()->getBody(), true, flags: JSON_THROW_ON_ERROR);
        self::assertSame($fields, $draft['fields']);

        $receipt = $scope . '.' . $writer . '.' . $draft['version'];
        $this->_objectManager->get(EditorSaves::class)->notify('cms_page', 1, 0, $receipt);
        self::assertSame([], $drafts->read('cms_page', $scope)['fields']);
        self::assertFalse($drafts->write('cms_page', $scope, '', $writer, 3, '[]'));
    }
}
