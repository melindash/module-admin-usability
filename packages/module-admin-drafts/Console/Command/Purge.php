<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminDrafts\Console\Command;

use Magento\Framework\App\CacheInterface;
use MageOS\AdminDrafts\Model\EditorDrafts;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;

/** Remove recovery copies without flushing other application data. */
class Purge extends Command
{
    /**
     * @param CacheInterface $cache
     */
    public function __construct(private readonly CacheInterface $cache)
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
        $tag = match ($input->getArgument('scope')) {
            'customer' => EditorDrafts::CUSTOMER_TAG,
            'all' => EditorDrafts::CACHE_TAG,
            default => null
        };
        if ($tag === null) {
            $output->writeln('<error>Specify customer or all. No recovery copies were deleted.</error>');
            return self::INVALID;
        }
        if (!$this->cache->clean([$tag])) {
            $output->writeln('<error>Could not confirm deletion. Check the cache backend.</error>');
            return self::FAILURE;
        }
        $output->writeln($tag === EditorDrafts::CUSTOMER_TAG
            ? '<info>Customer recovery copies cleared for all admin accounts.</info>'
            : '<info>All admin recovery copies cleared.</info>');
        return self::SUCCESS;
    }
}
