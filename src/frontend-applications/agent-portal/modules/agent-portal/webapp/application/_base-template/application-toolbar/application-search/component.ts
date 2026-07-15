/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ContextMode } from '../../../../../../../model/ContextMode';
import { ContextMenuStateComponent } from '../../../../../../base-components/webapp/core/ContextMenuStateComponent';
import { ContextService } from '../../../../../../base-components/webapp/core/ContextService';
import { ObjectIcon } from '../../../../../../icon/model/ObjectIcon';
import { TranslationService } from '../../../../../../translation/webapp/core/TranslationService';
import { ComponentState } from './ComponentState';

class Component extends ContextMenuStateComponent<ComponentState> {

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public async onMount(): Promise<void> {
        await super.onMount();

        this.state.translations = await TranslationService.createTranslationObject([
            this.state.title, this.state.description
        ]);

        const descriptors = ContextService.getInstance().getContextDescriptors(ContextMode.SEARCH);
        this.state.canShow = Array.isArray(descriptors) && descriptors.length > 0;
        for (const cd of descriptors) {
            const displayText = await TranslationService.translate(cd.displayText);
            this.state.values.push([cd.contextId, displayText, cd.icon]);
        }
        (this as any).setStateDirty('values');
        super.initNavigation(false);
    }

    public onDestroy(): void {
        super.onDestroy();
    }

    public valueClicked(value: [string, string, string | ObjectIcon], event: any): void {
        if (event?.key && event?.key !== 'Enter') {
            return;
        }
        ContextService.getInstance().setActiveContext(value[0]);
    }
    public valueByKey(event: any): void {
        if (
            event?.key === 'Enter'
            && event?.target?.ariaActiveDescendantElement
        ) {
            const contextId = event.target.ariaActiveDescendantElement.id.replace('appSearch-', '');
            const value = this.state.values.find(
                (v) => v[0] === contextId
            );
            event.target.setAttribute('aria-activedescendant', '');
            if (value) {
                this.valueClicked(value, event);
            }
        }
    }

    public onInput(input: any): void {
        super.onInput(input);
    }
}

module.exports = Component;
