/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ContextMode } from '../../../../model/ContextMode';
import { KIXObjectType } from '../../../../model/kix/KIXObjectType';
import { AdditionalRoutingHandler } from '../../../base-components/webapp/core/AdditionalRoutingHandler';
import { ContextService } from './ContextService';
import { RoutingService } from './RoutingService';

export abstract class ObjectDetailsRoutingHandler extends AdditionalRoutingHandler {

    public constructor(
        public priority: number,
        protected objectType: KIXObjectType | string
    ) {
        super(priority);
    }

    public async handleRouting(url?: string): Promise<boolean> {
        let routed: boolean = false;

        const { contextUrl, objectId, urlParams } = RoutingService.getRouteOptions(url);

        if (contextUrl && objectId) {
            const descriptor = ContextService.getInstance().getContextDescriptorByUrl(contextUrl, ContextMode.DETAILS);
            const isDescriptor = descriptor?.kixObjectTypes?.some((ot) => ot === this.objectType);
            if (isDescriptor) {
                const detailsObjectId = await this.getObjectId(objectId, urlParams);
                if (detailsObjectId) {
                    await ContextService.getInstance().setActiveContext(
                        descriptor.contextId, detailsObjectId, urlParams
                    );
                    routed = true;
                }
            }
        }

        return routed;
    }

    protected abstract getObjectId(objectId: string | number, urlParams: URLSearchParams): Promise<string | number>;

}