/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractAction } from '../modules/base-components/webapp/core/AbstractAction';
import { AdditionalContextInformation } from '../modules/base-components/webapp/core/AdditionalContextInformation';
import { SessionAPIClient } from '../api-client/session/Session';
import { ClientStorageService } from '../modules/base-components/webapp/core/ClientStorageService';
import { ContextEvents } from '../modules/base-components/webapp/core/ContextEvents';
import { ContextService } from '../modules/base-components/webapp/core/ContextService';
import { EventService } from '../modules/base-components/webapp/core/EventService';
import { FilterUtil } from '../modules/base-components/webapp/core/FilterUtil';
import { IContextListener } from '../modules/base-components/webapp/core/IContextListener';
import { IEventSubscriber } from '../modules/base-components/webapp/core/IEventSubscriber';
import { KIXObjectService } from '../modules/base-components/webapp/core/KIXObjectService';
import { ObjectIcon } from '../modules/icon/model/ObjectIcon';
import { TranslationService } from '../modules/translation/webapp/core/TranslationService';
import { AgentService } from '../modules/user/webapp/core/AgentService';
import { ConfiguredWidget } from './configuration/ConfiguredWidget';
import { ContextConfiguration } from './configuration/ContextConfiguration';
import { TableConfiguration } from './configuration/TableConfiguration';
import { WidgetConfiguration } from './configuration/WidgetConfiguration';
import { WidgetType } from './configuration/WidgetType';
import { ContextDescriptor } from './ContextDescriptor';
import { ContextExtension } from './ContextExtension';
import { ContextFormManager } from './ContextFormManager';
import { ContextMode } from './ContextMode';
import { ContextPreference } from './ContextPreference';
import { ContextStorageManager } from './ContextStorageManager';
import { FilterCriteria } from './FilterCriteria';
import { IdService } from './IdService';
import { KIXObject } from './kix/KIXObject';
import { KIXObjectType } from './kix/KIXObjectType';
import { KIXObjectLoadingOptions } from './KIXObjectLoadingOptions';
import { KIXObjectSpecificLoadingOptions } from './KIXObjectSpecificLoadingOptions';
import { WidgetService } from '../modules/base-components/webapp/core/WidgetService';
import { LoadingOptionsUtil } from './LoadingOptionsUtil';
import { ApplicationEvent } from '../modules/base-components/webapp/core/ApplicationEvent';
import { BrowserUtil } from '../modules/base-components/webapp/core/BrowserUtil';
import { KIXObjectProperty } from './kix/KIXObjectProperty';
import { CalendarConfiguration } from '../modules/calendar/webapp/core/CalendarConfiguration';
import { ConfigurationType } from './configuration/ConfigurationType';

export abstract class Context {

    protected listeners: Map<string, IContextListener> = new Map();

    public explorerMinimizedStates: Map<string, boolean> = new Map();
    public explorerBarExpanded: boolean = true;

    public contextId: string;

    public lastScrollPosition: number;

    private dialogSubscriberId: string = null;
    protected additionalInformation: Map<string, any> = new Map();

    protected objectLists: Map<KIXObjectType | string, KIXObject[]> = new Map();
    protected filteredObjectLists: Map<KIXObjectType | string, KIXObject[]> = new Map();
    protected defaultPageSize: number = 20;

    private scrollInformation: [KIXObjectType | string, string | number] = null;
    protected displayText: string;
    protected icon: ObjectIcon | string;

    private contextEventSubscriber: IEventSubscriber;
    private applicationEventSubscriber: IEventSubscriber;

    public contextExtensions: ContextExtension[] = [];

    public initialized: boolean = false;

    protected objectSorts: Map<string, [string, boolean]> = new Map();

    private objectFilter: Map<string, FilterCriteria[]> = new Map();

    private autoRefreshActive: boolean = false;
    private autoRefreshAllowed: boolean = false;
    private autoRefreshTimeout: ReturnType<typeof setTimeout> = null;
    private refreshRequired: boolean = false;

    public readonly widgetService: WidgetService = new WidgetService();

    public constructor(
        public descriptor: ContextDescriptor,
        protected objectId: string | number = null,
        protected configuration: ContextConfiguration = null,
        public instanceId?: string,
        protected formManager?: ContextFormManager,
        protected storageManager?: ContextStorageManager
    ) {
        if (configuration) {
            this.setConfiguration(configuration);
        }

        if (!instanceId) {
            this.instanceId = IdService.generateDateBasedId();
        }

        const extensions = ContextService?.getInstance()?.getContextExtensions(descriptor?.contextId);
        if (Array.isArray(extensions)) {
            this.contextExtensions = extensions.map((e) => new e());
        }

        if (!formManager) {
            this.formManager = new ContextFormManager(this);
        } else {
            this.formManager.setContext(this);
        }

        if (!storageManager) {
            this.storageManager = new ContextStorageManager(this);
        } else {
            this.storageManager.setContext(this);
        }

        this.contextId = descriptor?.contextId;
    }

    private reloadRelevantObjectLists(widgets: ConfiguredWidget[]): void {
        const objectTypes = [];
        widgets?.forEach((w) => {
            const objectType = this.getObjectTypeFromConfig(w.configuration);
            if (objectType && !objectTypes.some((ot) => ot === objectType)) {
                objectTypes.push(objectType);
            }
        });
        if (objectTypes.length) {
            this.configuration.tableWidgetInstanceIds.forEach((mapping) => {
                if (Array.isArray(mapping) && objectTypes.some((ot) => ot === mapping[0])) {
                    this.reloadObjectList(mapping[0]);
                }
            });
        }
    }

    private getObjectTypeFromConfig(config): KIXObjectType {
        let objectType;
        if (config) {
            if (config['objectType']) {
                objectType = config['objectType'];
            } else {
                objectType = this.getObjectTypeFromConfig(config.configuration);
            }
        }
        return objectType;
    }

    public async canRemove(): Promise<boolean> {
        let canRemove = true;

        for (const ext of this.contextExtensions) {
            canRemove = canRemove && await ext.canRemove(this);
        }

        return canRemove;
    }

    public async destroy(): Promise<void> {
        EventService.getInstance().unsubscribe(ContextEvents.CONTEXT_UPDATE_REQUIRED, this.contextEventSubscriber);
        EventService.getInstance().unsubscribe(ContextEvents.CONTEXT_USER_WIDGETS_CHANGED, this.contextEventSubscriber);

        await this.formManager?.destroy();

        return;
    }

    public async initContext(urlParams?: URLSearchParams): Promise<void> {
        for (const extension of this.contextExtensions) {
            await extension.initContext(this, urlParams);
        }

        this.subscribeEvents();

        if (urlParams) {
            urlParams.forEach((value: string, key: string) => this.setAdditionalInformation(key, value));
        }

        if (urlParams) {
            await this.update(urlParams);
        }
    }

    private subscribeEvents(): void {
        this.contextEventSubscriber = {
            eventSubscriberId: IdService.generateDateBasedId(this.instanceId + 'ContextEventSubscriber'),
            eventPublished: async (data: any, eventId: string): Promise<void> => {
                const reloadObjectList = eventId === ContextEvents.CONTEXT_USER_WIDGETS_CHANGED
                    && data?.contextId === this.contextId
                    && Array.isArray(data?.widgets)
                    && Array.isArray(this.configuration?.tableWidgetInstanceIds);

                if (reloadObjectList) {
                    this.reloadRelevantObjectLists(data.widgets);
                }

                const contextUpdateRequired = eventId === ContextEvents.CONTEXT_UPDATE_REQUIRED &&
                    data?.instanceId === this.instanceId;
                if (contextUpdateRequired) {
                    this.refreshRequired = true;
                    this.resetAutoRefresh();
                    this.deleteObjectLists();
                }
            },
        };
        EventService.getInstance().subscribe(ContextEvents.CONTEXT_UPDATE_REQUIRED, this.contextEventSubscriber);
        EventService.getInstance().subscribe(ContextEvents.CONTEXT_USER_WIDGETS_CHANGED, this.contextEventSubscriber);

        this.applicationEventSubscriber = {
            eventSubscriberId: IdService.generateDateBasedId(this.instanceId + 'ApplicationEventSubscriber'),
            eventPublished: async (data: any, eventId: string): Promise<void> => {
                const contextRefreshed = eventId === ApplicationEvent.REFRESH_CONTENT &&
                    data === this.instanceId;
                if (contextRefreshed) {
                    this.refreshRequired = false;
                    this.resetAutoRefresh();
                }
            },
        };
        EventService.getInstance().subscribe(ApplicationEvent.REFRESH_CONTENT, this.applicationEventSubscriber);
    }

    public async postInit(): Promise<void> {
        const formId = this.getAdditionalInformation(AdditionalContextInformation.FORM_ID);
        if (formId && !this.formManager.formId) {
            await this.formManager.setFormId(formId);
        }
    }

    public async update(urlParams: URLSearchParams): Promise<void> {
        return;
    }

    public getFormManager(): ContextFormManager {
        return this.formManager;
    }

    public getStorageManager(): ContextStorageManager {
        return this.storageManager;
    }

    public async getUrl(): Promise<string> {
        let url: string = '';
        if (Array.isArray(this.descriptor.urlPaths) && this.descriptor.urlPaths.length) {
            url = this.descriptor.urlPaths[0];
            if (this.descriptor.contextMode === ContextMode.DETAILS) {
                url += `/${this.getObjectId()}`;
            } else if (this.descriptor.contextMode === ContextMode.CREATE) {
                url += '?new';
            }
        }
        return url;
    }

    public async addExtendedUrlParams(url: string): Promise<string> {
        for (const extension of this.contextExtensions) {
            url = await extension.addExtendedUrlParams(url);
        }
        return url;
    }

    public async getAdditionalActions(object?: KIXObject): Promise<AbstractAction[]> {
        let actions: AbstractAction[] = [];
        for (const extension of this.contextExtensions) {
            const extendedActions = await extension.getAdditionalActions(this, object);
            if (Array.isArray(extendedActions)) {
                actions = [...actions, ...extendedActions];
            }
        }
        return actions;
    }

    public async setFormObject(overwrite: boolean = true): Promise<void> {
        return;
    }

    public getIcon(): string | ObjectIcon {
        let icon = this.icon;
        if (!icon) {
            icon = this.getAdditionalInformation(AdditionalContextInformation.ICON);
        }

        if (!icon) {
            icon = this.descriptor.icon;
        }

        return icon;
    }

    public setIcon(icon: ObjectIcon | string): void {
        this.icon = icon;
        EventService.getInstance().publish(ContextEvents.CONTEXT_ICON_CHANGED, this);
    }

    public async getDisplayText(): Promise<string> {
        let displayText = this.displayText;
        if (!displayText) {
            displayText = this.getAdditionalInformation(AdditionalContextInformation.DISPLAY_TEXT);
        }
        if (!displayText) {
            displayText = this.descriptor.displayText;
        }

        return await TranslationService.translate(displayText);
    }

    public setDisplayText(text: string): void {
        this.displayText = text;
        EventService.getInstance().publish(ContextEvents.CONTEXT_DISPLAY_TEXT_CHANGED, this);
    }

    public getAdditionalInformation(key: string): any {
        return this.additionalInformation.get(key);
    }

    public getConfiguration(): ContextConfiguration {
        return this.configuration;
    }

    public setConfiguration(configuration: ContextConfiguration): void {
        this.configuration = configuration;
    }

    public setAdditionalInformation(key: string, value: any): void {
        this.additionalInformation.set(key, value);
        this.listeners.forEach((l) => l.additionalInformationChanged(key, value));
    }

    public resetAdditionalInformation(keepFormId: boolean = true): void {
        const newInformations = new Map();
        if (keepFormId && this.additionalInformation.has(AdditionalContextInformation.FORM_ID)) {
            newInformations.set(
                AdditionalContextInformation.FORM_ID,
                this.additionalInformation.get(AdditionalContextInformation.FORM_ID)
            );
        }
        this.additionalInformation = newInformations;
    }

    public setDialogSubscriberId(subscriberId: string): void {
        this.dialogSubscriberId = subscriberId;
    }

    public getDialogSubscriberId(): string {
        return this.dialogSubscriberId;
    }

    public async getObjectList<T = KIXObject>(objectType: KIXObjectType | string, limit?: number): Promise<T[]> {
        if (!objectType) {
            const values = this.objectLists.values();
            const list = values.next();
            return list.value;
        }

        if (!this.hasObjectList(objectType)) {
            await this.reloadObjectList(objectType, undefined, limit);
        }

        return this.objectLists.get(objectType) as any[];
    }

    public hasObjectList(objectType: KIXObjectType | string): boolean {
        return this.objectLists.has(objectType);
    }

    public setObjectList(objectType: KIXObjectType | string, objectList: KIXObject[], silent?: boolean): void {
        this.objectLists.set(objectType, objectList);
        if (!silent) {
            this.listeners.forEach((l) => l.objectListChanged(objectType, objectList));
        }
    }

    public deleteObjectList(objectType: KIXObjectType | string): void {
        if (this.objectLists.has(objectType)) {
            this.objectLists.delete(objectType);
            this.listeners.forEach((l) => l.objectListChanged(objectType, []));
        }
    }

    public deleteObjectLists(): void {
        this.objectLists.clear();
    }

    public async setObjectId(objectId: string | number, objectType: KIXObjectType | string): Promise<void> {
        this.objectId = objectId;
        this.getObject(objectType, true);
    }

    public getObjectId(): string | number {
        return this.objectId;
    }

    public getFilteredObjectList<T extends KIXObject = KIXObject>(objectType: KIXObjectType | string): T[] {
        return this.filteredObjectLists.get(objectType) as any[];
    }

    public setFilteredObjectList(
        objectType: KIXObjectType | string, filteredObjectList: KIXObject[], silent: boolean = false
    ): void {
        this.filteredObjectLists.set(objectType, filteredObjectList);
        if (!silent) {
            this.listeners.forEach((l) => l.filteredObjectListChanged(objectType, filteredObjectList));
        }
    }

    public registerListener(listenerId: string, listener: IContextListener): void {
        if (listenerId) {
            this.listeners.set(listenerId, listener);
        }
    }

    public unregisterListener(listenerId: string): void {
        if (this.listeners.has(listenerId)) {
            this.listeners.delete(listenerId);
        }
    }

    public async getLanes(show: boolean = false): Promise<ConfiguredWidget[]> {
        let lanes = this.configuration.lanes;

        if (show) {
            lanes = lanes.filter(
                (l) => this.configuration.lanes.findIndex((lid) => l.instanceId === lid.instanceId) !== -1
            );
        }

        const allowedWidgets = await this.filterAllowedWidgets(lanes);
        return allowedWidgets;
    }

    public async getContent(show: boolean = false): Promise<ConfiguredWidget[]> {
        let content = this.configuration.content;

        if (show && content) {
            content = content.filter(
                (l) => this.configuration.content.findIndex((cid) => l.instanceId === cid.instanceId) !== -1
            );
        }

        let userWidgets = [];
        if (this.configuration.customizable) {
            userWidgets = await this.getUserWidgetList('content');
        }
        const widgets = this.mergeWidgetLists(content, userWidgets);

        const allowedWidgets = await this.filterAllowedWidgets(widgets);
        return allowedWidgets;
    }

    public async getSidebarsLeft(show: boolean = false): Promise<ConfiguredWidget[]> {
        let sidebarsLeft = this.configuration.explorer;

        if (show && sidebarsLeft) {
            sidebarsLeft = sidebarsLeft.filter((sb) => {
                const storedMinimized = ClientStorageService.getOption(`${sb.instanceId}-minimized`);
                if (typeof storedMinimized !== 'undefined' && storedMinimized !== null) {
                    return !BrowserUtil.isBooleanTrue(storedMinimized);
                }
                return !sb.configuration.minimized;
            });
        }

        const allowedWidgets = await this.filterAllowedWidgets(sidebarsLeft);
        return allowedWidgets;
    }

    public async getSidebarsRight(show: boolean = false): Promise<ConfiguredWidget[]> {
        let sidebarsRight = this.configuration.sidebars;

        if (show && sidebarsRight) {
            sidebarsRight = sidebarsRight.filter((sb) => {
                const storedMinimized = ClientStorageService.getOption(`${sb.instanceId}-minimized`);
                if (typeof storedMinimized !== 'undefined' && storedMinimized !== null) {
                    return !BrowserUtil.isBooleanTrue(storedMinimized);
                }
                return !sb.configuration.minimized;
            });
        }

        const allowedWidgets = await this.filterAllowedWidgets(sidebarsRight);
        return allowedWidgets;
    }

    private async filterAllowedWidgets(widgets: ConfiguredWidget[] = []): Promise<ConfiguredWidget[]> {
        const allowedWidgets: ConfiguredWidget[] = [];
        for (const widget of widgets) {
            let allowedPermissions = true;
            if (widget.permissions?.length) {
                allowedPermissions = await SessionAPIClient.checkPermissions(
                    widget.permissions
                );
            }

            if (!allowedPermissions) {
                continue;
            }

            let allowedRoles = true;
            if (widget.roleIds?.length) {
                const currentUser = await AgentService.getInstance().getCurrentUser();
                allowedRoles = AgentService.userHasRole(widget.roleIds, currentUser);
            }

            if (!allowedRoles) {
                continue;
            }

            let allowedConditions = true;
            if (widget.conditions?.length) {
                const object = await this.getObject();
                allowedConditions = await FilterUtil.checkCriteriaByPropertyValue(widget.conditions, object);
            }

            if (allowedConditions) {
                allowedWidgets.push(widget);
            }
        }
        return allowedWidgets;
    }

    private async getUserWidgetList(contextWidgetList: string): Promise<Array<string | ConfiguredWidget>> {
        let widgets: ConfiguredWidget[] = [];
        if (this.configuration?.customizable) {
            const currentUser = await AgentService.getInstance().getCurrentUser();
            const widgetListPreference = currentUser.Preferences.find((p) => p.ID === 'ContextWidgetLists');
            if (widgetListPreference && widgetListPreference.Value) {
                try {
                    const value = JSON.parse(widgetListPreference.Value);
                    const contextLists = value[this.descriptor.contextId];
                    if (contextLists) {
                        widgets = contextLists[contextWidgetList] || [];
                    }
                } catch (error) {
                    console.error(error);
                }
            }
        }

        return widgets;
    }

    private mergeWidgetLists(
        contextWidgets: ConfiguredWidget[], userWidgets: Array<string | ConfiguredWidget> = []
    ): ConfiguredWidget[] {
        const widgets: ConfiguredWidget[] = userWidgets.length ? [] : contextWidgets;

        userWidgets.forEach((w) => {
            if (typeof w === 'string') {
                const widget = contextWidgets.find((cw) => cw.instanceId === w);
                if (widget) {
                    widgets.push(widget);
                }
            } else {
                widgets.push(w);
            }
        });

        return widgets;
    }

    public toggleSidebar(open: boolean = false, left: boolean = false, setOption: boolean = true): void {
        if (setOption) {
            ClientStorageService.setOption(
                `${this.configuration.id}-context-opened-sidebar-${left ? 'left' : 'right'}`,
                open.toString()
            );
        }
        this.listeners.forEach((l) => left ? l.sidebarLeftToggled() : l.sidebarRightToggled());
    }

    public isSidebarOpen(left: boolean = false): boolean {
        const option = ClientStorageService.getOption(`${this.configuration.id}-context-opened-sidebar-${left ? 'left' : 'right'}`);
        if (option && (option === 'false' || option === '0')) {
            return false;
        }
        return true;
    }

    public async getConfiguredWidget(instanceId: string): Promise<ConfiguredWidget> {
        let configuration: ConfiguredWidget;

        if (this.configuration) {
            configuration = await this.getUserWidgetConfiguration(instanceId);

            if (!configuration) {
                configuration = this.configuration.explorer.find((e) => e.instanceId === instanceId);
            }

            if (!configuration) {
                configuration = this.configuration.sidebars.find((e) => e.instanceId === instanceId);
            }

            if (!configuration) {
                configuration = this.configuration.overlays.find((o) => o.instanceId === instanceId);
            }

            if (!configuration) {
                configuration = this.configuration.lanes.find((lw) => lw.instanceId === instanceId);
            }

            if (!configuration) {
                configuration = this.configuration.content.find((cw) => cw.instanceId === instanceId);
            }

            if (!configuration) {
                configuration = this.configuration.others.find((cw) => cw.instanceId === instanceId);
            }
        }

        if (configuration?.permissions?.length) {
            const allowed = await SessionAPIClient.checkPermissions(configuration.permissions);
            if (!allowed) {
                return null;
            }
        }

        if (configuration?.roleIds?.length) {
            const currentUser = await AgentService.getInstance().getCurrentUser();
            const allowed = AgentService.userHasRole(configuration.roleIds, currentUser);
            if (!allowed) {
                return null;
            }
        }

        if (configuration?.conditions?.length) {
            const object = await this.getObject();
            const allowed = await FilterUtil.checkCriteriaByPropertyValue(configuration.conditions, object);
            if (!allowed) {
                return null;
            }
        }

        return configuration;
    }

    private async getUserWidgetConfiguration(instanceId: string): Promise<ConfiguredWidget> {
        let widget: ConfiguredWidget;

        if (this.configuration?.customizable) {
            const currentUser = await AgentService.getInstance().getCurrentUser();
            const widgetListPreference = currentUser.Preferences.find((p) => p.ID === 'ContextWidgetLists');
            if (widgetListPreference && widgetListPreference.Value) {
                const value = JSON.parse(widgetListPreference.Value);
                const contextLists = value[this.descriptor.contextId];
                if (contextLists) {
                    for (const contextWidgetList in contextLists) {
                        if (Array.isArray(contextLists[contextWidgetList])) {
                            const widgets: Array<string | ConfiguredWidget> = contextLists[contextWidgetList];

                            widget = widgets
                                .filter((w) => typeof w !== 'string')
                                .map((w): ConfiguredWidget => w as ConfiguredWidget)
                                .find((w) => w.instanceId === instanceId);

                            if (widget) {
                                break;
                            }
                        }
                    }
                }
            }
        }

        return widget;
    }

    public async getWidgetConfiguration<T = WidgetConfiguration>(instanceId: string): Promise<T> {
        const configuredWidget = await this.getConfiguredWidget(instanceId);
        return configuredWidget ? configuredWidget.configuration as any : null;
    }

    public getContextSpecificWidgetType(instanceId: string): WidgetType {
        let widgetType: WidgetType;

        if (this.configuration) {
            const sidebarRight = this.configuration.sidebars.find((sw) => sw.instanceId === instanceId);
            widgetType = sidebarRight ? WidgetType.SIDEBAR : undefined;

            if (!widgetType) {
                const sidebarLeft = this.configuration.explorer.find((ex) => ex.instanceId === instanceId);
                widgetType = sidebarLeft ? WidgetType.SIDEBAR : undefined;
            }

            if (!widgetType) {
                const overlay = this.configuration.overlays.find((ow) => ow.instanceId === instanceId);
                widgetType = overlay ? WidgetType.OVERLAY : undefined;
            }

            if (!widgetType) {
                const laneWidget = this.configuration.lanes.find((lw) => lw.instanceId === instanceId);
                widgetType = laneWidget ? WidgetType.LANE : undefined;
            }
        }

        return widgetType;
    }

    public async getObject<O extends KIXObject>(
        objectType: KIXObjectType | string = null, reload: boolean = false, changedProperties?: string[]
    ): Promise<O> {
        let object;
        if (objectType) {
            const objectId = this.getObjectId();
            if (objectId) {
                const objects = await KIXObjectService.loadObjects(objectType, [objectId]);
                object = objects && objects.length ? objects[0] : null;
            }
        }
        return object;
    }

    public provideScrollInformation(objectType: KIXObjectType | string, objectId: string | number): void {
        this.scrollInformation = [objectType, objectId];

        this.listeners.forEach((l) => l.scrollInformationChanged(this.scrollInformation[0], this.scrollInformation[1]));
    }

    public async reloadObjectList(
        objectType: KIXObjectType | string, silent: boolean = false, limit?: number
    ): Promise<void> {
        const reloadPromises = this.contextExtensions.map((ce) => ce.reloadObjectList(objectType, this, silent, limit));
        await Promise.allSettled(reloadPromises);
    }

    private loadingPromise: Promise<any>;
    protected async loadDetailsObject<T extends KIXObject>(
        objectType: KIXObjectType | string, loadingOptions: KIXObjectLoadingOptions = null,
        objectSpecificLoadingOptions: KIXObjectSpecificLoadingOptions = null,
        silent: boolean = true, cache?: boolean, forceIds?: boolean
    ): Promise<T> {
        if (!this.loadingPromise) {
            this.loadingPromise = new Promise<T>(async (resolve, reject) => {
                let object: T;

                if (this.objectId) {
                    const objects = await KIXObjectService.loadObjects<T>(
                        objectType, [Number(this.objectId)], loadingOptions, objectSpecificLoadingOptions,
                        silent, cache, forceIds
                    ).catch((error) => {
                        console.error(error);
                        return [];
                    });

                    object = objects?.length ? objects[0] : null;
                }
                this.loadingPromise = null;
                await this.postLoadDetailsObject(object);
                resolve(object);
            });
        }
        return this.loadingPromise;
    }

    protected async postLoadDetailsObject(object: KIXObject): Promise<void> {
        return;
    }

    public async addStorableAdditionalInformation(contextPreference: ContextPreference): Promise<void> {
        for (const extension of this.contextExtensions) {
            await extension.addStorableAdditionalInformation(this, contextPreference);
        }

        contextPreference[AdditionalContextInformation.DISPLAY_TEXT] = this.getAdditionalInformation(
            AdditionalContextInformation.DISPLAY_TEXT
        );

        contextPreference[AdditionalContextInformation.ICON] = JSON.stringify(
            this.getAdditionalInformation(AdditionalContextInformation.ICON)
        );
    }

    public async loadAdditionalInformation(contextPreference: ContextPreference): Promise<void> {
        for (const extension of this.contextExtensions) {
            await extension.loadAdditionalInformation(this, contextPreference);
        }
        this.setAdditionalInformation(
            AdditionalContextInformation.DISPLAY_TEXT, contextPreference[AdditionalContextInformation.DISPLAY_TEXT]
        );

        const iconValue = contextPreference[AdditionalContextInformation.ICON];
        if (iconValue) {
            this.setAdditionalInformation(AdditionalContextInformation.ICON, JSON.parse(iconValue));
        }
    }

    public equals(contextId: string, objectId?: string | number, context?: Context): boolean {
        if (context) {
            contextId = context.contextId;
            objectId = context.getObjectId();
        }

        objectId = objectId ? objectId.toString() : null;
        const contextObjectId = this.getObjectId() ? this.getObjectId().toString() : null;
        if (contextId?.includes('new-') &&
            this.descriptor.contextId === contextId &&
            !objectId && !contextObjectId
        ) {
            return false;
        }

        return contextId === this.descriptor.contextId && objectId === contextObjectId;
    }

    public async prepareDynamicFieldFilter(
        instanceId?: string
    ): Promise<string[]> {
        let widget = null;
        let dynamicFields: string[] = [];
        if (!instanceId) {
            widget = await this.getContent();
            if (Array.isArray(widget) && widget.length) {
                widget = widget[0].configuration;
            }
        }
        else {
            widget = await this.getWidgetConfiguration(instanceId);
        }

        if (widget) {
            if (widget?.configuration?.type === ConfigurationType.TableWidget) {
                const table = widget?.configuration?.configuration as TableConfiguration;
                const columns = table?.tableColumns?.filter((c) => !!KIXObjectService.getDynamicFieldName(c.property));
                if (Array.isArray(columns) && columns?.length) {
                    dynamicFields = columns.map((c) => KIXObjectService.getDynamicFieldName(c.property));
                }
            }
            else {
                for (const extension of this.contextExtensions) {
                    const dfNames = await extension.getDynamicFieldFilters(widget?.configuration);
                    if (Array.isArray(dfNames) && dfNames?.length) {
                        dynamicFields.push(...dfNames);
                    }
                }
            }
        }
        return dynamicFields;
    }

    public async prepareContextLoadingOptions(
        type: KIXObjectType | string, loadingOptions: KIXObjectLoadingOptions
    ): Promise<KIXObjectLoadingOptions> {
        loadingOptions.filter ||= [];
        loadingOptions.includes ||= [];
        loadingOptions.expands ||= [];
        loadingOptions.query ||= [];

        const contextLoadingOptions = this.getContextLoadingOptions(type);
        if (contextLoadingOptions) {
            if (Array.isArray(contextLoadingOptions.includes)) {
                loadingOptions.includes.push(...contextLoadingOptions.includes);
            }

            if (Array.isArray(contextLoadingOptions.expands)) {
                loadingOptions.expands.push(...contextLoadingOptions.expands);
            }

            if (Array.isArray(contextLoadingOptions.query)) {
                loadingOptions.query = contextLoadingOptions.query;
            }
        }

        const contextFilter = this.getFilter(type);
        if (contextFilter?.length) {
            loadingOptions.filter.push(...contextFilter);
        }

        loadingOptions = await this.prepareLoadingOptions(loadingOptions);

        // if no limit given - e.g. initial call, use configurations, else it will possible
        // be set because of load more
        if (typeof loadingOptions.limit === 'undefined' || loadingOptions.limit === null) {
            loadingOptions.limit = await this.getPageSize(type);
        }

        const searchLimit = await this.getSearchLimit(type);
        if (typeof searchLimit !== 'undefined') {
            loadingOptions.searchLimit = searchLimit;
        }

        const sortOrder = await this.getSortOrder(type);
        if (sortOrder) {
            loadingOptions.sortOrder = sortOrder;
        }

        const additionalIncludes = this.getAdditionalInformation(AdditionalContextInformation.INCLUDES) || [];
        loadingOptions.includes.push(...additionalIncludes);

        const dynamicFieldList: string[] = this.getAdditionalInformation(
            AdditionalContextInformation.DYNAMIC_FIELD_FILTER
        ) || null;
        if (Array.isArray(dynamicFieldList) && dynamicFieldList?.length) {
            loadingOptions.query.push(
                [AdditionalContextInformation.DYNAMIC_FIELD_FILTER, JSON.stringify(dynamicFieldList)]
            );
            loadingOptions.includes.push(KIXObjectProperty.DYNAMIC_FIELDS);
        }

        return loadingOptions;
    }

    public async prepareLoadingOptions(
        loadingOptions: KIXObjectLoadingOptions, searchValue?: string
    ): Promise<KIXObjectLoadingOptions> {
        const object = await this.getObject();
        return LoadingOptionsUtil.prepareLoadingOptions(object, loadingOptions, searchValue);
    }

    public async getPageSize(type: KIXObjectType | string): Promise<number> {
        const tableLoadingOptions = await this.getTableLoadingOptions(type);
        if (tableLoadingOptions?.limit !== null && typeof tableLoadingOptions?.limit !== 'undefined') {
            return tableLoadingOptions.limit;
        }

        const contextLoadingOptions = this.getContextLoadingOptions(type);
        if (contextLoadingOptions?.limit !== null && typeof contextLoadingOptions?.limit !== 'undefined') {
            return contextLoadingOptions.limit;
        }

        return this.defaultPageSize;
    }

    public async getSearchLimit(type: KIXObjectType | string): Promise<number> {
        const tableLoadingOptions = await this.getTableLoadingOptions(type);
        if (tableLoadingOptions?.searchLimit !== null && typeof tableLoadingOptions?.searchLimit !== 'undefined') {
            return tableLoadingOptions.searchLimit;
        }

        const contextLoadingOptions = this.getContextLoadingOptions(type);
        if (contextLoadingOptions?.searchLimit !== null && typeof contextLoadingOptions?.searchLimit !== 'undefined') {
            return contextLoadingOptions.searchLimit;
        }

        return;
    }

    private async getTableLoadingOptions(type: KIXObjectType | string): Promise<KIXObjectLoadingOptions> {
        let loadingOptions;
        if (type && Array.isArray(this.configuration.tableWidgetInstanceIds)) {
            const configuredTableWidgetInstanceId = this.configuration.tableWidgetInstanceIds.find(
                (mapping) => mapping[0] === type
            );
            if (Array.isArray(configuredTableWidgetInstanceId) && configuredTableWidgetInstanceId[1]) {
                const configuredWidget = await this.getConfiguredWidget(configuredTableWidgetInstanceId[1]);
                if (configuredWidget) {
                    const tableConfig = configuredWidget.configuration?.configuration?.configuration;
                    loadingOptions = tableConfig ? (tableConfig as TableConfiguration).loadingOptions : undefined;
                }
            }
        }
        return loadingOptions;
    }

    protected getContextLoadingOptions(type: string): KIXObjectLoadingOptions {
        let contextLoadingOptions: KIXObjectLoadingOptions;

        if (type && Array.isArray(this.configuration?.loadingOptions)) {
            const clo = this.configuration.loadingOptions.find((lo) => Array.isArray(lo) && lo[0] === type);
            contextLoadingOptions = Array.isArray(clo) ? clo[1] : null;
        }

        return contextLoadingOptions;
    }

    public async setSortOrder(
        type: string, property: string, descending: boolean, reload: boolean = true, limit?: number
    ): Promise<void> {
        if (type) {
            const sort: [string, boolean] = [property, descending];
            this.objectSorts.set(type, sort);
            if (reload) {
                await this.reloadObjectList(type, undefined, limit);
            }
        }
    }

    public getSort(type: string): [string, boolean] {
        if (this.objectSorts.has(type)) {
            const sort = this.objectSorts.get(type);
            if (sort?.length) {
                return sort;
            }
        }
        return;
    }

    public async getSortOrder(type: string): Promise<string> {
        if (this.objectSorts.has(type)) {
            const sort = this.objectSorts.get(type);
            if (sort?.length) {
                return KIXObjectService.getSortOrder(sort[0], sort[1], type);
            }
        }

        const contextLoadingOptions = this.getContextLoadingOptions(type);
        let sortOrder = contextLoadingOptions?.sortOrder;
        if (sortOrder && !sortOrder.match(/^.+\..+/)) {
            sortOrder = type + '.' + sortOrder;
        }
        return sortOrder;
    }

    public supportsBackendSort(type: string): boolean {
        return true;
    }

    public supportsBackendFilter(type: string): boolean {
        return true;
    }

    public async supportsBackendFilterForProperty(type: string, property: string, dep?: string): Promise<boolean> {
        return KIXObjectService.isBackendFilterSupportedForProperty(type, property, dep) || false;
    }

    public getCollectionId(): string {
        return;
    }

    public async setFilterCriteria(
        type: string, criteria: FilterCriteria[], reload: boolean = true, limit?: number
    ): Promise<void> {
        if (type) {
            if (criteria) {
                this.objectFilter.set(type, criteria);
            } else {
                this.objectFilter.delete(type);
            }
            if (reload) {
                await this.reloadObjectList(type, undefined, limit);
            }
        }
    }

    public getFilter(type: string): FilterCriteria[] {
        let filter = [];
        if (this.objectFilter.has(type)) {
            filter = [...this.objectFilter.get(type)];
        }

        const contextLoadingOptions = this.getContextLoadingOptions(type);
        if (contextLoadingOptions?.filter) {
            filter.push(...contextLoadingOptions.filter);
        }

        return filter;
    }
    public async activateAutoRefresh(): Promise<void> {
        if (!this.autoRefreshActive) {
            this.autoRefreshActive = true;

            this.resetAutoRefresh();
        }
    }

    public resetAutoRefresh(): void {
        if (this.autoRefreshActive) {
            if (this.autoRefreshTimeout) {
                clearTimeout(this.autoRefreshTimeout);
            }

            this.autoRefreshAllowed = false;

            const autoRefreshTime = ContextService.getInstance().getAutoRefreshTime();
            if (autoRefreshTime > 0) {
                this.autoRefreshTimeout = setTimeout(function (): void {
                    this.autoRefreshAllowed = true;

                    this.autoRefreshContent();
                }.bind(this), autoRefreshTime);
            }
        }
    }

    public autoRefreshContent(): void {
        const isConfigmode = this.getAdditionalInformation(AdditionalContextInformation.CONFIGURATION_MODE);
        if (
            !BrowserUtil.isBooleanTrue(isConfigmode)
            && ContextService.getInstance().isBrowserTabActive()
            && ContextService.getInstance().getActiveContext().instanceId === this.instanceId
            && this.autoRefreshAllowed
            && this.refreshRequired
        ) {
            EventService.getInstance().publish(
                ApplicationEvent.REFRESH_CONTENT, this.instanceId
            );
        }
    }

    public isRefreshRequired(): boolean {
        return this.refreshRequired;
    }

}
