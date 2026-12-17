<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCategories\Plugin;

use Magento\Framework\App\Request\Http;
use Magento\Framework\View\Helper\SecureHtmlRenderer;

/** Keep generated listener functions and NodeLists local to their category toolbar. */
class ListenerScope
{
    /**
     * @param Http $request
     */
    public function __construct(private readonly Http $request)
    {
    }

    /**
     * Scope Magento's generated listeners before the renderer applies its CSP processors.
     *
     * @param SecureHtmlRenderer $subject
     * @param string $tagName
     * @param array $attributes
     * @param string|null $content
     * @param bool $textContent
     * @return array|null
     */
    public function beforeRenderTag(
        SecureHtmlRenderer $subject,
        string $tagName,
        array $attributes,
        ?string $content = null,
        bool $textContent = true
    ): ?array {
        if ($tagName !== 'script' || $content === null
            || !str_starts_with(ltrim($content), 'function eventListener')
            || $this->request->getFullActionName() !== 'catalog_category_edit'
            || !preg_match('/^\s*function eventListener([a-zA-Z0-9]+)\s*\(\s*\)/', $content, $matches)
            || !str_contains($content, 'var listenedElement' . $matches[1] . 'Array = document.querySelectorAll(')
        ) {
            return null;
        }

        return [$tagName, $attributes, "(function () {\n" . $content . "\n})();", $textContent];
    }
}
