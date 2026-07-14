/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { FAQArticle } from '../../../model/FAQArticle';
import { BrowserUtil } from '../../../../../modules/base-components/webapp/core/BrowserUtil';
import { ServiceRegistry } from '../../../../../modules/base-components/webapp/core/ServiceRegistry';
import { FAQService } from '../../core';
import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { FAQVote } from '../../../model/FAQVote';
import { CreateFAQVoteOptions } from '../../../model/CreateFAQVoteOptions';
import { ComponentContent } from '../../../../../modules/base-components/webapp/core/ComponentContent';
import { ToastContent } from '../../../../../modules/base-components/webapp/core/ToastContent';
import { OverlayService } from '../../../../../modules/base-components/webapp/core/OverlayService';
import { OverlayType } from '../../../../../modules/base-components/webapp/core/OverlayType';
import { StringContent } from '../../../../../modules/base-components/webapp/core/StringContent';
import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';
import { AgentService } from '../../../../user/webapp/core/AgentService';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';

export class Component extends AbstractMarkoComponent<ComponentState> {

    private faqArticle: FAQArticle;
    public rating: number = 0;
    public voteCount: number = 0;
    public sourceElement: HTMLElement;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        this.faqArticle = input.faqArticle;
        this.sourceElement = input.sourceElement as HTMLElement;
        if (this.faqArticle?.Rating) {
            this.rating = BrowserUtil.round(this.faqArticle.Rating);
        }
        if (this.faqArticle?.VoteCount) {
            this.voteCount = this.faqArticle.VoteCount;
        }
    }

    public async onMount(): Promise<void> {
        await super.onMount();

        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#out of 5 stars'
        ]);

        (this as any).getEl(this.state.Id)?.focus();
    }

    public setCurrentRating(rating: number): void {
        this.state.currentRating = rating;
    }

    public getIcon(rating: number): string {
        if (this.state.currentRating && rating <= this.state.currentRating) {
            return 'kix-icon-star-fully';
        }
        return 'kix-icon-star-empty';
    }

    public async vote(rating: number): Promise<void> {
        if (this.faqArticle) {
            const service = ServiceRegistry.getServiceInstance<FAQService>(KIXObjectType.FAQ_VOTE);
            const faqVote = new FAQVote();
            faqVote.Rating = rating;
            // TODO: auf angemeldeten Agenten/IP ändern
            faqVote.Interface = 'agent';
            faqVote.IPAddress = '192.168.0.1';

            const currentUser = await AgentService.getInstance().getCurrentUser();
            faqVote.CreatedBy = currentUser.UserLogin;

            await service.createObject(KIXObjectType.FAQ_VOTE, faqVote, new CreateFAQVoteOptions(this.faqArticle.ID))
                .then(() => {
                    const content = new ComponentContent(
                        'toast',
                        new ToastContent('kix-icon-check', 'Translatable#Successfully rated.')
                    );

                    OverlayService.getInstance().openOverlay(OverlayType.SUCCESS_TOAST, null, content, '');
                }).catch((error) => {
                    OverlayService.getInstance().openOverlay(
                        OverlayType.WARNING, null, new StringContent(error), 'Translatable#Error!', null, true
                    );
                });

            await this.context.getObject(KIXObjectType.FAQ_ARTICLE, true);
            this.sourceElement?.focus();
        }
    }


    public onDestroy(): void {
        super.onDestroy();
    }
}

module.exports = Component;
