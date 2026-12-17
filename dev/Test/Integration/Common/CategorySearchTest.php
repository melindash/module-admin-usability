<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminExperience\Test\Integration\Common;

use Magento\Catalog\Test\Fixture\Category;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\DataFixture;
use Magento\TestFramework\Fixture\DataFixtureStorageManager;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;

#[AppArea('adminhtml')]
#[DbIsolation(true)]
class CategorySearchTest extends AbstractBackendController
{
    /** @var string */
    protected $resource = 'Magento_Catalog::categories';

    /** @var string */
    protected $uri = 'backend/admincategories/category/search';

    /** @var string */
    protected $httpMethod = 'POST';

    #[DataFixture(Category::class, ['name' => 'Pilot Hats', 'is_active' => false], as: 'category')]
    public function testSearchFindsDisabledCategoriesByPostBody(): void
    {
        $id = DataFixtureStorageManager::getStorage()->get('category')->getId();
        $this->getRequest()->setMethod('POST')->setPostValue(['q' => 'Pilot Hats', 'store' => 0]);
        $this->dispatch($this->uri);

        self::assertSame(200, $this->getResponse()->getHttpResponseCode());
        $result = json_decode($this->getResponse()->getBody(), true, flags: JSON_THROW_ON_ERROR);
        self::assertSame([(int)$id], array_column($result['items'], 'id'));
        self::assertFalse($result['more']);
    }

    public function testGetCannotSearchCategories(): void
    {
        $this->getRequest()->setMethod('GET')->setQueryValue('q', 'Default');
        $this->dispatch($this->uri);
        self::assertSame(404, $this->getResponse()->getHttpResponseCode());
    }

    public function testInvalidFormKeyCannotSearchCategories(): void
    {
        $this->getRequest()->setMethod('POST')->setQueryValue('isAjax', '1');
        $this->getRequest()->setPostValue(['q' => 'Default', 'form_key' => 'wrong']);
        $this->dispatch($this->uri);
        $result = json_decode($this->getResponse()->getBody(), true, flags: JSON_THROW_ON_ERROR);
        self::assertTrue($result['error']);
        self::assertArrayNotHasKey('items', $result);
    }
}
