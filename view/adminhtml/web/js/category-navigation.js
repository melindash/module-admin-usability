/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
/* global TreeConfig */
define([
    'jquery',
    './category-switcher',
    './category-editor',
    'jquery/jstree/jquery.jstree',
    'domReady!'
], function ($, initSwitcher, initEditor) {
    'use strict';

    return function (config, switcher) {
        var tree = $('#tree-div'),
            editUrl = initSwitcher(switcher),
            current = Number(switcher.dataset.current),
            navigate;

        function select(id, path) {
            var instance = tree.jstree(true);

            current = id;
            if (!instance) {
                return;
            }
            instance.deselect_all(true);

            function reveal() {
                var parent;

                if (current !== id) {
                    return;
                }
                if (instance.get_node(id)) {
                    instance.select_node(id, true);
                    instance.open_node(id);

                    return;
                }
                while (path.length) {
                    parent = instance.get_node(path.shift());
                    if (parent && !instance.is_open(parent)) {
                        instance.open_node(parent, reveal, 0);

                        return;
                    }
                }
            }
            reveal();
        }

        function connect() {
            var addNew = window.addNew;

            // Custom category trees can keep their own navigation and use standard search links.
            if (typeof TreeConfig === 'undefined' || !TreeConfig || !TreeConfig.categoryClick) {
                return;
            }
            navigate = initEditor(switcher, editUrl, select);
            TreeConfig.categoryClick = function (data) {
                if (data.node && Number(data.node.id) !== current) {
                    navigate(Number(data.node.id));
                }
            };
            TreeConfig.selectNode = function () {
                select(current, []);
            };
            if (addNew) {
                window.addNew = function (url, isRoot) {
                    if (isRoot || !current) {
                        return addNew(url, isRoot);
                    }
                    url = url.replace(/store\/\d+\//, '');
                    window.location.assign(url + 'store/' + Number(switcher.dataset.store) + '/parent/' + current);
                };
            }
        }

        if (tree.jstree(true)) {
            connect();
        } else {
            tree.one('ready.jstree', connect);
        }
    };
});
