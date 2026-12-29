<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminDrafts\Console\Command;

use MageOS\AdminDrafts\Model\ResourceModel\Draft;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;

/** Permanent removal of recovery copies. */
class Purge extends Command
{
    /**
     * @param Draft $storage
     */
    public function __construct(private readonly Draft $storage)
    {
        parent::__construct('mageos:admin-drafts:purge');
    }

    /**
     * @inheritdoc
     */
    protected function configure(): void
    {
        $this->setDescription('Permanently delete admin recovery copies for every admin account')
            ->addArgument('scope', InputArgument::REQUIRED, 'customer (customer forms only) or all (all forms)');
    }

    /**
     * @inheritdoc
     */
    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $scope = $input->getArgument('scope');
        if (!in_array($scope, ['customer', 'all'], true)) {
            $output->writeln('<error>Specify customer or all. No recovery copies were deleted.</error>');
            return self::INVALID;
        }
        $this->storage->purge($scope === 'customer' ? 'customer' : null);
        $output->writeln($scope === 'customer'
            ? '<info>Customer recovery copies cleared for all admin accounts.</info>'
            : '<info>All admin recovery copies cleared.</info>');
        return self::SUCCESS;
    }
}
