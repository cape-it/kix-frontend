/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { StringContent } from '../../../../../modules/base-components/webapp/core/StringContent';
import { ComponentContent } from '../../../../../modules/base-components/webapp/core/ComponentContent';
import { IdService } from '../../../../../model/IdService';
import { OverlayService } from '../../../../../modules/base-components/webapp/core/OverlayService';
import { OverlayType } from '../../../../../modules/base-components/webapp/core/OverlayType';
import { BrowserUtil } from '../../../../../modules/base-components/webapp/core/BrowserUtil';
import { ObjectIcon } from '../../../../icon/model/ObjectIcon';
import { EventService } from '../../core/EventService';
import { ApplicationEvent } from '../../core/ApplicationEvent';
import { AbstractMarkoComponent } from '../../core/AbstractMarkoComponent';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';

class Component extends AbstractMarkoComponent<ComponentState> {
    private listenerId: string;
    private isHintOverlay: boolean;
    private isCustomOverlay: boolean;
    private content: StringContent<any> | ComponentContent<any>;
    private inputInstanceId: string;
    private title: string;
    private large: boolean;
    private icon: string | ObjectIcon;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        this.isHintOverlay = input.isHint || false;
        this.isCustomOverlay = input.isCustom || false;
        this.large = typeof input.large !== 'undefined' ? input.large : false;
        if (this.isHintOverlay) {
            this.content = new StringContent(input.content);
        } else {
            this.content = new ComponentContent(input.content, input.data);
        }

        this.inputInstanceId = input.instanceId;
        this.title = input.title;
        this.icon = input.icon;
    }

    public async onMount(): Promise<void> {
        await super.onMount();

        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Hint', 'Translatable#Hint overlay for', 'Translatable#Opens a hint overlay', 'Translatable#Opens an overlay'
        ]);

        this.state.ariaLabel = this.isHintOverlay ? this.state.translations['Translatable#Hint overlay for'] + ' ' + this.title : this.title;
        this.state.ariaDescription = this.isHintOverlay ? this.state.translations['Translatable#Opens a hint overlay'] : this.state.translations['Translatable#Opens an overlay'];

        this.listenerId = IdService.generateDateBasedId('icon-');
        OverlayService.getInstance().registerOverlayListener(this.listenerId, this);
    }

    public onDestroy(): void {
        OverlayService.getInstance().unregisterOverlayListener(this.listenerId);
        if (this.state.show) {
            EventService.getInstance().publish(ApplicationEvent.CLOSE_OVERLAY);
        }
    }

    public showOverlay(event: any): void {
        if (
            event.key
            && event.key !== 'Enter'
            && event.key !== ' '
        ) {
            return;
        }
        if (event) {
            event.stopPropagation();
            event.preventDefault();
        }
        if (!this.state.show) {
            OverlayService.getInstance().openOverlay(
                this.isHintOverlay ? OverlayType.HINT : OverlayType.INFO,
                this.inputInstanceId,
                this.content,
                this.title,
                this.icon,
                false,
                [
                    event.target.getBoundingClientRect().left + BrowserUtil.getBrowserFontsize(),
                    event.target.getBoundingClientRect().top
                ],
                this.listenerId,
                this.large,
                null,
                null,
                null,
                null,
                this.isKeyboardTriggered(event)
            );
        }
    }

    private isKeyboardTriggered(event?: UIEvent): boolean {
        if (!event) {
            return true;
        }
        if (event instanceof KeyboardEvent) {
            return true;
        }
        if (event instanceof MouseEvent) {
            return event.detail === 0; // Enter/Space auf Button => detail 0
        }
        return false;
    }

    public getOverlayClasses(): string {
        let classes = 'kix-icon-icircle';
        if (this.isHintOverlay) {
            classes = 'kix-icon-question hint-icon';
        }
        else if (this.isCustomOverlay) {
            classes = this.icon + ' hint-icon';
        }
        return classes;
    }

    public overlayOpened(): void {
        this.state.show = true;
    }

    public overlayClosed(): void {
        this.state.show = false;
    }

}

module.exports = Component;
