/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

/* eslint-disable @typescript-eslint/naming-convention */
/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { TranslationService } from '../../../../../modules/translation/webapp/core/TranslationService';
import { FormInputComponent } from '../../../../../modules/base-components/webapp/core/FormInputComponent';
import { FormFieldOptions } from '../../../../../model/configuration/FormFieldOptions';
import {
    CodeMirrorEditor,
    DEFAULT_LINE_HEIGHT_PX
} from '../../../../base-components/webapp/core/CodeMirrorEditor';
import { SqlSchemaConfig } from '../../../../base-components/webapp/core/CodeMirrorLanguage';

const LOG_PREFIX = '[text-area-input]';

class Component extends FormInputComponent<string, ComponentState> {

    private editor: CodeMirrorEditor = null;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        this.state.labelId = input.labelId;
    }

    public async onMount(): Promise<void> {
        await super.onMount();
    }

    protected async prepareMount(): Promise<void> {
        await super.prepareMount();

        const placeholderText = this.state.field?.placeholder
            ? this.state.field?.placeholder
            : this.state.field?.required ? this.state.field?.label : '';

        this.state.placeholder = await TranslationService.translate(placeholderText);

        if (this.state.field?.options) {
            const rowOption = this.state.field.options.find(
                (o) => o.option === FormFieldOptions.ROWS
            );
            this.state.rows = rowOption && !isNaN(Number(rowOption.value)) && Number(rowOption.value) > 0
                ? Number(rowOption.value)
                : 5;

            this.state.prepared = true;

            this.initCodeEditor();
        }
    }

    // eslint-disable-next-line max-lines-per-function
    private initCodeEditor(): void {
        const languageOption = this.state.field?.options?.find(
            (o) => o.option === FormFieldOptions.LANGUAGE
        );

        if (!languageOption?.value) {
            return;
        }

        this.state.useEditor = true;

        if (this.editor) {
            this.editor.setLanguage(String(languageOption.value));
            this.editor.setSqlSchema(this.buildSqlSchema());
            this.editor.setReadOnly(Boolean(this.state.field?.readonly));
            this.editor.setPlaceholder(this.state.placeholder);
            this.editor.setAriaInvalid(Boolean(this.state.invalid));
            return;
        }

        this.editor = new CodeMirrorEditor({
            language: String(languageOption.value),
            sqlSchema: this.buildSqlSchema(),
            readOnly: Boolean(this.state.field?.readonly),
            lineWrapping: true,
            lineNumbers: true,
            foldGutter: true,
            autocompletion: true,
            placeholder: this.state.placeholder,
            height: `${Math.max(this.state.rows, 1) * DEFAULT_LINE_HEIGHT_PX}px`,
            doc: this.state.currentValue ?? '',
            ariaLabelledBy: this.state.labelId,
            ariaDescribedBy: this.state.labelId
                ? `${this.state.labelId}-error ${this.state.labelId}-field-description`
                : undefined,
            ariaInvalid: Boolean(this.state.invalid),
            onBlur: (value): void => this.handleValueChanged(this.normalizeValue(value))
        });

        this.editor.mount({
            resolveHost: () => (this as any).getEl(this.state.field?.instanceId) as HTMLElement,
            onMountFailed: (): void => {
                console.error(`${LOG_PREFIX} Editor nicht verfuegbar, falle auf Textarea zurueck.`);
                this.editor?.destroy();
                this.editor = null;
                this.state.useEditor = false;
            }
        });
    }

    private buildSqlSchema(): SqlSchemaConfig | null {
        const schemaOption = this.state.field?.options?.find(
            (o) => o.option === 'EDITOR_SCHEMA'
        );

        if (!schemaOption?.value) {
            return null;
        }

        try {
            const parsed = typeof schemaOption.value === 'string'
                ? JSON.parse(schemaOption.value)
                : schemaOption.value;

            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                return parsed as SqlSchemaConfig;
            }

            console.warn(`${LOG_PREFIX} EDITOR_SCHEMA hat unerwartetes Format, wird ignoriert.`);
        } catch (error) {
            console.error(`${LOG_PREFIX} EDITOR_SCHEMA ist kein gueltiges JSON:`, error);
        }

        return null;
    }

    private normalizeValue(value?: string): string | null {
        const trimmed = typeof value === 'string' ? value.trim() : '';
        return trimmed !== '' ? trimmed : null;
    }

    public async setCurrentValue(): Promise<void> {
        const formInstance = await this.context?.getFormManager()?.getFormInstance();
        const value = formInstance?.getFormFieldValue<string>(this.state.field?.instanceId);

        if (value) {
            this.state.currentValue = value.value;
        }

        this.editor?.setValue(this.state.currentValue ?? '', { scrollToEnd: false });
    }

    public valueChanged(event: any): void {
        if (event?.target) {
            this.handleValueChanged(this.normalizeValue(event.target.value));
        }
    }

    private handleValueChanged(value: string | null): void {
        this.state.currentValue = value;

        (this as any).emit('valueChanged', value);
        super.provideValue(value);
    }

    public async focusLost(event: any): Promise<void> {
        await super.focusLost();
    }

    public onDestroy(): void {
        this.editor?.destroy();
        this.editor = null;
        super.onDestroy();
    }

    protected async setInvalidState(): Promise<void> {
        await super.setInvalidState();
        this.editor?.setAriaInvalid(Boolean(this.state.invalid));
    }

}

module.exports = Component;