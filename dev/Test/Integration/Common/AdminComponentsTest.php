<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminExperience\Test\Integration\Common;

use Magento\Catalog\Test\Fixture\Product;
use Magento\Framework\Acl\Builder;
use Magento\Framework\View\Element\UiComponentFactory;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\DataFixture;
use Magento\TestFramework\Fixture\DataFixtureStorageManager;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;
use MageOS\AdminExperienceCore\Model\EditorSaves;
use MageOS\AdminForms\ViewModel\FindFieldButton;
use MageOS\AdminNavigation\Model\RecentLinks;

#[AppArea('adminhtml')]
#[DbIsolation(true)]
class AdminComponentsTest extends AbstractBackendController
{
    /** @var string */
    protected $resource = 'Magento_Catalog::products';

    /** @var string */
    protected $uri = 'backend/catalog/product/index';

    public function testProductGridAndFormMatchInstalledSuite(): void
    {
        $suite = getenv('ADMIN_EXPERIENCE_SUITE');
        self::assertContains($suite, ['pilot', 'full']);
        $full = $suite === 'full';

        $listing = $this->_objectManager->get(UiComponentFactory::class)->create('product_listing');
        $actions = $listing->getComponent('product_columns')->getComponent('actions');
        $actions->prepare();
        self::assertSame(
            $full ? 'MageOS_AdminQuickLook/js/grid/columns/quick-look' : 'MageOS_AdminGrids/js/grid/columns/actions',
            $actions->getConfiguration()['component']
        );
        $mass = $listing->getComponent('listing_top')->getComponent('listing_massaction');
        self::assertSame($full, (bool)$mass->getData('mageosBulkActions'));

        $button = $this->_objectManager->get(FindFieldButton::class)->getButtonData();
        $initializers = $button['data_attribute']['mage-init'];
        self::assertSame('product', $initializers[FindFieldButton::COMPONENT]['type']);
        self::assertSame($full, isset($initializers['MageOS_AdminDrafts/js/form/draft']));
    }

    #[DataFixture(Product::class, ['name' => 'Pilot Product'], as: 'product')]
    public function testRecentEditsRecheckPermissionsAfterSave(): void
    {
        $id = (int)DataFixtureStorageManager::getStorage()->get('product')->getId();
        $saves = $this->_objectManager->get(EditorSaves::class);
        $saves->notify('catalog_product', $id);
        $saves->notify('catalog_product', $id);
        $links = $this->_objectManager->get(RecentLinks::class);
        self::assertSame(['Pilot Product'], array_column($links->getLinks(), 'title'));

        $acl = $this->_objectManager->get(Builder::class)->getAcl();
        $acl->deny($this->_auth->getUser()->getRoles(), $this->resource);
        self::assertSame([], $links->getLinks());
    }
}
