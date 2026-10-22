/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { AbstractMarkoComponent } from '../../../../../modules/base-components/webapp/core/AbstractMarkoComponent';
import { TranslationService } from '../../../../../modules/translation/webapp/core/TranslationService';
import { ContextService } from '../../../../../modules/base-components/webapp/core/ContextService';
import { SliderContent } from '../../../model/SliderContent';
import { SliderWidgetConfiguration } from '../../../model/SliderWidgetConfiguration';
import { AgentService } from '../../../../user/webapp/core/AgentService';
import { ClientStorageService } from '../../../../base-components/webapp/core/ClientStorageService';

type SliderFocusTarget = 'menu' | 'previous' | 'next';

class Component extends AbstractMarkoComponent<ComponentState> {

    private sliderImage;
    private sliderContent;
    private changeSliderTimeout;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        this.state.instanceId = input.instanceId;
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.state.baseRoute = ClientStorageService.getBaseRoute();
        const currentUser = await AgentService.getInstance().getCurrentUser();
        if (currentUser && currentUser.UserID !== 1) {
            this.state.userString = currentUser.Contact ? currentUser.Contact.Fullname : currentUser.UserLogin;
        }

        await this.prepareSliderList(currentUser.UserID);

        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Welcome to KIX 18',
            'Translatable#No, thank you',
            'Translatable#Yes, please',
            // eslint-disable-next-line quotes
            "Translatable#Let's go",
            'Translatable#previous',
            'Translatable#next',
            ...this.state.sliderList.map((s) => s.title)
        ]);

        this.showSlider(0);
        this.sliderImage = (this as any).getEl('slider-image');
        this.sliderContent = (this as any).getEl('slider-content');
    }

    public showSlider(index: number, focusTarget?: SliderFocusTarget): void {
        if (index < 0) {
            index = 0;
        } else if (index > this.state.sliderList.length - 1) {
            index = this.state.sliderList.length - 1;
        }
        if (this.sliderImage) {
            this.sliderImage.classList.add('change-slider');
        }
        if (this.sliderContent) {
            this.sliderContent.classList.add('change-slider');
        }
        if (this.changeSliderTimeout) {
            clearTimeout(this.changeSliderTimeout);
        }
        this.changeSliderTimeout = setTimeout(() => {
            clearTimeout(this.changeSliderTimeout);
            this.state.activeSliderIndex = index;
            this.state.activeSlider = this.state.sliderList[index];
            if (this.sliderImage) {
                this.sliderImage.classList.remove('change-slider');
            }
            if (this.sliderContent) {
                this.sliderContent.classList.remove('change-slider');
            }

            if (focusTarget) {
                setTimeout(() => this.focusSliderControl(focusTarget, index), 0);
            }
        }, 200);
    }

    public showSliderFromMenu(index: number): void {
        this.showSlider(index, 'menu');
    }

    public sliderMenuButtonKeydown(event: KeyboardEvent, index: number): void {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            event.stopPropagation();

            this.showSlider(index, 'menu');
        }
    }

    private focusSliderControl(focusTarget: SliderFocusTarget, index: number): void {
        let button: HTMLElement;

        if (focusTarget === 'menu') {
            button = (this as any).getEl(`slider-menu-button-${index}`);
        } else if (focusTarget === 'previous') {
            button = (this as any).getEl('slider-previous-button');

            if (!button) {
                button = (this as any).getEl('slider-next-button');
            }
        } else if (focusTarget === 'next') {
            button = (this as any).getEl('slider-next-button');

            if (!button) {
                button = (this as any).getEl('slider-previous-button');
            }
        }

        if (button) {
            button.focus();
        }
    }

    public closeReleaseInfos(): void {
        ContextService.getInstance().toggleActiveContext();
    }

    public previousSlider(): void {
        if (this.state.activeSliderIndex > 0) {
            this.showSlider(this.state.activeSliderIndex - 1, 'previous');
        }
    }

    public nextSlider(): void {
        if (this.state.activeSliderIndex < this.state.sliderList.length - 1) {
            this.showSlider(this.state.activeSliderIndex + 1, 'next');
        }
    }

    private async prepareSliderList(userId: number): Promise<void> {
        this.state.widgetConfiguration = await this.context?.getWidgetConfiguration(this.state.instanceId);

        if (this.state.widgetConfiguration) {
            this.state.sliderList = [
                new SliderContent(
                    userId === 1 ? 'Translatable#Welcome to KIX 18' : 'Translatable#Hello',
                    'Translatable#QuickstartGuide_Text_Start',
                    'Slider_Start.png'
                )
            ];

            const sliderConfig = this.state.widgetConfiguration.configuration as SliderWidgetConfiguration;

            if (sliderConfig && Array.isArray(sliderConfig.sliderList)) {
                sliderConfig.sliderList.forEach((s) => {
                    if (s && s.title) {
                        this.state.sliderList.push(s);
                    }
                });
            }

            this.state.sliderList.push(
                new SliderContent(
                    'Translatable#You did it!',
                    'Translatable#QuickstartGuide_Text_End',
                    'Slider_End.png'
                )
            );
        }
    }

    public onDestroy(): void {
        if (this.changeSliderTimeout) {
            clearTimeout(this.changeSliderTimeout);
        }

        super.onDestroy();
    }

}

module.exports = Component;
