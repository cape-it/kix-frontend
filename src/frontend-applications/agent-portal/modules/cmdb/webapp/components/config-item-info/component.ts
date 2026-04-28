/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { KIXModulesService } from '../../../../base-components/webapp/core/KIXModulesService';
import { ContextService } from '../../../../base-components/webapp/core/ContextService';
import { ConfigItemDetailsContext } from '../../core';
import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';

class Component extends AbstractMarkoComponent<ComponentState> {

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        this.state.configItem = input.configItem || input.object?.configItem;
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.state.loading = false;
    }

    public getVersionTemplate(): any {
        return KIXModulesService.getComponentTemplate('config-item-version-details');
    }

    public gotToAsset(): void {
        ContextService.getInstance().setActiveContext(
            ConfigItemDetailsContext.CONTEXT_ID, this.state.configItem?.ConfigItemID
        );
    }


    public onDestroy(): void {
        super.onDestroy();
    }
}

module.exports = Component;
