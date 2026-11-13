/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { SearchService } from '../../core/SearchService';
import { ActionFactory } from '../../../../../modules/base-components/webapp/core/ActionFactory';
import { LabelService } from '../../../../../modules/base-components/webapp/core/LabelService';
import { TranslationService } from '../../../../../modules/translation/webapp/core/TranslationService';
import { SearchEvent } from '../../../model/SearchEvent';
import { IdService } from '../../../../../model/IdService';
import { ObjectPropertyValue } from '../../../../../model/ObjectPropertyValue';
import { FilterCriteria } from '../../../../../model/FilterCriteria';
import { BrowserUtil } from '../../../../base-components/webapp/core/BrowserUtil';
import { TreeHandler, TreeNode, TreeService } from '../../../../base-components/webapp/core/tree';
import { AgentPortalConfiguration } from '../../../../../model/configuration/AgentPortalConfiguration';
import { SysConfigService } from '../../../../sysconfig/webapp/core/SysConfigService';
import { TableFactoryService } from '../../../../table/webapp/core/factory/TableFactoryService';
import { SearchContext } from '../../core/SearchContext';
import { SearchDefinition } from '../../core/SearchDefinition';
import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';
import { ContextService } from '../../../../base-components/webapp/core/ContextService';

class Component extends AbstractMarkoComponent<ComponentState, SearchContext> {

    private managerListenerId: string;

    private keyListenerElement: any;
    private keyListener: any;

    private valueChangedTimeout: any;

    private sortAttributeTreeHandler: TreeHandler;
    private searchDefinition: SearchDefinition;

    public onCreate(input: any): void {
        super.onCreate(input, 'search-criteria-widget');
        this.state = new ComponentState();
        const instanceId = this.context?.getAdditionalInformation('SEARCH_WIDGET_INSTANCE_ID');
        if (instanceId) {
            this.state.instanceId = instanceId;
        } else {
            this.context?.setAdditionalInformation(
                'SEARCH_WIDGET_INSTANCE_ID', IdService.generateDateBasedId(this.state.instanceId)
            );
        }
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Attributes', 'Translatable#Restore Search Template', 'Translatable#Cancel',
            'Translatable#Detailed search results', 'Translatable#Start search',
            'Translatable#New Search', 'Translatable#Edit Search', 'Translatable#Descending:',
            'Translatable#Search Criteria', 'Translatable#Search Sort'
        ]);

        await this.prepareActions();

        this.context.widgetService.updateActions(this.state.instanceId);

        this.keyListenerElement = (this as any).getEl('search-criteria-container');
        if (this.keyListenerElement) {
            this.keyListener = this.keyDown.bind(this);
            //this.keyListenerElement.addEventListener('keydown', this.keyListener, true);
            document.addEventListener('keydown', this.keyListener);
        }


        this.searchDefinition = SearchService.getInstance().getSearchDefinition(
            this.context.descriptor.kixObjectTypes[0]
        );
        this.state.manager = this.searchDefinition?.createFormManager();
        await this.setTitle();
        await this.initManager();
        await this.initSort();

        this.setCanSearch();
        this.provideCriteria();

        this.managerListenerId = IdService.generateDateBasedId('search-criteria-widget');
        this.state.manager?.registerListener(this.managerListenerId, async () => {
            if (this.valueChangedTimeout) {
                window.clearTimeout(this.valueChangedTimeout);
            }

            this.valueChangedTimeout = setTimeout(() => {
                this.setCanSearch();
                this.provideCriteria();
            }, 100);
        });

        super.registerEventSubscriber(
            async function (data: SearchContext, eventId: string): Promise<void> {
                if (data.instanceId !== this.contextInstanceId) return;

                if (eventId === SearchEvent.SEARCH_DELETED || eventId === SearchEvent.SEARCH_CACHE_CHANGED) {
                    this.initManager();
                    this.initSort();
                }
                this.setTitle();
                if (eventId === SearchEvent.SHOW_CRITERIA) {
                    const groupComponent = (this as any).getComponent(this.state.instanceId);
                    if (groupComponent) {
                        groupComponent.setMinizedState(false);
                    }
                }
                if (eventId === SearchEvent.CALL_SEARCH) {
                    await this.search();
                }
            },
            [
                SearchEvent.SAVE_SEARCH_FINISHED,
                SearchEvent.SEARCH_DELETED,
                SearchEvent.SEARCH_CACHE_CHANGED,
                SearchEvent.SHOW_CRITERIA,
                SearchEvent.CALL_SEARCH
            ]
        );

        const groupComponent = (this as any).getComponent(this.state.instanceId);
        if (groupComponent) {
            groupComponent.setMinizedState(false);
        }
    }

    private setCanSearch(): void {
        const values = this.state.manager.getValues();
        this.state.canSearch = values.length > 0;
    }

    private provideCriteria(): void {
        const criteria: FilterCriteria[] = [];
        const values = this.state.manager.getValues();
        for (const v of values) {
            criteria.push(this.searchDefinition.getFilterCriteria(v));
        }

        this.context?.getSearchCache()?.setCriteria(criteria);
    }

    public onDestroy(): void {
        super.onDestroy();

        this.state.manager?.unregisterListener(this.managerListenerId);

        if (this.keyListenerElement) {
            document.removeEventListener('keydown', this.keyListener);
        }

        if (this.sortAttributeTreeHandler && this.state.sortTreeId) {
            TreeService.getInstance().removeTreeHandler(this.state.sortTreeId);
        }
    }

    private async initManager(): Promise<void> {
        this.state.manager?.reset();

        const cache = this.context?.getSearchCache();

        if (this.state.manager && Array.isArray(cache?.criteria) && cache?.criteria.length) {
            for (const criteria of cache.criteria) {
                this.state.manager?.setValue(
                    new ObjectPropertyValue(criteria.property, criteria.operator, criteria.value)
                );
            }
        } else {
            await this.setDefaults();
        }

        const dynamicFormComponent = (this as any).getComponent('search-criteria-dynamic-form');
        if (dynamicFormComponent) {
            dynamicFormComponent.updateValues();
        }
    }

    private async initSort(): Promise<void> {
        const cache = this.context?.getSearchCache();

        this.state.sortAttribute = cache?.sortAttribute;
        this.state.sortDescending = cache?.sortDescending;

        let sortAttributeNodes = [];
        if (this.state.manager) {
            sortAttributeNodes = await this.state.manager.getSortAttributeTree();
        }

        if (Array.isArray(sortAttributeNodes) && sortAttributeNodes.length) {
            if (!this.sortAttributeTreeHandler) {
                this.state.sortTreeId = IdService.generateDateBasedId('search-sort-attribute-');
                this.sortAttributeTreeHandler = new TreeHandler(null, null, null, false);
                TreeService.getInstance().registerTreeHandler(this.state.sortTreeId, this.sortAttributeTreeHandler);
            }
            this.sortAttributeTreeHandler.setTree(sortAttributeNodes);
            if (this.state.sortAttribute) {
                const node = sortAttributeNodes.find((n) => n.id === this.state.sortAttribute);
                if (node) {
                    this.sortAttributeTreeHandler.setSelection([node], true, true, true);
                }
            }
        }
    }

    private async prepareActions(): Promise<void> {
        this.state.contentActions = await ActionFactory.getInstance().generateActions(
            ['save-search-action', 'save-user-default-search-action', 'delete-search-action'], null,
            this.context?.instanceId
        );
    }

    public async search(): Promise<void> {
        const hint = await TranslationService.translate('Translatable#Search');
        BrowserUtil.toggleLoadingShield('SEARCH_CRITERIA_SHIELD', true, hint);
        const cache = this.context?.getSearchCache();
        if (cache) {
            this.context?.setSortOrder(cache.objectType, cache.sortAttribute, cache.sortDescending, false);
            TableFactoryService.getInstance().resetFilterOfContextTables(this.context?.contextId, cache.objectType);
        }
        await SearchService.getInstance().searchObjects(this.context?.getSearchCache(), this.context);
        BrowserUtil.toggleLoadingShield('SEARCH_CRITERIA_SHIELD', false);

        const agentPortalConfig = await SysConfigService.getInstance()
            .getPortalConfiguration<AgentPortalConfiguration>();
        const groupComponent = (this as any).getComponent(this.state.instanceId);
        if (agentPortalConfig.minimizeSearchCriteriaWidget && groupComponent) {
            groupComponent.setMinizedState(true);
        }
    }

    public sortAttributeChanged(nodes: TreeNode[]): void {
        this.state.sortAttribute = nodes.length ? nodes[0].id : null;
        const searchCache = this.context?.getSearchCache();
        if (searchCache) {
            searchCache.sortAttribute = this.state.sortAttribute;
        }
    }

    public sortDescendingChanged(event: any): void {
        this.state.sortDescending = event.target.checked;
        const searchCache = this.context?.getSearchCache();
        if (searchCache) {
            searchCache.sortDescending = this.state.sortDescending;
        }
    }

    public resetSearch(): void {
        this.context?.resetSearch();
    }

    private async setTitle(): Promise<void> {
        const cache = this.context?.getSearchCache();

        const titleLabel = await TranslationService.translate('Translatable#Selected Search Criteria');
        const searchLabel = await TranslationService.translate('Translatable#Search');
        if (cache.name) {
            const name = cache.userDisplayText ? `(${cache.userDisplayText}) - ${cache.name}` : cache.name;
            this.state.title = `${titleLabel}: (${searchLabel}: ${name})`;
        } else {
            const objectName = await LabelService.getInstance().getObjectName(cache.objectType, true);
            this.state.title = `${titleLabel}: ${objectName}`;
        }
    }

    private async setDefaults(): Promise<void> {
        const cache = this.context?.getSearchCache();
        const searchDefinition = SearchService.getInstance().getSearchDefinition(cache?.objectType);
        const criteria = searchDefinition.getDefaultSearchCriteria();
        if (Array.isArray(criteria)) {
            for (const p of criteria) {
                const operators = await this.state.manager.getOperations(p);
                this.state.manager.setValue(new ObjectPropertyValue(p, operators ? operators[0] : null, null));
            }
        }
    }

    public keyDown(event: any): void {
        if ((event.key === 'Enter') && this.state.canSearch) {
            if (
                this.context.instanceId === ContextService.getInstance().getActiveContext().instanceId &&
                event.target.tagName === 'INPUT'
            ) {
                if (event.preventDefault) {
                    event.preventDefault();
                }
                const isFieldDropdownActive = Array.from(
                    document.getElementsByClassName('form-list-tree')
                ).some((t) => t.checkVisibility());
                if (!isFieldDropdownActive) {
                    this.search();
                }
            }
        }
    }

    public preventDefault(event: KeyboardEvent): void {
        if (event.key === 'Enter') {
            event.preventDefault();
        }
    }

    public onInput(input: any): void {
        super.onInput(input);
    }
}

module.exports = Component;
