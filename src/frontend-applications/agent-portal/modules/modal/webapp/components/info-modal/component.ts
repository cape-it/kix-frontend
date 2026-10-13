/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractMarkoComponent } from '../../../../../modules/base-components/webapp/core/AbstractMarkoComponent';
import { ComponentState } from './ComponentState';
import { ContextService } from '../../../../../modules/base-components/webapp/core/ContextService';
import { ModalDescriptor } from '../../../model/ModalDescriptor';
import { KIXModulesService } from '../../../../base-components/webapp/core/KIXModulesService';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';

export class Component extends AbstractMarkoComponent<ComponentState> {

    private modalDescriptor: ModalDescriptor;

    public onCreate(): void {
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        this.modalDescriptor = input.modalDescriptor;
    }

    public async onMount(): Promise<void> {
        this.context = ContextService.getInstance().getActiveContext();

        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Close'
        ]);

        if (this.modalDescriptor) {
            this.state.title = this.modalDescriptor.title || '';
            this.state.template = KIXModulesService.getComponentTemplate(this.modalDescriptor.componentId);
            this.state.templateData = this.modalDescriptor.data || {};
        }
    }

    public onDestroy(): void {
        return;
    }

}

module.exports = Component;