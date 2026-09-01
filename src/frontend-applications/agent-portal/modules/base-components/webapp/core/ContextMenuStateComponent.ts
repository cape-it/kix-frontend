/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ContextMenuStateComponentState } from './ContextMenuStateComponentState';
import { Context } from '../../../../model/Context';
import { AbstractMarkoComponent } from './AbstractMarkoComponent';
import { BrowserUtil } from './BrowserUtil';

export abstract class ContextMenuStateComponent<CS extends ContextMenuStateComponentState>
    extends AbstractMarkoComponent<CS, Context> {

    private options: any;
    private position: number = 0;
    private elButton: HTMLElement;
    private elMenu: HTMLElement;

    public onCreate(input: any, eventSubscriberPrefix: string = ''): void {
        super.onCreate(input, eventSubscriberPrefix);

        if (typeof this.contextMenuState !== 'function') {
            this.contextMenuState = ContextMenuStateComponent.prototype.contextMenuState.bind(this);
        }
        if (typeof this.navigation !== 'function') {
            this.navigation = ContextMenuStateComponent.prototype.navigation.bind(this);
        }
        if (typeof this.getMenuElement !== 'function') {
            this.getMenuElement = ContextMenuStateComponent.prototype.getMenuElement.bind(this);
        }
        if (typeof this.getButtonElement !== 'function') {
            this.getButtonElement = ContextMenuStateComponent.prototype.getButtonElement.bind(this);
        }
        if (typeof this.setAriaAttribute !== 'function') {
            this.setAriaAttribute = ContextMenuStateComponent.prototype.setAriaAttribute.bind(this);
        }
    }

    public onInput(input: ContextMenuStateComponentState): any {
        super.onInput(input);
    }

    public async onMount(): Promise<void> {
        await super.onMount();
    }

    protected async prepareMount(): Promise<void> {
        await super.prepareMount();
    }

    public onDestroy(): void {
        super.onDestroy();
    }

    protected async initNavigation(emptyOnEnter: boolean = true): Promise<void>{
        if (this.state?.tagPrefix) {

            const menuElement = await BrowserUtil.retry(
                this.getMenuElement.bind(this), [], 20, 250
            );
            if (menuElement) {
                this.elMenu = menuElement;
            }
            const buttonElement = await BrowserUtil.retry(
                this.getButtonElement.bind(this), [], 20, 250
            );
            if (buttonElement) {
                this.elButton = buttonElement;
                this.elButton.addEventListener('keydown',
                    this.navigation.bind(
                        this, emptyOnEnter
                    ), false
                );
            }
        }
    }

    public async contextMenuState(toClose: boolean, event?: any): Promise<void> {
        if ( toClose ) {
            this.state.contextMenu = false;
        }
        else if (event.key === ' ') {
            this.state.contextMenu = !this.state.contextMenu;
        }
    }

    private async getButtonElement(): Promise<HTMLElement> {
        const buttonElement: HTMLElement = (this as any).getEl(`${this.state.tagPrefix}-btn`);

        if (!buttonElement) {
            throw Error('no button element');
        }

        return buttonElement;
    }

    private async getMenuElement(): Promise<HTMLElement> {
        const menuElement: HTMLElement = (this as any).getEl(`${this.state.tagPrefix}-list`);

        if (!menuElement) {
            throw Error('no menu element');
        }

        return menuElement;
    }

    private navigation(emptyOnEnter: boolean, event: any): void {
        const listElement: HTMLElement = (this as any).getEl(`${this.state.tagPrefix}-list`);
        this.options = listElement?.querySelectorAll('[role="menuitem"]');

        if (
            isNaN(this.position)
        ) {
            this.position = -1;
        }

        let ariaValue = '';
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            this.position = Math.min(this.position + 1, this.options.length - 1);
            // if no id given then go next
            if (!this.options[this.position]?.id) {
                this.position = Math.min(this.position + 1, this.options.length - 1);
            }
            ariaValue = this.options[this.position].id;
        }
        else if (event.key === 'ArrowUp') {
            event.preventDefault();
            this.position = Math.max(this.position - 1, 0);
            // if no id given then previous
            if (!this.options[this.position]?.id) {
                this.position = Math.max(this.position - 1, 0);
            }
            ariaValue = this.options[this.position].id;
        }
        else if (
            event.key === 'Enter'
            || event.key === 'Tab'
            || event.key === ' '
        ) {
            this.position = -1;
            this.contextMenuState(!Boolean(event.key === ' '),event);
        }

        this.setAriaAttribute(ariaValue, emptyOnEnter, event);

        // Update tabindex on the old and new elements
        this.options.forEach((item, index) => {
            if (index === this.position) {
                item.setAttribute('aria-selected', 'true');
            } else {
                item.setAttribute('aria-selected', 'false');
            }
        });
    }

    private setAriaAttribute(value: string, emptyOnEnter: boolean, event: any): void {
        if ( event.key === 'Enter' && !emptyOnEnter ) {
            return;
        }
        this.elMenu.setAttribute('aria-activedescendant', value);
    }

}
