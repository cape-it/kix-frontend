/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { WidgetService } from '../../../../../modules/base-components/webapp/core/WidgetService';
import { IAction } from '../../core/IAction';
import { ActionFactory } from '../../core/ActionFactory';
import { ActionGroup } from '../../../model/ActionGroup';
import { BrowserUtil } from '../../core/BrowserUtil';
import { AbstractMarkoComponent } from '../../core/AbstractMarkoComponent';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';
import { ContextEvents } from '../../core/ContextEvents';
import { Context } from '../../../../../model/Context';
import { EventService } from '../../core/EventService';

declare const bootstrap: any;

export class Component extends AbstractMarkoComponent<ComponentState> {
    private observer: ResizeObserver;
    private actionList: IAction[];
    private actionsToShow: Array<ActionGroup | IAction>;

    public listenerInstanceId: string;
    public fontSize: number;
    public expansionWidth: number;
    public actionMinWidth: number;
    public actionMaxWidth: number;

    private prepareTimeout: ReturnType<typeof setTimeout>;
    private lastWrapperWidth = 0;
    private lastContentWidth = 0;
    private observeParent: boolean;
    private initialOpenDropdown: boolean;
    private initialized: boolean;
    private prepareController: AbortController;

    public onCreate(input: any): void {
        super.onCreate(input, 'action-list');
        this.state = new ComponentState();
        this.fontSize = BrowserUtil.getBrowserFontsize();
        this.expansionWidth = 3 * this.fontSize;
        this.actionMinWidth = 3 * this.fontSize;
        this.actionMaxWidth = 28 * this.fontSize;
        this.listenerInstanceId = input.instanceId || this.listenerInstanceId;

        this.actionList = [];
        this.actionsToShow = [];

        this.observeParent = super.getInputValue(input.observeParent, true);
    }

    public onInput(input: any): void {
        super.onInput(input);
        this.initialOpenDropdown = super.getInputValue(input.initialOpenDropdown);
        this.state.displayText = super.getInputValue(input.displayText, true);

        this.actionList = input.list || [];

        if (this.initialized && this.actionList?.length && this.actionListChanged()) {
            this.updateActionList();
        }
    }

    // eslint-disable-next-line max-lines-per-function
    public async onMount(): Promise<void> {
        await super.onMount();

        this.actionsToShow = await ActionFactory.getActionList(this.actionList);

        if (this.listenerInstanceId) {
            if (this.context) {
                this.context.widgetService.registerActionListener({
                    listenerInstanceId: this.listenerInstanceId,
                    actionDataChanged: function (): void {
                        (this as any).setStateDirty('listDefault');
                        (this as any).setStateDirty('listExpansion');
                    }.bind(this),
                    actionsChanged: this.actionsChanged.bind(this)
                });
            }
            else {
                WidgetService.getInstance().registerActionListener({
                    listenerInstanceId: this.listenerInstanceId,
                    actionDataChanged: function (): void {
                        (this as any).setStateDirty('listDefault');
                        (this as any).setStateDirty('listExpansion');
                    }.bind(this),
                    actionsChanged: this.actionsChanged.bind(this)
                });
            }

            await this.actionsChanged();
            this.initialized = true;

            if (this.observeParent) {
                this.prepareObserver();
            }
        } else if (this.actionsToShow.length) {
            this.prepareActionLists().then(() => {
                if (this.observeParent) {
                    this.prepareObserver();
                }
                this.initialized = true;
            });
        }

        // prepare anew if context was switched too quickly, before preparation could be finished
        // actionListElement probably not found
        if (
            (this.actionsToShow?.length && !this.state.listDefault?.length && !this.state.listExpansion?.length)
            || (!this.observer && this.observeParent)
        ) {
            super.registerEventSubscriber(
                async (data: Context, eventId: string): Promise<void> => {
                    if (data?.instanceId === this.contextInstanceId) {
                        if (
                            this.actionsToShow?.length
                            && !this.state.listDefault?.length && !this.state.listExpansion?.length
                        ) {
                            await this.prepareActionLists();
                        }
                        if (!this.observer && this.observeParent) {
                            this.prepareObserver();
                        }
                        // remove event handling, not needed anymore
                        EventService.getInstance().unsubscribe(
                            ContextEvents.CONTEXT_CHANGED,
                            { eventSubscriberId: this.eventSubscriberId, eventPublished: undefined }
                        );
                    }
                },
                [ContextEvents.CONTEXT_CHANGED]
            );
        }

        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Action list'
        ]);
    }

    public onDestroy(): void {
        super.onDestroy();

        if (this.observer) {
            this.observer.disconnect();
        }

        if (this.context) {
            this.context.widgetService.unregisterActionListener(this.listenerInstanceId);
        }
        else {
            WidgetService.getInstance().unregisterActionListener(this.listenerInstanceId);
        }

        if (this.prepareTimeout) {
            clearTimeout(this.prepareTimeout);
        }
    }

    // eslint-disable-next-line max-lines-per-function
    private async prepareObserver(): Promise<void> {
        if (this.observer) {
            this.observer.disconnect();
        }
        if (!window.ResizeObserver) {
            return;
        }

        const wrapper: HTMLElement = (this as any).getEl(this.state.key + '-action-list-wrapper');
        const actionListElement = await BrowserUtil.retry(
            this.getActionListElement.bind(this), [], 3, 10, undefined, true
        ).catch(() => null);

        if (!wrapper || !actionListElement?.isConnected) {
            return;
        }

        this.lastWrapperWidth = wrapper.offsetWidth;
        this.lastContentWidth = actionListElement.scrollWidth;

        this.observer = new ResizeObserver(() => this.handleObservedParent(actionListElement, wrapper));
        this.observer.observe(wrapper);
        this.observer.observe(actionListElement);
    }

    // eslint-disable-next-line max-lines-per-function
    private handleObservedParent(actionListElement, wrapper): void {
        if (!this.actionsToShow?.length) {
            return;
        }

        if (!wrapper?.isConnected || !actionListElement?.isConnected) {
            if (this.observer) {
                this.observer.disconnect();
            }
            return;
        }

        const wrapperWidth = wrapper.offsetWidth;
        const contentWidth = actionListElement.scrollWidth;

        if (!wrapperWidth || !contentWidth) {
            return;
        }

        const wrapperChanged = wrapperWidth !== this.lastWrapperWidth;
        const growCheck = 5;
        const contentGrew = contentWidth > this.lastContentWidth &&
            contentWidth > wrapperWidth + growCheck;

        this.lastWrapperWidth = wrapperWidth;
        this.lastContentWidth = contentWidth;

        if (wrapperChanged || contentGrew) {
            actionListElement.classList.add('opacity-0', 'invisible');
            this.prepareActionLists(actionListElement);
        }
    }

    // eslint-disable-next-line max-lines-per-function
    public async prepareActionLists(actionListElement?: HTMLElement): Promise<void> {
        if (this.prepareTimeout) {
            clearTimeout(this.prepareTimeout);
        }
        if (this.prepareController instanceof AbortController) {
            this.prepareController.abort();
        }

        this.prepareController = new AbortController();
        const controller = this.prepareController;
        this.prepareTimeout = setTimeout(async () => {
            actionListElement ||= await BrowserUtil.retry(
                this.getActionListElement.bind(this), [], 3, 10, undefined, true
            ).catch(() => null);
            if (actionListElement && !controller.signal.aborted) {
                actionListElement.classList.add('opacity-0', 'invisible');

                const parent = actionListElement.parentElement as HTMLElement | null;
                const maxWidth = parent?.offsetWidth || 0;

                if (!maxWidth) {
                    return;
                }
                this.calculateActionLists(maxWidth, actionListElement, this.prepareController);
            }
        }, 150);
    }

    private async calculateActionLists(
        maxWidth: number, actionListElement: HTMLElement, controller: AbortController
    ): Promise<void> {
        const listDefault: Array<[ActionGroup | IAction, number]> = [];
        const listExpansion: Array<ActionGroup | IAction> = [];

        if (this.actionsToShow?.length && !controller.signal.aborted) {
            const fontWeight = window.getComputedStyle(actionListElement, null).getPropertyValue('font-weight') || '400';
            const fontSize = window.getComputedStyle(actionListElement, null).getPropertyValue('font-size') || '14px';
            const fontFamily = window.getComputedStyle(actionListElement, null).getPropertyValue('font-family')
                || 'Carlito,Arial,Helvetica,sans-serif';

            let actionsWidth = 0;

            // TODO: find possibility to get real values from CSS/Styles/Theme/Skin ...
            const iconAndMargin = this.fontSize * (1.25 + 0.5); // .icon, me-2

            // 2*0.3 borders of "after" element, which define its width
            // 0.255 margin of "after" element
            // 0.25 margin (me-1) is on text, not on "after" element
            // + 1px because caluclation does not match exactly actual width
            const groupIconAndMargins = this.fontSize * (2 * 0.3 + 0.255 + 0.25) + 1;

            for (const action of [...this.actionsToShow]) {
                if (!listExpansion.length) {
                    const actionText = !(action instanceof ActionGroup) ?
                        await TranslationService.translate(action.text) : action.text;
                    if (actionText) {
                        let actionWidth = BrowserUtil.getTextWidth(actionText, fontFamily, fontSize, fontWeight);

                        // ignore action if no actionWidth given
                        if (actionWidth) {
                            if (action.icon) {
                                actionWidth += iconAndMargin;
                            }
                            if (action instanceof ActionGroup) {
                                actionWidth += groupIconAndMargins;
                            }

                            // padding left/right on button (.btn)
                            actionWidth += 2 * 0.75 * this.fontSize;

                            actionWidth = Math.ceil(actionWidth);

                            if (actionWidth < this.actionMinWidth) {
                                actionWidth = this.actionMinWidth;
                            } else if (actionWidth > this.actionMaxWidth) {
                                actionWidth = this.actionMaxWidth;
                            }

                            if (actionsWidth + actionWidth < maxWidth) {
                                listDefault.push([action, actionWidth]);
                                actionsWidth += actionWidth;
                            } else {
                                listExpansion.push(action);
                            }
                        }
                    }
                } else {
                    listExpansion.push(action);
                }
            }

            while (
                listDefault.length
                && listExpansion.length
                && (actionsWidth + this.expansionWidth) > maxWidth
            ) {
                const removedElement = listDefault.pop();
                if (removedElement) {
                    actionsWidth -= removedElement[1];
                    listExpansion.unshift(removedElement[0]);
                }
            }
        }

        // do not set lists if a new preparation already started
        if (!controller.signal.aborted) {
            this.state.listDefault = listDefault.map((e) => e[0]);
            this.state.listExpansion = listExpansion;
            (this as any).setStateDirty();

            actionListElement.classList.remove('opacity-0', 'invisible');

            this.lastContentWidth = actionListElement.scrollWidth;

            if (this.initialOpenDropdown) {
                setTimeout(function (): void {
                    const dropdownElement = (this as any).getEl(`${this.state.key}action-list-expansion-button`);
                    const dropdown = new bootstrap.Dropdown(dropdownElement);
                    dropdown?.show();
                }.bind(this), 50);
            }
        }
    }

    private async getActionListElement(): Promise<HTMLElement> {
        const actionListElement: HTMLElement = (this as any).getEl(this.state.key + '-action-list');

        if (!actionListElement) {
            throw Error('no actionListElement');
        }

        if (!actionListElement.offsetParent) {
            throw Error('no offsetParent');
        }

        return actionListElement;
    }

    public async actionsChanged(): Promise<void> {
        const actions = this.context
            ? this.context.widgetService.getRegisteredActions(this.listenerInstanceId)
            : WidgetService.getInstance().getRegisteredActions(this.listenerInstanceId);

        if (actions) {
            this.actionList = actions[0];
            this.actionsToShow = await ActionFactory.getActionList(this.actionList);
            this.state.displayText = actions[1];
            this.prepareActionLists();
        }
    }

    private async updateActionList(): Promise<void> {
        this.state.prepared = false;
        this.actionsToShow = await ActionFactory.getActionList(this.actionList);
        this.prepareActionLists();
    }

    private actionListChanged(): boolean {
        const actionListIds = this.actionList.map((a) => a.id);
        const actionsToShowListIds = this.actionsToShow.reduce((acc, curr) => {
            if (curr instanceof ActionGroup) {
                return [...acc, ...curr.actions.map((a) => a.id)];
            } else {
                return [...acc, curr.id];
            }
        }, []);

        if (actionListIds.length !== actionsToShowListIds.length) return true;

        const set = new Set(actionListIds);
        return !actionsToShowListIds.every((id) => set.has(id));
    }

    public actionListClicked(event: any): any {
        (this as any).emit('actionListClicked');
    }
}

module.exports = Component;
