/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { BackendNotification } from '../../../../model/BackendNotification';
import { KIXObjectType } from '../../../../model/kix/KIXObjectType';
import { ApplicationEvent } from '../../../base-components/webapp/core/ApplicationEvent';
import { BrowserCacheService } from '../../../base-components/webapp/core/CacheService';
import { ClientStorageService } from '../../../base-components/webapp/core/ClientStorageService';
import { EventService } from '../../../base-components/webapp/core/EventService';
import { IEventSubscriber } from '../../../base-components/webapp/core/IEventSubscriber';
import { IdService } from '../../../../model/IdService';

export class UserCounterEventHandler {

    private static INSTANCE: UserCounterEventHandler;

    public static getInstance(): UserCounterEventHandler {
        if (!UserCounterEventHandler.INSTANCE) {
            UserCounterEventHandler.INSTANCE = new UserCounterEventHandler();
        }
        return UserCounterEventHandler.INSTANCE;
    }

    private readonly subscriber: IEventSubscriber;
    private notificationTimeout: any;

    private constructor() {
        this.subscriber = {
            eventSubscriberId: IdService.generateDateBasedId('UserCounterEventHandler'),
            eventPublished: function (data: BackendNotification): void {
                if (data instanceof BackendNotification && data.Namespace === 'User.Counters') {
                    const userId = Number(ClientStorageService.getOption('UserId'));
                    if (!data.UserID || data.UserID?.toString() === userId?.toString()) {
                        if (this.notificationTimeout) {
                            clearTimeout(this.notificationTimeout);
                        }
                        this.notificationTimeout = setTimeout(() => {
                            this.notificationTimeout = null;
                            this.updateCurrentUserCache();
                        }, 100);
                    }
                }
            }.bind(this)
        };
        EventService.getInstance().subscribe(ApplicationEvent.OBJECT_UPDATED, this.subscriber);
    }

    private updateCurrentUserCache(): void {
        BrowserCacheService.getInstance().deleteKeys(`${KIXObjectType.USER_COUNTER}`);
        EventService.getInstance().publish(ApplicationEvent.REFRESH_TOOLBAR);
    }

}