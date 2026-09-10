/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AgentPortalService } from '../../../../../agent-portal/webapp/core/AgentPortalService';
import { AbstractMarkoComponent } from '../../../../../base-components/webapp/core/AbstractMarkoComponent';
import { BrowserUtil } from '../../../../../base-components/webapp/core/BrowserUtil';
import { ClientStorageService } from '../../../../../base-components/webapp/core/ClientStorageService';
import { ComponentState } from './ComponentState';

export class Component extends AbstractMarkoComponent<ComponentState> {

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.state.translations = { 'High Contrast': 'hoher Kontrast' };

        const highContrastEnabled = BrowserUtil.isBooleanTrue(ClientStorageService.getOption('login-high-contrast'));
        this.state.checked = await AgentPortalService.isHighContrastEnabled() || highContrastEnabled;
        AgentPortalService.setHighContrast(this.state.checked);
    }


    public onDestroy(): void {
        super.onDestroy();
    }

    public onClick(): void {
        this.state.checked = !this.state.checked;
        AgentPortalService.setHighContrast(this.state.checked);
        ClientStorageService.setOption('login-high-contrast', this.state.checked ? 'true' : 'false');
    }

    public getString(pattern): string {
        return this.state.translations[pattern];
    }
}

module.exports = Component;