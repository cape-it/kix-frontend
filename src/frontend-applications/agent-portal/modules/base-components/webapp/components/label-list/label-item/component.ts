/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { AbstractMarkoComponent } from '../../../../../../modules/base-components/webapp/core/AbstractMarkoComponent';
import { TranslationService } from '../../../../../translation/webapp/core/TranslationService';
import { BrowserUtil } from '../../../core/BrowserUtil';

class Component extends AbstractMarkoComponent<ComponentState> {

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);

        this.prepareShowToggle(input);

        this.prepareTranslations(input);

        this.prepareTextLabel(input);

        this.state.prepared = true;
    }

    private prepareShowToggle(input: any): void {
        this.state.showToggle = typeof input.showToggle !== 'undefined' ? input.showToggle : false;
        if (this.state.showToggle) {
            this.state.toggled = typeof input.toggle !== 'undefined' ? input.toggle : false;
        } else {
            this.state.toggled = false;
        }
    }

    private async prepareTranslations(input: any): Promise<void> {
        if (input.removeLabels) {
            this.state.translations = await TranslationService.createTranslationObject([
                'Translatable#remove label'
            ]);
        }
    }

    private async prepareTextLabel(input: any): Promise<void> {
        this.state.label = input.label;
        await this.state.label.init();

        if (!input.translatable) {
            this.state.label.text = BrowserUtil.prepareItemHTML(this.state.label.text, input.prepareHyperlinks);
        }
    }

    public async onMount(): Promise<void> {
        await super.onMount();
    }

    public onDestroy(): void {
        super.onDestroy();
    }

    public labelClicked(event: any): void {
        if (event.key && event.key !== 'Enter') {
            return;
        }
        if (this.state.showToggle) {
            this.state.toggled = !this.state.toggled;
            event.stopPropagation();
            event.preventDefault();
        } else {
            this.state.toggled = false;
        }
        (this as any).emit('labelClicked', this.state.label, event);
    }

    public removeLabel(event: any): void {
        if (event.key && event.key !== 'Enter') {
            return;
        }
        event.stopPropagation();
        event.preventDefault();
        (this as any).emit('removeLabel', this.state.label, event);
    }

    public getAdditionalIconIds(): string[] {
        const iconIds = [];
        const icons = this.state.label?.additionalIcons || [];
        icons.forEach(
            (value, index) => {
                iconIds.push(this.state.Id + '-addIcon-' + index);
            }
        );
        return iconIds;
    }

    public getIconIds(): string[] {
        const iconIds = this.getAdditionalIconIds();
        iconIds.unshift(this.state.Id + '-objIcon');

        return iconIds;
    }
}

module.exports = Component;
