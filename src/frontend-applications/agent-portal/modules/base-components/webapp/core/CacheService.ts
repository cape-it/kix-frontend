/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import md5 from 'md5';
import { ClientStorageService } from './ClientStorageService';
import { BackendNotification } from '../../../../model/BackendNotification';
import { KIXObjectType } from '../../../../model/kix/KIXObjectType';
import { EventService } from './EventService';
import { ApplicationEvent } from './ApplicationEvent';
import { BackendNotificationEvent } from '../../../../model/BackendNotificationEvent';
import { LabelService } from './LabelService';

export class BrowserCacheService {

    private static INSTANCE: BrowserCacheService;

    public static getInstance(): BrowserCacheService {
        if (!BrowserCacheService.INSTANCE) {
            BrowserCacheService.INSTANCE = new BrowserCacheService();
        }
        return BrowserCacheService.INSTANCE;
    }

    private constructor() { }

    private cache: Map<string, any> = new Map();

    private dependencies: Map<string, string[]> = new Map();

    public addDependencies(key: string, dependencies: string[]): void {
        if (!this.dependencies.has(key)) {
            this.dependencies.set(key, dependencies);
        } else {
            this.dependencies.set(key, [...this.dependencies.get(key), ...dependencies]);
        }
    }

    private keyIndex: Map<string, string[]> = new Map();

    public has(key: string, cacheKeyPrefix?: string): boolean {
        key = md5(key);
        return this.cache.has(key);
    }

    public get(key: string, cacheKeyPrefix?: string): any {
        key = md5(key);
        return this.cache.get(key);
    }

    public set(key: string, value: any, cacheKeyPrefix?: string): void {
        key = md5(key);
        this.cache.set(key, value);
        if (cacheKeyPrefix) {
            if (!this.keyIndex.has(cacheKeyPrefix)) {
                this.keyIndex.set(cacheKeyPrefix, []);
            }
            this.keyIndex.get(cacheKeyPrefix).push(key);
        }
    }

    public delete(key: string, cacheKeyPrefix: string, useMD5: boolean = true): void {
        if (useMD5) {
            key = md5(key);
        }

        this.cache.delete(key);
        EventService.getInstance().publish(ApplicationEvent.CACHE_KEY_DELETED, key);
        if (cacheKeyPrefix) {
            EventService.getInstance().publish(ApplicationEvent.CACHE_KEY_PREFIX_DELETED, cacheKeyPrefix);
            if (this.keyIndex.has(cacheKeyPrefix)) {
                const keys = this.keyIndex.get(cacheKeyPrefix);
                const index = keys.findIndex((k) => k === key);
                if (index !== -1) {
                    keys.splice(index, 1);
                }
            }
        }
    }

    public deleteKeys(cacheKeyPrefix: string): void {
        console.groupCollapsed(`Cache Delete Keys: ${cacheKeyPrefix}`);
        const prefixes = this.getCacheKeyPrefix(cacheKeyPrefix);
        for (const prefix of prefixes) {
            if (this.keyIndex.has(prefix)) {
                const keys = [...this.keyIndex.get(prefix)];
                console.debug(
                    `delete ${prefix} - key count: ${keys.length}`
                );
                for (const key of keys) {
                    this.delete(key, prefix, false);
                }

                LabelService.getInstance().clearDisplayValueCache(prefix);
            }
            EventService.getInstance().publish(ApplicationEvent.CACHE_KEYS_DELETED, prefixes);
        }
        EventService.getInstance().publish(ApplicationEvent.CACHE_KEYS_DELETED, prefixes);
        console.groupEnd();
    }

    public async updateCaches(events: BackendNotification[]): Promise<void> {
        if (events.some((e) => e.Event === BackendNotificationEvent.CLEAR_CACHE)) {
            this.clear();
        } else {
            events = events
                // .filter((e) => e.RequestID !== ClientStorageService.getClientRequestId())
                .filter((e) => !e.Namespace.startsWith(KIXObjectType.TRANSLATION_PATTERN));

            if (events?.length) {
                console.groupCollapsed('Cache Delete');
                events.forEach((e) => this.deleteKeys(e.Namespace));
                console.groupEnd();
            }
        }
    }

    private getCacheKeyPrefix(objectNamespace: string): string[] {
        let cacheKeyPrefixes: string[] = [];
        if (objectNamespace && objectNamespace.indexOf('.') !== -1) {
            const namespace = objectNamespace.split('.');
            if (namespace[0] === 'CMDB') {
                cacheKeyPrefixes.push(namespace[1]);
                if (namespace[2] && namespace[2] === 'Version') {
                    cacheKeyPrefixes.push(KIXObjectType.ORGANISATION);
                    cacheKeyPrefixes.push(KIXObjectType.CONTACT);
                }
            } else if (namespace[0] === 'FAQ') {
                cacheKeyPrefixes.push(KIXObjectType.FAQ_CATEGORY);
                cacheKeyPrefixes.push(KIXObjectType.FAQ_ARTICLE);
                cacheKeyPrefixes.push(KIXObjectType.FAQ_VOTE);
                cacheKeyPrefixes.push(KIXObjectType.FAQ_KEYWORD);
            } else if (namespace[0] === 'Ticket') {
                cacheKeyPrefixes.push(namespace[0]);
                cacheKeyPrefixes.push(namespace[1]);
                if (namespace[2]) {
                    cacheKeyPrefixes.push(namespace[2]);
                }
            } else {
                cacheKeyPrefixes.push(namespace[0]);
            }
        } else if (objectNamespace === 'State') {
            cacheKeyPrefixes.push(KIXObjectType.TICKET_STATE);
        } else if (objectNamespace === 'Type') {
            cacheKeyPrefixes.push(KIXObjectType.TICKET_TYPE);
        } else {
            cacheKeyPrefixes.push(objectNamespace);
        }

        if (this.dependencies.has(cacheKeyPrefixes[0])) {
            cacheKeyPrefixes = [
                ...cacheKeyPrefixes,
                ...this.dependencies.get(cacheKeyPrefixes[0])
            ];
        }

        switch (cacheKeyPrefixes[0]) {
            case KIXObjectType.TICKET:
                cacheKeyPrefixes.push('ORGANISATION_TICKET_STATS');
                cacheKeyPrefixes.push('CONTACT_TICKET_STATS');
                cacheKeyPrefixes.push(KIXObjectType.ARTICLE);
                cacheKeyPrefixes.push(KIXObjectType.TICKET_HISTORY);
                cacheKeyPrefixes.push('QUEUE_HIERARCHY');
                cacheKeyPrefixes.push('OPTION_REQUEST');
                cacheKeyPrefixes.push(KIXObjectType.QUEUE_TICKET_STATS);
                break;
            case KIXObjectType.FAQ_VOTE:
                cacheKeyPrefixes.push(KIXObjectType.FAQ_ARTICLE);
                break;
            case KIXObjectType.FAQ_ARTICLE:
                cacheKeyPrefixes.push(KIXObjectType.FAQ_CATEGORY);
                cacheKeyPrefixes.push(KIXObjectType.FAQ_KEYWORD);
                break;
            case KIXObjectType.FAQ_CATEGORY:
                cacheKeyPrefixes.push(KIXObjectType.OBJECT_ICON);
                break;
            case KIXObjectType.CONFIG_ITEM:
            case KIXObjectType.CONFIG_ITEM_CLASS:
            case KIXObjectType.CONFIG_ITEM_CLASS_DEFINITION:
                cacheKeyPrefixes.push(`${KIXObjectType.CONFIG_ITEM_CLASS}_STATS`);
                cacheKeyPrefixes.push(`${KIXObjectType.CONFIG_ITEM_CLASS}_DEFINITION`);
                cacheKeyPrefixes.push(KIXObjectType.GRAPH);
                cacheKeyPrefixes.push(KIXObjectType.GRAPH_INSTANCE);
                cacheKeyPrefixes.push(KIXObjectType.CONFIG_ITEM_VERSION);
                cacheKeyPrefixes.push(KIXObjectType.OBJECT_ICON);
                break;
            case KIXObjectType.PERSONAL_SETTINGS:
            case KIXObjectType.USER_PREFERENCE:
                cacheKeyPrefixes.push(KIXObjectType.USER);
                break;
            case KIXObjectType.USER:
                cacheKeyPrefixes.push(KIXObjectType.ROLE);
                cacheKeyPrefixes.push(KIXObjectType.CONTACT);
                cacheKeyPrefixes.push(KIXObjectType.REPORT_DEFINITION);
                break;
            case KIXObjectType.LINK:
            case KIXObjectType.LINK_OBJECT:
                cacheKeyPrefixes.push(KIXObjectType.TICKET);
                cacheKeyPrefixes.push(KIXObjectType.CONFIG_ITEM);
                cacheKeyPrefixes.push(KIXObjectType.FAQ_ARTICLE);
                cacheKeyPrefixes.push(KIXObjectType.LINK);
                cacheKeyPrefixes.push(KIXObjectType.LINK_OBJECT);
                cacheKeyPrefixes.push(KIXObjectType.GRAPH);
                cacheKeyPrefixes.push(KIXObjectType.GRAPH_INSTANCE);
                break;
            case KIXObjectType.ORGANISATION:
                cacheKeyPrefixes.push(KIXObjectType.OBJECT_ICON);
                cacheKeyPrefixes.push('ORGANISATION_TICKET_STATS');
                break;
            case KIXObjectType.CONTACT:
                cacheKeyPrefixes.push(KIXObjectType.USER);
                cacheKeyPrefixes.push(KIXObjectType.OBJECT_ICON);
                cacheKeyPrefixes.push('CONTACT_TICKET_STATS');
                break;
            case KIXObjectType.PERMISSION:
            case KIXObjectType.ROLE:
            case 'Migration':
                this.clear();
                break;
            case KIXObjectType.QUEUE:
                cacheKeyPrefixes.push('QUEUE_HIERARCHY');
                cacheKeyPrefixes.push(KIXObjectType.OBJECT_ICON);
                cacheKeyPrefixes.push(KIXObjectType.QUEUE_TICKET_STATS);
                break;
            case KIXObjectType.TICKET_PRIORITY:
            case KIXObjectType.TICKET_STATE:
            case KIXObjectType.TICKET_TYPE:
                cacheKeyPrefixes.push(KIXObjectType.OBJECT_ICON);
                break;
            case KIXObjectType.TRANSLATION_PATTERN:
            case KIXObjectType.TRANSLATION:
            case KIXObjectType.TRANSLATION_LANGUAGE:
                cacheKeyPrefixes.push(KIXObjectType.TRANSLATION_PATTERN);
                cacheKeyPrefixes.push(KIXObjectType.TRANSLATION);
                cacheKeyPrefixes.push(KIXObjectType.TRANSLATION_LANGUAGE);
                break;
            case KIXObjectType.CONFIG_ITEM_VERSION:
                cacheKeyPrefixes.push(KIXObjectType.CONFIG_ITEM);
                cacheKeyPrefixes.push(KIXObjectType.GRAPH);
                cacheKeyPrefixes.push(KIXObjectType.GRAPH_INSTANCE);
                // remove orga and contact caches because of assigned configitems list
                cacheKeyPrefixes.push(KIXObjectType.ORGANISATION);
                cacheKeyPrefixes.push(KIXObjectType.CONTACT);
                break;
            case KIXObjectType.GENERAL_CATALOG_ITEM:
                cacheKeyPrefixes.push(KIXObjectType.OBJECT_ICON);
                cacheKeyPrefixes.push(KIXObjectType.GENERAL_CATALOG_CLASS);
                break;
            case KIXObjectType.SYS_CONFIG_OPTION_DEFINITION:
                cacheKeyPrefixes.push(KIXObjectType.SYS_CONFIG_OPTION);
                cacheKeyPrefixes.push(KIXObjectType.SYS_CONFIG_OPTION_DEFINITION);
                break;
            case KIXObjectType.SYS_CONFIG_OPTION:
                cacheKeyPrefixes.push(KIXObjectType.SYS_CONFIG_OPTION);
                cacheKeyPrefixes.push(KIXObjectType.SYS_CONFIG_OPTION_DEFINITION);
                cacheKeyPrefixes.push(KIXObjectType.REPORT_DEFINITION);
                break;
            case KIXObjectType.IMPORT_EXPORT_TEMPLATE_RUN:
                cacheKeyPrefixes.push(KIXObjectType.IMPORT_EXPORT_TEMPLATE);
                break;
            case KIXObjectType.JOB:
                cacheKeyPrefixes.push(KIXObjectType.JOB_RUN);
                cacheKeyPrefixes.push(KIXObjectType.JOB_RUN_LOG);
                cacheKeyPrefixes.push(KIXObjectType.MACRO);
                cacheKeyPrefixes.push(KIXObjectType.MACRO_ACTION);
                break;
            case KIXObjectType.REPORT_DEFINITION:
                cacheKeyPrefixes.push(KIXObjectType.REPORT_DEFINITION);
                cacheKeyPrefixes.push(KIXObjectType.REPORT);
                cacheKeyPrefixes.push(KIXObjectType.REPORT_RESULT);
                cacheKeyPrefixes.push(KIXObjectType.ROLE);
                cacheKeyPrefixes.push(KIXObjectType.ROLE_PERMISSION);
                break;
            case KIXObjectType.REPORT:
            case KIXObjectType.REPORT_RESULT:
                cacheKeyPrefixes.push(KIXObjectType.REPORT_DEFINITION);
                cacheKeyPrefixes.push(KIXObjectType.REPORT);
                cacheKeyPrefixes.push(KIXObjectType.REPORT_RESULT);
                break;
            case KIXObjectType.WATCHER:
                cacheKeyPrefixes.push(KIXObjectType.TICKET);
                break;
            case KIXObjectType.ARTICLE:
                cacheKeyPrefixes.push(KIXObjectType.ATTACHMENT);
                break;
            default:
        }

        return cacheKeyPrefixes;
    }

    public clear(): void {
        const iterator = this.keyIndex.keys();

        console.groupCollapsed('Cache Clear');
        let prefix = iterator.next();
        while (prefix && prefix.value) {
            const keys = this.keyIndex.get(prefix.value);
            console.debug(
                `CacheService: delete cacheKeyPrefix ${prefix.value} - key count: ${keys.length}`
            );
            keys.forEach((k) => this.cache.delete(k));
            prefix = iterator.next();
        }
        console.groupEnd();

        this.keyIndex = new Map();
        EventService.getInstance().publish(ApplicationEvent.CACHE_CLEARED);
    }

}
