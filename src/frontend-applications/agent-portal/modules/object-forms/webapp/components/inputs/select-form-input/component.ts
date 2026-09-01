/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractMarkoComponent } from '../../../../../base-components/webapp/core/AbstractMarkoComponent';
import { TreeNode } from '../../../../../base-components/webapp/core/tree';
import { TranslationService } from '../../../../../translation/webapp/core/TranslationService';
import { FormValueProperty } from '../../../../model/FormValueProperty';
import { ObjectFormValue } from '../../../../model/FormValues/ObjectFormValue';
import { SelectObjectFormValue } from '../../../../model/FormValues/SelectObjectFormValue';
import { ObjectFormEvent } from '../../../../model/ObjectFormEvent';
import { ObjectFormEventData } from '../../../../model/ObjectFormEventData';
import { ComponentState } from './ComponentState';

export class Component extends AbstractMarkoComponent<ComponentState> {

    private bindingIds: string[];
    private formValue: SelectObjectFormValue<Array<string | number> | string | number>;
    private searchTimeout: any;
    private isMouseOnNodeRemove: boolean;
    private isMouseOnClear: boolean;

    private valueUpdateTimeout: any;
    private selectedNodesUpdateTimeout: any;

    public onCreate(input: any): void {
        super.onCreate(input, 'inputs/select-form-input');
        this.state = new ComponentState();
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.state.treeId = this.formValue?.instanceId;

        this.state.searchPlaceholder = await TranslationService.translate('Translatable#search ...');
        this.state.hasFilter = this.formValue.isAutoComplete || this.formValue.hasFilter;
        this.state.prepared = true;
        this.state.noFilter = this.state.hasFilter ? false : true;

        setTimeout(() => {
            const element = (this as any).getEl(this.state.searchValueKey + '-keylistener');
            if (this.formValue.treeHandler && element) {
                this.formValue.treeHandler.setKeyListenerElement(element);
                this.formValue.treeHandler.registerSelectionListener(
                    `${this.state.searchValueKey}-selection-listener`, (nodes: []) => {
                        this.setSelectAllButtonValue();
                    });
            }

            const myDropdown = document.getElementById(`id_${this.state.searchValueKey}`);
            myDropdown?.addEventListener('hidden.bs.dropdown', async (event) => {
                // do not set if clear button was used
                if (!this.isMouseOnClear) {
                    if (this.isMouseOnNodeRemove && this.state.multiselect && this.state.selectedNodes.length > 1) {
                        this.stopPropagation(event);
                    }
                    await this.formValue?.setSelectedNodes();

                    // reset filter result
                    this.formValue?.resetSearch();

                    const searchInput: any = (this as any).getEl(this.state.searchValueKey);
                    if (searchInput) {
                        searchInput.value = '';
                    }
                }
            });

            myDropdown?.addEventListener('show.bs.dropdown', (event) => {
                if (this.isMouseOnNodeRemove && this.state.multiselect && this.state.selectedNodes.length > 1) {
                    this.stopPropagation(event);
                }
                this.setSelectAllButtonValue();
            });

        }, 100);

        super.registerEventSubscriber(
            function (data: ObjectFormEventData, eventId: string): void {
                if (this.context?.instanceId === data.contextInstanceId) {
                    if (data.blocked) {
                        this.setReadonly(true);
                    } else {
                        this.setReadonly(this.formValue.readonly);
                    }
                }
            },
            [ObjectFormEvent.BLOCK_FORM]
        );

        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Clear Value', 'Translatable#Remove node'
        ]);

    }

    public onDestroy(): void {
        super.onDestroy();

        this.formValue?.removePropertyBinding(this.bindingIds);
    }

    public onUpdate(): void {
        const filterInput = (this as any).getEl(this.state.searchValueKey);
        if (filterInput) {
            filterInput.focus();
        }
    }

    public onInput(input: any): void {
        super.onInput(input);
        if (this.formValue?.instanceId !== input.formValue?.instanceId) {
            this.formValue?.removePropertyBinding(this.bindingIds);
            this.formValue = input.formValue;
            this.update();
        }
        this.state.isInvalid = !this.formValue.valid;
    }

    private async update(): Promise<void> {
        this.bindingIds = [];

        this.bindingIds.push(
            this.formValue?.addPropertyBinding('maxSelectCount', () => {
                this.state.multiselect = this.formValue?.multiselect;
            }),
            this.formValue.addPropertyBinding(FormValueProperty.READ_ONLY, (formValue: ObjectFormValue) => {
                this.setReadonly(Boolean(formValue.readonly));
            }),
            this.formValue.addPropertyBinding(FormValueProperty.VALUE, async () => {
                if (this.valueUpdateTimeout) {
                    clearTimeout(this.valueUpdateTimeout);
                }

                this.valueUpdateTimeout = setTimeout(async () => {
                    this.state.selectedNodes = await this.formValue.getSelectedTreeNodes();
                    if (!this.formValue.multiselect) {
                        this.apply();
                    }
                }, 150);
            }),
            this.formValue.addPropertyBinding('selectedNodes', async () => {
                if (this.selectedNodesUpdateTimeout) {
                    clearTimeout(this.selectedNodesUpdateTimeout);
                }

                this.selectedNodesUpdateTimeout = setTimeout(async () => {
                    this.state.prepared = false;
                    this.state.selectedNodes = await this.formValue.getSelectedTreeNodes();
                    setTimeout(() => this.state.prepared = true, 20);
                }, 150);
            }),
        );

        this.state.multiselect = this.formValue?.multiselect;

        this.state.autoComplete = this.formValue?.isAutoComplete;
        await this.prepareAutocompleteHint();

        this.state.selectedNodes = await this.formValue?.getSelectedTreeNodes() || [];
        this.setSelectAllButtonValue();

        this.setReadonly(Boolean(this.formValue?.readonly));
    }

    private setReadonly(readonly: boolean): void {
        if (this.state.readonly !== readonly) {
            this.state.prepared = false;

            this.state.readonly = readonly;
            if (!readonly) {
                this.state.dropdownAttributes = {
                    'data-bs-toggle': 'dropdown',
                    'aria-expanded': 'false'
                };
            } else {
                this.state.dropdownAttributes = {};
            }

            setTimeout(() => this.state.prepared = true, 5);
        }
    }

    public keydown(event: any): void {
        if (event.key === 'Enter' && this.formValue.freeText) {
            const value = event?.target?.value?.trim();
            if (Array.isArray(this.formValue.value) && this.formValue.multiselect) {
                if (!this.formValue.value.some((fv) => fv === value)) {
                    this.formValue.setFormValue([...this.formValue.value, value]);
                }
            } else if (this.formValue.value !== value) {
                this.formValue.setFormValue([value]);
            }
        }
        // prevent cursor hopping on value selection
        if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && event.preventDefault) {
            event.preventDefault();
        }
    }

    public keydownOnSelectInput(event: any): void {
        if (event.code === 'Space' || event.key === 'Enter') {
            this.stopPropagation(event);
            event.target?.click();
        }
    }

    public searchValueChanged(event: any): void {
        const filterInput = (this as any).getEl(this.state.searchValueKey);

        const isFilterInput = filterInput && document.activeElement === filterInput;

        if (isFilterInput && !this.navigationKeyPressed(event.key)) {
            this.stopPropagation(event);
        } else if (isFilterInput && event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            this.stopPropagation(event);
        } else if (isFilterInput && event.code === 'Space') {
            this.stopPropagation(event);
        } else if (isFilterInput && event.key === 'a' && event.ctrlKey) {
            this.stopPropagation(event);
        }

        if (event.ctrlKey) {
            this.stopPropagation(event);
        }

        if (this.searchTimeout) {
            window.clearTimeout(this.searchTimeout);
        }

        if (!this.navigationKeyPressed(event.key)) {
            this.searchTimeout = setTimeout(async () => {
                this.state.searchLoading = true;
                await this.formValue?.search(event.target.value);
                this.state.noResult = !this.formValue.getSelectableTreeNodeValues()?.length;
                setTimeout(() => {
                    this.setSelectAllButtonValue();
                    this.state.searchLoading = false;
                }, 100);
            }, this.formValue?.autoCompleteConfiguration?.delay || 300);
        }
    }

    private navigationKeyPressed(key: string): boolean {
        return key === 'ArrowLeft'
            || key === 'ArrowRight'
            || key === 'ArrowUp'
            || key === 'ArrowDown'
            || key === 'Tab'
            || key === 'Escape'
            || key === 'Enter';
    }

    public selectInputClicked(event: any): void {
        if (this.state.prepared && this.formValue?.multiselect || this.state.readonly) {
            this.stopPropagation(event);
        }
    }

    public removeValue(node: TreeNode, event: any): void {
        this.stopPropagation(event);
        // wait, so event handling for hidden.bs.dropdown will not overwrite this "remove"
        // the "await this.formValue?.setSelectedNodes()" is done before/during this remove
        // but we cannot remove this selection handling either because some possible new selections could to be added
        this.isMouseOnNodeRemove = false;
        setTimeout(() => {
            this.formValue.removeValue(node.id);
        }, 20);
    }

    public clearValue(event: any): void {
        this.stopPropagation(event);
        this.isMouseOnNodeRemove = false;
        this.isMouseOnClear = false;
        setTimeout(() => {
            this.formValue.removeValue(null);
        }, 20);
    }

    public selectAll(event: any): void {
        this.stopPropagation(event);

        if (this.state.selectAll) {
            this.formValue?.treeHandler?.selectAll();
            this.state.selectAll = false;
        } else {
            this.formValue?.treeHandler?.selectNone();
            this.state.selectAll = true;
        }
    }

    public inputClicked(event: any): void {
        if (this.state.readonly) {
            this.stopPropagation(event);
        } else {
            setTimeout(() => {
                const element = (this as any).getEl(this.state.searchValueKey);
                if (element) {
                    element.focus();
                }
            }, 50);
        }
    }

    public async select(event: any, reopen?: boolean): Promise<void> {
        await this.formValue?.setSelectedNodes();
        this.state.selectedNodes = await this.formValue?.getSelectedTreeNodes();
    }

    public async apply(event?: any): Promise<void> {
        const element = document.getElementById(`id_${this.state.searchValueKey}`);
        element?.click();
    }

    public async prepareAutocompleteHint(): Promise<void> {
        if (this.formValue.autoCompleteConfiguration) {
            const objectName = await TranslationService.translate(
                this.formValue.autoCompleteConfiguration.noResultsObjectName || 'Objects'
            );
            const message = await TranslationService.translate(
                'Translatable#No {0} found (add at least {1} characters).',
                [objectName, this.formValue.autoCompleteConfiguration.charCount]
            );

            this.state.autoCompleteHint = message;
        }
    }

    private stopPropagation(event: any): void {
        if (event.stopPropagation) {
            event.stopPropagation();
        }

        if (event.preventDefault) {
            event.preventDefault();
        }
    }

    public setIsMouseOnNodeRemove(isHovering: boolean): void {
        this.isMouseOnNodeRemove = isHovering;
    }

    public setIsMouseOnClear(isHovering: boolean): void {
        this.isMouseOnClear = isHovering;
    }

    private setSelectAllButtonValue(): void {
        if (this.formValue?.treeHandler) {
            const visibleNodes = this.formValue.treeHandler.getVisibleNodes();
            let selectAll = true;
            if (visibleNodes.every((vn) => vn.selected)) {
                selectAll = false;
            }
            this.state.selectAll = selectAll;
        }
    }

}

module.exports = Component;