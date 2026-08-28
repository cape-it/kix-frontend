/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { FormInputComponent } from '../../core/FormInputComponent';

declare const JSONEditor: any;

class Component extends FormInputComponent<string, ComponentState> {

    private editor: any;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
    }

    public async onMount(): Promise<void> {
        await super.onMount();
    }

    protected async prepareMount(): Promise<void> {
        await super.prepareMount();

        if (this.state.field?.options) {
            setTimeout(() => {
                this.initCodeEditor();
                if (this.state.currentValue) {
                    this.editor?.setText(this.state.currentValue);
                }
            }, 100);
        }
    }

    private initCodeEditor(): void {
        const container = (this as any).getEl('jsoneditor-' + this.state.field.id);
        if (container) {
            const options = {
                search: false,
                history: false,
                mode: 'code',
                onChange: (): void => {
                    this.handleValueChanged(this.editor.getText());
                }
            };
            this.editor = new JSONEditor(container, options);
            // TODO: schema from field options?
            // this.editor?.setSchema(schema, schemaRefs);

            if (container) {
                let shouldEscape = false;

                container.addEventListener('keydown', (event: KeyboardEvent) => {
                    if (event.key === 'Escape' || event.key === 'Esc') {
                        shouldEscape = true;
                        event.preventDefault();
                        event.stopPropagation();
                        return;
                    }

                    if (event.key === 'Tab') {
                        if (shouldEscape) {
                            event.stopPropagation();
                            return;
                        }
                        return;
                    }

                    if (
                        event.key !== 'Shift'
                    ) {
                        shouldEscape = false;
                    }
                }, true);

                container.addEventListener('mousedown', () => {
                    shouldEscape = false;
                });
            }
        }
    }

    public onDestroy(): void {
        super.onDestroy();
        if (this.editor) {
            this.editor.destroy();
        }
    }

    public async setCurrentValue(): Promise<void> {
        const formInstance = await this.context?.getFormManager()?.getFormInstance();
        const value = formInstance.getFormFieldValue<string>(this.state.field?.instanceId);
        if (value) {
            this.state.currentValue = value.value;
        }
    }

    private handleValueChanged(value: string): void {
        this.state.currentValue = value;
        (this as any).emit('valueChanged', this.state.currentValue);
        super.provideValue(this.state.currentValue);
    }

    public async focusLost(event: any): Promise<void> {
        await super.focusLost();
    }

}

module.exports = Component;
