/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['underscore', 'jquery'], function (_, $) {
    'use strict';

    return function (Component) {
        return Component.extend({
            defaults: {
                statefull: {
                    recentFilters: true
                }
            },

            initConfig: function () {
                this._super();

                if (this.template === 'ui/grid/filters/filters') {
                    this.template = 'MageOS_AdminUsability/grid/filters/filters';
                }

                return this;
            },

            initObservable: function () {
                return this._super().track({
                    filterQuery: '',
                    recentFilters: []
                });
            },

            apply: function () {
                var previous = this.applied,
                    changed;

                this._super();
                changed = Object.keys(this.applied).filter(function (key) {
                    return key !== 'placeholder' && !_.isEqual(this.applied[key], previous[key]);
                }, this);
                if (changed.length) {
                    this.recentFilters = _.union(changed, this.recentFilters).slice(0, 3);
                }
                this.filterQuery = '';

                return this;
            },

            cancel: function () {
                this.filterQuery = '';

                return this._super();
            },

            /** Searching the list of fields must never change the draft or the applied criteria. */
            matchesFilter: function (filter) {
                return this.isFilterVisible(filter) &&
                    String(filter.label || '').toLocaleLowerCase().includes(this.filterQuery.trim().toLocaleLowerCase());
            },

            hasManyFilters: function () {
                return !!this.filterQuery || this.elems.filter(this.isFilterVisible, this).length > 5;
            },

            /** Prefer recently used fields, then common identifiers for the current grid. */
            getShortcuts: function () {
                var defaults = ['name', 'title', 'sku', 'identifier', 'increment_id', 'order_increment_id',
                        'email', 'status', 'is_active', 'billing_name', 'created_at'],
                    visible = _.indexBy(this.elems.filter(this.isFilterVisible, this), 'index');

                return _.union(this.recentFilters, defaults, Object.keys(visible)).map(function (index) {
                    return visible[index];
                }).filter(function (field) {
                    return field && field.label;
                }).slice(0, 3);
            },

            focusFilter: function (filter, event) {
                this.filterQuery = filter.label;
                $(event.currentTarget).closest('[data-part="filter-form"]')
                    .find('[data-filter-index]').filter(function () {
                        return this.dataset.filterIndex === filter.index;
                    }).find(':input:visible:enabled').first().trigger('focus');
            }
        });
    };
});
