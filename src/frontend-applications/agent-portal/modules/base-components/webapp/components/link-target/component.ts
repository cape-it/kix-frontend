/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { ContextService } from '../../../../../modules/base-components/webapp/core/ContextService';
import { KIXObjectService } from '../../../../../modules/base-components/webapp/core/KIXObjectService';
import { RoutingService } from '../../core/RoutingService';
import { RoutingConfiguration } from '../../../../../model/configuration/RoutingConfiguration';
import { KIXObject } from '../../../../../model/kix/KIXObject';
import { AbstractMarkoComponent } from '../../core/AbstractMarkoComponent';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';

class Component extends AbstractMarkoComponent<ComponentState> {
    private routingConfiguration: RoutingConfiguration;
    private objectId: number;
    private object: KIXObject;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        this.routingConfiguration = input.routingConfiguration ? { ...input.routingConfiguration } : null;
        this.objectId = input.objectId || this.routingConfiguration?.replaceObjectId;
        this.object = input.object;
        this.state.isCellLink = input.isCellLink || false;
        this.setAriaLabel(input.ariaLabel);
        this.setURL();
    }

    private async setURL(): Promise<void> {
        this.state.loading = true;

        if (this.routingConfiguration?.url) {
            this.state.url = this.routingConfiguration?.url;
            this.state.isExternalUrl = true;
        } else if (this.routingConfiguration) {
            this.setContextIdIfNecessary();
            this.state.url = await ContextService.getInstance().getURI(
                this.routingConfiguration?.contextId, this.objectId,
                this.routingConfiguration?.params
            );
        } else if (this.object) {
            const url = await KIXObjectService.getObjectUrl(this.object);
            if (url) {
                this.state.url = '/' + url;
            }
        }

        if (!this.routingConfiguration?.url) {
            this.state.isExternalUrl = this.state.url?.toLowerCase().startsWith('http');
        }

        this.state.loading = false;
    }

    private async setAriaLabel(label: string): Promise<void> {
        this.state.ariaLabel = label ? await TranslationService.translate(label) : null;
    }

    public onDestroy(): void {
        super.onDestroy();
    }

    private setContextIdIfNecessary(): void {
        if (!this.routingConfiguration?.contextId &&
            this.routingConfiguration?.contextMode &&
            this.routingConfiguration?.objectType
        ) {
            const descriptors = ContextService.getInstance().getContextDescriptors(
                this.routingConfiguration?.contextMode,
                this.routingConfiguration?.objectType
            );
            // use id of first found
            if (descriptors?.length) {
                this.routingConfiguration.contextId = descriptors[0].contextId;
            }
        }
    }

    public async linkClicked(event: any): Promise<void> {
        if (event?.key && event?.key !== 'Enter' && event?.key !== ' ') {
            return;
        }

        if (event.preventDefault) {
            const target = event.target as HTMLAnchorElement;
            if (target.target === '_blank') {
                return;
            }
            event.preventDefault();
        }

        if (this.routingConfiguration?.contextId) {
            RoutingService.getInstance().routeTo(this.routingConfiguration, this.objectId);
        }
    }


    public async onMount(): Promise<void> {
        await super.onMount();
    }
}

module.exports = Component;
