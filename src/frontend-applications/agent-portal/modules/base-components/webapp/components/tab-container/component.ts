/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { WidgetType } from '../../../../../model/configuration/WidgetType';
import { TabContainerEvent } from '../../../../../modules/base-components/webapp/core/TabContainerEvent';
import { ContextType } from '../../../../../model/ContextType';
import { WidgetConfiguration } from '../../../../../model/configuration/WidgetConfiguration';
import { ActionFactory } from '../../../../../modules/base-components/webapp/core/ActionFactory';
import { KIXModulesService } from '../../../../../modules/base-components/webapp/core/KIXModulesService';
import { TabContainerEventData } from '../../../../../modules/base-components/webapp/core/TabContainerEventData';
import { TranslationService } from '../../../../../modules/translation/webapp/core/TranslationService';
import { ObjectIcon } from '../../../../icon/model/ObjectIcon';
import { ConfiguredWidget } from '../../../../../model/configuration/ConfiguredWidget';
import { ClientStorageService } from '../../core/ClientStorageService';
import { PlaceholderService } from '../../core/PlaceholderService';
import { BrowserUtil } from '../../core/BrowserUtil';
import { AbstractMarkoComponent } from '../../core/AbstractMarkoComponent';

class TabLaneComponent extends AbstractMarkoComponent<ComponentState> {

    private initialTabId: string;
    private tabIcons: Map<string, string | ObjectIcon>;
    private tabTitles: Map<string, string>;
    private hideSidebar: boolean;

    private containerId: string;
    private tabContainerPrefId: string;

    private keyDownEventFunction: () => null;

    public onCreate(input: any): void {
        super.onCreate(input, 'tab-container');
        this.state = new ComponentState(input.tabWidgets);
        this.tabTitles = new Map();
        this.tabIcons = new Map();

        this.state.tabWidgets = input.tabWidgets ? input.tabWidgets.filter((widget) => widget.configuration) : [];
        this.initialTabId = input.tabId;
        this.state.minimizable = typeof input.minimizable !== 'undefined' ? input.minimizable : true;
        this.state.contextType = input.contextType;
        this.hideSidebar = typeof input.hideSidebar !== 'undefined' ? input.hideSidebar : false;
        this.containerId = input.containerId;
    }

    public async onMount(): Promise<void> {
        await super.onMount();

        this.context.widgetService.setWidgetType('tab-widget', WidgetType.LANE);

        this.tabContainerPrefId = `${this.context?.descriptor?.contextId}-${this.context?.getObjectId()}-${this.containerId}-activetab`;
        const tabId = ClientStorageService.getOption(this.tabContainerPrefId);
        if (this.state.tabWidgets.length) {
            const object = await this.context?.getObject();
            for (const tab of this.state.tabWidgets) {
                const translatedTitle = await TranslationService.translate(tab.configuration?.title);
                const titleWithPlaceholder = await PlaceholderService.getInstance().replacePlaceholders(
                    translatedTitle, object
                );
                this.tabTitles.set(tab.instanceId, titleWithPlaceholder || translatedTitle);
                tab['initials'] = this.getTabInitials(tab.instanceId);
            }

            if (tabId) {
                await this.setActiveTab(this.state.tabWidgets.find((tw) => tw.instanceId === tabId), true);
            }
            if (!this.state.activeTab && this.initialTabId) {
                await this.setActiveTab(this.state.tabWidgets.find((tw) => tw.instanceId === this.initialTabId), true);
            }
            if (!this.state.activeTab) {
                await this.setActiveTab(this.state.tabWidgets[0], true);
            }
        }

        if (this.state.contextType && this.state.contextType === ContextType.DIALOG && !this.hideSidebar) {
            this.setSidebars();
        }

        if (this.state.tabWidgets.length && this.state.activeTab && this.state.tabId) {
            const tab = this.state.tabWidgets.find((tw) => tw.instanceId === this.state.tabId);
            if (tab && tab.instanceId !== this.state.activeTab.instanceId) {
                this.state.activeTab = tab;
            }
        }

        if (this.state.contextType === ContextType.DIALOG) {
            this.keyDownEventFunction = this.keydown.bind(this);
            document.body.addEventListener('keydown', this.keyDownEventFunction, false);
        }

        super.registerEventSubscriber(
            async function (data: TabContainerEventData, eventId: string): Promise<void> {
                if (eventId === TabContainerEvent.CHANGE_TITLE) {
                    const tab = this.state.tabWidgets.find((t) => t.instanceId === data.tabId);
                    if (tab) {
                        const object = await this.context?.getObject();
                        const newTitle = await TranslationService.translate(data.title, object);
                        this.tabTitles.set(tab.instanceId, newTitle);
                        tab['initials'] = this.getTabInitials(tab.instanceId);
                        if (data.icon) {
                            this.tabIcons.set(tab.instanceId, data.icon);
                        }
                        (this as any).setStateDirty('tabWidgets');
                    }
                }
                if (eventId === TabContainerEvent.CHANGE_ICON) {
                    const tab = this.state.tabWidgets.find((t) => t.instanceId === data.tabId);
                    if (tab) {
                        this.tabIcons.set(tab.instanceId, data.icon);
                        (this as any).setStateDirty('tabWidgets');
                    }
                }
                if (eventId === TabContainerEvent.CHANGE_TAB) {
                    const tab = this.state.tabWidgets.find(
                        (t) => t.configuration && t.configuration.widgetId === data.tabId
                    );
                    if (tab) {
                        this.setActiveTab(tab);
                    }
                }
            },
            [
                TabContainerEvent.CHANGE_TITLE,
                TabContainerEvent.CHANGE_ICON,
                TabContainerEvent.CHANGE_TAB
            ]
        );

        this.state.prepared = true;
    }

    public onDestroy(): void {
        super.onDestroy();

        if (this.state.contextType === ContextType.DIALOG && this.keyDownEventFunction) {
            document.body.removeEventListener('keydown', this.keyDownEventFunction, false);
        }
    }

    public async tabClicked(tab: ConfiguredWidget, event: any): Promise<void> {
        event.stopPropagation();
        if (!await BrowserUtil.isTextSelected()) {
            this.state.activeTab = null;
            setTimeout(() => this.setActiveTab(tab), 50);
        }
    }

    public async setActiveTab(tab: ConfiguredWidget, silent?: boolean): Promise<void> {
        this.state.activeTab = tab;
        this.state.activeTabTitle = this.state.activeTab && this.state.activeTab.configuration
            ? this.state.activeTab.configuration.title
            : '';
        if (tab) {
            const object = await this.context?.getObject(this.context?.descriptor.kixObjectTypes[0]);

            this.state.contentActions = await ActionFactory.getInstance().generateActions(
                tab.configuration ? tab.configuration.actions : [], [object], this.contextInstanceId
            );
        }

        ClientStorageService.setOption(this.tabContainerPrefId, this.state.activeTab?.instanceId);

        const root: HTMLElement = (this as any).getEl(this.state.componentId);
        // scroll into view if tab-list (ul) is scrollable (see style.less)
        if (root && window.innerWidth <= 500) {
            const activeTabIndex = this.state.tabWidgets.findIndex(
                (tw) => tw.instanceId === this.state.activeTab.instanceId
            );
            if (activeTabIndex !== -1) {
                const activeTab = root.getElementsByTagName('li').item(activeTabIndex);
                if (activeTab) {
                    BrowserUtil.scrollIntoViewIfNeeded(activeTab, { inline: 'center' });
                }
            }
        }

        if (!silent) {
            (this as any).emit('tabChanged', tab);
        }
    }

    public getWidgetTemplate(): any {
        return this.state.activeTab && this.state.activeTab.configuration
            ? KIXModulesService.getComponentTemplate(this.state.activeTab.configuration.widgetId)
            : undefined;
    }

    private async setSidebars(): Promise<void> {
        const sidebars = await this.context?.getSidebarsRight() || [];
        this.state.hasSidebars = sidebars.length > 0;
    }

    public isActiveTab(tabId: string): boolean {
        return this.state.activeTab && this.state.activeTab.instanceId === tabId;
    }

    public getTitle(tab: WidgetConfiguration): string {
        const title = tab.configuration ? (tab.configuration as WidgetConfiguration).title : '';
        return this.tabTitles.has(tab.instanceId)
            ? this.tabTitles.get(tab.instanceId)
            : title;
    }

    public getIcon(tab: WidgetConfiguration): string | ObjectIcon {
        const icon = tab.configuration ? (tab.configuration as WidgetConfiguration).icon : null;
        return this.tabIcons.has(tab.instanceId)
            ? this.tabIcons.get(tab.instanceId)
            : icon;
    }

    private getTabInitials(instanceId: string): string {
        if (this.tabTitles.has(instanceId)) {
            let title = this.tabTitles.get(instanceId);
            title = title.replace(/\([^()]*\)\s*/, '').trim();
            return title.split(/\s+/).map((n) => n.trim().substring(0, 1).toUpperCase()).join('');
        }
        return null;
    }

    public keydown(event: any): void {
        if (
            this.state.tabWidgets && this.state.tabWidgets.length > 1
            && (event.key === 'ArrowUp' || event.key === 'ArrowDown')
            && event.ctrlKey
        ) {
            const index = this.state.tabWidgets.findIndex((tw) => tw.instanceId === this.state.activeTab.instanceId);
            let nextTab: ConfiguredWidget;

            if (event.key === 'ArrowUp') {
                nextTab = index > 0
                    ? this.state.tabWidgets[index - 1]
                    : this.state.tabWidgets[this.state.tabWidgets.length - 1];
            } else {
                nextTab = index < this.state.tabWidgets.length - 1
                    ? this.state.tabWidgets[index + 1]
                    : this.state.tabWidgets[0];
            }

            this.setActiveTab(nextTab);
        }
    }

    public scrollTabs(left: boolean): void {
        const activeTabIndex = this.state.tabWidgets.findIndex(
            (tab) => tab.configurationId === this.state.activeTab.configurationId);
        let nextIndex: number;
        if (left) {
            nextIndex = activeTabIndex === 0 ? this.state.tabWidgets.length - 1 : activeTabIndex - 1;
        } else {
            nextIndex = activeTabIndex === this.state.tabWidgets.length - 1 ? 0 : activeTabIndex + 1;
        }
        const nextTab = this.state.tabWidgets[nextIndex];
        this.setActiveTab(nextTab);
    }

    public minimizedChanged(minimized: boolean): void {
        this.state.showTabScrollers = !minimized;
    }

    public onInput(input: any): void {
        super.onInput(input);
    }
}

module.exports = TabLaneComponent;
