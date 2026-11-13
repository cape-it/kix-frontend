/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { Bookmark } from '../../../../../../../model/Bookmark';
import { ActionFactory } from '../../../../../../base-components/webapp/core/ActionFactory';
import { SessionAPIClient } from '../../../../../../../api-client/session/Session';
import { BookmarkService } from '../../../../../../base-components/webapp/core/BookmarkService';
import { TranslationService } from '../../../../../../translation/webapp/core/TranslationService';
import { ContextMenuStateComponent } from '../../../../../../base-components/webapp/core/ContextMenuStateComponent';
import { ComponentState } from './ComponentState';
import { IdService } from '../../../../../../../model/IdService';

class Component extends ContextMenuStateComponent<ComponentState> {

    private bookmarks: Bookmark[] = [];

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.bookmarks = [];
        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Favorites', this.state.description
        ]);

        BookmarkService.getInstance().registerListener({
            id: 'personal-bookmarks',
            bookmarksChanged: this.bookmarksChanged.bind(this)
        });

        await this.bookmarksChanged();
        super.initNavigation(false);
    }

    public onDestroy(): void {
        super.onDestroy();
    }

    private async bookmarksChanged(): Promise<void> {
        const availableBookmarks: Bookmark[] = [];
        const bookmarks = [...BookmarkService.getInstance().getBookmarks()];
        for (const b of bookmarks) {
            if (await SessionAPIClient.checkPermissions(b.permissions)) {
                b.title = await TranslationService.translate(b.title);
                b['id'] = IdService.generateDateBasedId('bookmark-');
                availableBookmarks.push(b);
            }
        }
        this.bookmarks = availableBookmarks;
        this.state.bookmarksCount = this.bookmarks.length;

        this.initBookmarkGroups();
    }

    private initBookmarkGroups(): void {
        const groups: string[] = [];
        for (const b of this.bookmarks) {
            if (!groups.some((g) => g === b.group)) {
                groups.push(b.group);
            }
        }

        groups.sort((a, b) => a.localeCompare(b));
        this.state.groups = groups;
    }

    public async bookmarkClicked(bookmark: Bookmark): Promise<void> {
        if (bookmark) {
            this.state.contextMenu = false;
            const actions = await ActionFactory.getInstance().generateActions(
                [bookmark.actionId], bookmark.actionData
            );

            if (actions && actions.length) {
                if (actions[0].canRun()) {
                    actions[0].run(null);
                }
            }
        }
    }

    public async bookmarkByKey(event: any): Promise<void> {
        const menu: HTMLElement = (this as any).getEl(`${this.state.tagPrefix}-list`);
        if (
            event?.key === 'Enter'
            && menu?.ariaActiveDescendantElement
        ) {
            const bookmarkId = menu.ariaActiveDescendantElement.id;
            menu.setAttribute('aria-activedescendant', '');
            const bookmark: Bookmark = this.bookmarks.find((b) => b['id'] === bookmarkId);
            if (bookmark) {
                await this.bookmarkClicked(bookmark);
            }
        }
    }

    public getBookmarks(group: string): Bookmark[] {
        return this.bookmarks.filter((b) => b.group === group);
    }

    public onInput(input: any): void {
        super.onInput(input);
    }

}

module.exports = Component;
